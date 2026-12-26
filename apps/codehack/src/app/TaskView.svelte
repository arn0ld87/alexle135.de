<script lang="ts">
  import type { Task } from '../content/types.ts';
  import { explainDiagnostic, explainFailure } from '../rules/explain.ts';
  import { progressOf, type Reward } from '../rules/progress.ts';
  import { isSolved } from '../rules/unlock.ts';
  import { isPassed } from '../rules/verdict.ts';
  import type { CheckResult, TestOutcome } from '../runner/client.ts';
  import Door from './Door.svelte';
  import Editor from './Editor.svelte';
  import { game, reducedMotion } from './game.svelte.ts';
  import Results from './Results.svelte';
  import RewardPanel from './RewardPanel.svelte';
  import Rich from './Rich.svelte';

  let { task }: { task: Task } = $props();

  // App.svelte creates a new TaskView per task, so reading the first value is enough.
  // svelte-ignore state_referenced_locally
  const { boss, tests } = task;
  // svelte-ignore state_referenced_locally
  let code = $state(progressOf(game.save, task.id).code ?? task.startCode);
  let phase = $state<'intro' | 'work' | 'lost'>(boss ? 'intro' : 'work');
  let busy = $state<'run' | 'check' | null>(null);
  let result = $state.raw<CheckResult | null>(null);
  let trial = $state.raw<TestOutcome | null>(null);
  let shown = $state(0);
  let reward = $state.raw<Reward | null>(null);
  let trouble = $state('');
  let status = $state('');
  let input = $state(tests[0]?.stdin ?? '');
  let deadline = $state<number | null>(null);
  /** Hints opened after solving. They are free, so the save does not count them. */
  let freeHints = $state(0);
  let secondsLeft = $state(boss?.seconds ?? 0);
  let editor = $state<Editor>();
  let feedback = $state<HTMLElement>();

  const progress = $derived(progressOf(game.save, task.id));
  const openHints = $derived(Math.min(task.hints.length, progress.hints + freeHints));
  const track = $derived(game.tracks.find((one) => one.id === task.track));
  const beyond = $derived(game.tracks.find((one) => one.number === (track?.number ?? 0) + 1)?.title ?? '');
  const needed = $derived(game.tracks.find((one) => one.id === task.needs)?.title);
  const readsInput = tests.some((test) => test.stdin !== undefined);
  const pulled = $derived(result?.tests.slice(0, shown).filter((test) => test.passed).length ?? 0);
  const marks = $derived(
    (result?.compile.diagnostics ?? []).map((one) => ({ ...one, text: explainDiagnostic(one, code) })),
  );
  const clock = $derived(`${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`);
  const pause = (ms: number) => new Promise((done) => setTimeout(done, reducedMotion() ? 0 : ms));

  function fight(): void {
    if (!boss) return;
    result = trial = reward = null;
    shown = 0;
    secondsLeft = boss.seconds;
    deadline = game.save.settings.bossTimer ? Date.now() + boss.seconds * 1000 : null;
    phase = 'work';
    status = 'Der Kampf beginnt.';
    game.sound('start');
  }

  $effect(() => {
    if (deadline === null) return;
    const end = deadline;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (left === secondsLeft) return;
      secondsLeft = left;
      if (left === 60) status = 'Noch eine Minute.';
      if (left <= 10 && left > 0) game.sound('hurry');
      // A check that started in time still counts.
      if (left === 0 && !busy) lose();
    }, 200);
    return () => clearInterval(timer);
  });

  function lose(): void {
    deadline = null;
    phase = 'lost';
    status = 'Die Zeit ist um. Dein Code bleibt erhalten.';
    game.sound('fail');
  }

  async function use(kind: 'run' | 'check', cases: typeof tests): Promise<CheckResult | null> {
    busy = kind;
    trouble = '';
    result = trial = reward = null;
    shown = 0;
    status = kind === 'check' ? 'Dein Code wird geprüft.' : 'Dein Code läuft.';
    try {
      const answer = await game.runner.check(code, cases, task.requiredSyntax.map(({ kind: syntax }) => syntax));
      if (answer.tests.some((test) => ('stopped' in test ? test.stopped === 'timeout' : test.error === 'TimeLimit'))) game.stoppedProgram();
      return answer;
    } catch {
      trouble = 'C# ließ sich nicht starten. Prüfe Deine Verbindung und versuch es noch einmal. Dein Code ist gespeichert.';
      status = trouble;
      return null;
    } finally {
      game.watchRunner();
    }
  }

  async function run(): Promise<void> {
    if (busy) return;
    // Runs the player's own program, without the values and calls a test would add.
    const answer = await use('run', [{ name: '', hidden: false, expected: '', ...(readsInput ? { stdin: input } : {}) }]);
    if (answer?.compile.ok) {
      trial = answer.tests[0] ?? null;
      status = trial && 'output' in trial && !trial.error ? 'Dein Programm ist fertig.' : 'Dein Programm wurde angehalten.';
    } else if (answer) {
      result = answer;
      status = `Fehler in Zeile ${answer.compile.diagnostics[0]?.line}.`;
    }
    if (answer) await show();
    finish();
  }

  async function check(): Promise<void> {
    if (busy || phase !== 'work') return;
    const answer = await use('check', tests);
    if (answer) {
      const passed = isPassed(task, answer);
      if (answer.compile.ok) game.attempt(task);
      result = answer;
      await show();
      for (const [i, test] of answer.tests.entries()) {
        await pause(260);
        shown = i + 1;
        if (test.passed) game.sound('pass', i);
      }
      if (passed) {
        await pause(320);
        deadline = null;
        reward = game.solve(task);
        game.sound(boss ? 'door' : 'win');
        if (reward.levelUp) game.sound('levelUp');
        status = '';
      } else {
        game.sound('fail');
        status = answer.compile.ok
          ? `${answer.tests.filter((test) => test.passed).length} von ${tests.length} Tests bestanden.`
          : `Fehler in Zeile ${answer.compile.diagnostics[0]?.line}. ${marks[0]?.text.replaceAll('`', '') ?? ''}`;
      }
    }
    finish();
  }

  /** The timer waits for a running program, so the end of the fight may be overdue. */
  function finish(): void {
    busy = null;
    if (deadline !== null && secondsLeft === 0) lose();
  }

  async function show(): Promise<void> {
    await pause(0);
    feedback?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function reset(): void {
    if (!confirm('Deinen Code verwerfen und neu anfangen?')) return;
    editor?.replaceAll(task.startCode);
    game.keepCode(task, null);
  }
</script>

<p class="visually-hidden" role="status">{status}</p>

<div class="ds-shell head">
  <a class="ds-textlink small" href="#/">Lernpfad</a>
  <h1 class="ds-display-xl" tabindex="-1">{task.title}</h1>
  <p class="muted">{boss ? 'Boss' : task.needs ? 'Tagesaufgabe' : `Aufgabe ${task.number}`}: {task.goal}. {task.xp} XP{#if isSolved(game.save, task)}, gelöst{/if}</p>
  {#if needed}<p class="muted small">Was Du dafür brauchst, steht im Kapitel „{needed}“. Ist Dir das heute zu schwer, zählt für Deine Serie auch jede andere Aufgabe.</p>{/if}
</div>

{#if boss}
  <div class="ds-shell door-place"><Door bolts={tests.length} {pulled} open={reward !== null} {beyond} /></div>
{/if}

{#if boss && phase === 'intro'}
  <section class="ds-shell intro stack">
    <Rich text={boss.intro} />
    <p>
      {#if game.save.settings.bossTimer}
        Du hast {boss.seconds / 60} Minuten und keine Tipps. Wenn die Zeit abläuft, verlierst Du nichts und trittst einfach neu an.
      {:else}
        Der Timer ist aus. Tipps gibt es trotzdem keine. Du kannst antreten, sooft Du willst.
      {/if}
    </p>
    <label class="switch">
      <input type="checkbox" checked={game.save.settings.bossTimer} onchange={(event) => game.changeSettings({ bossTimer: event.currentTarget.checked })} />
      Mit Timer spielen
    </label>
    <div class="actions">
      <button class="axb" data-variant="primary" data-size="lg" type="button" onclick={fight} disabled={game.csharp === 'loading'}>
        {game.csharp === 'loading' ? 'C# startet noch' : 'Antreten'}
      </button>
    </div>
  </section>
{:else}
  <div class="ds-shell columns">
    <section class="lesson" aria-label="Aufgabe">
      {#if task.lesson}
        <h2>Stell Dir vor</h2>
        <Rich text={task.lesson.analogy} />
        <h2>Das Fachwort: {task.lesson.term}</h2>
        <Rich text={task.lesson.explanation} />
        <pre class="code-block">{task.lesson.example.trimEnd()}</pre>
      {/if}
      <h2>Dein Auftrag</h2>
      <Rich text={task.mission} />
      {#if task.hints.length > 0}
        <h2>Tipps</h2>
        {#if openHints > 0}
          <ol class="hints">
            {#each task.hints.slice(0, openHints) as hint, i (i)}<li class="enter"><Rich inline text={hint} /></li>{/each}
          </ol>
        {/if}
        {#if openHints < task.hints.length}
          {#if progress.hints === 0 && !progress.solvedOn}<p class="muted small">Ohne Tipps gibt es anderthalbmal so viele XP. Hängst Du fest, nimm einen.</p>{/if}
          <button class="axb" data-variant="secondary" data-size="sm" type="button" onclick={() => (progress.solvedOn ? (freeHints += 1) : game.openHint(task))}>
            Tipp {openHints + 1} von {task.hints.length} zeigen
          </button>
        {/if}
      {/if}
    </section>

    <section class="work" aria-label="Code">
      {#if boss && phase === 'work' && deadline !== null}
        <p class={['clock', 'ds-display-m', { urgent: secondsLeft <= 60 }]}><span class="visually-hidden">Restzeit{' '}</span>{clock}</p>
      {/if}
      <Editor
        bind:this={editor}
        {code}
        label="Dein C#-Code"
        describedBy="editor-help"
        {marks}
        onchange={(text) => { code = text; game.keepCode(task, text); }}
        onsubmit={check}
      />
      <p class="muted small help" id="editor-help"><kbd>Strg</kbd> oder <kbd>Cmd</kbd> und <kbd>Enter</kbd> prüft. Mit <kbd>Esc</kbd> und dann <kbd>Tab</kbd> verlässt Du den Editor.</p>
      {#if readsInput}
        <details>
          <summary>Eingabe für „Ausführen“</summary>
          <textarea class="axinput" rows="3" aria-label="Eingabe für Ausführen" spellcheck="false" bind:value={input}></textarea>
        </details>
      {/if}
      <div class="actions">
        {#if phase === 'lost'}
          <button class="axb" data-variant="primary" type="button" onclick={fight}>Neu antreten</button>
        {:else}
          <button class="axb" data-variant={reward ? 'secondary' : 'primary'} type="button" onclick={check} aria-disabled={busy !== null}>
            {busy === 'check' ? (game.csharp === 'loading' ? 'C# startet noch' : 'Prüft') : 'Prüfen'}
          </button>
        {/if}
        <button class="axb" data-variant="secondary" type="button" onclick={run} aria-disabled={busy !== null}>
          {busy === 'run' ? (game.csharp === 'loading' ? 'C# startet noch' : 'Läuft') : 'Ausführen'}
        </button>
        <button class="axb" data-variant="ghost" type="button" onclick={reset}>Neu anfangen</button>
      </div>
      {#if game.csharp === 'loading' && !busy}<p class="muted small">C# startet im Hintergrund. Du kannst schon schreiben.</p>{/if}

      <div class="feedback" bind:this={feedback}>
        {#if phase === 'lost'}
          <div class="ds-note enter stack">
            <p><strong>Die Zeit ist um.</strong> Du verlierst nichts, und Dein Code bleibt stehen. Bau ihn in Ruhe fertig und tritt dann neu an.</p>
          </div>
        {/if}
        {#if trouble}<p class="ds-note">{trouble}</p>{/if}
        {#if reward}<RewardPanel {task} {reward} />{/if}
        {#if trial}
          <h2 class="ds-display-s">Ausgabe</h2>
          {#if 'stopped' in trial || trial.error}<p><Rich inline text={explainFailure(trial)} /></p>{/if}
          {#if 'output' in trial}<pre class="code-block" id="output">{trial.output.slice(0, 5000) || '(leer)'}</pre>{/if}
          <p class="muted small">Das war nur ein Probelauf. „Prüfen“ startet die Tests.</p>
        {/if}
        {#if result}<Results {task} {result} {code} {shown} ongoto={(line) => editor?.goToLine(line)} />{/if}
      </div>
    </section>
  </div>
{/if}

<style>
  .head { padding-block: var(--space-5) var(--space-6); }
  .head h1 { margin-block: var(--space-2) var(--space-3); }
  .head p + p { max-width: 62ch; margin-top: var(--space-2); }
  .intro { max-width: calc(var(--shell-narrow) + 2 * var(--shell-pad)); margin-inline: max(0px, (100% - var(--shell-max)) / 2); }
  .door-place { padding-bottom: var(--space-6); }
  .switch { display: flex; min-height: 44px; align-items: center; gap: var(--space-3); cursor: pointer; }
  .columns { display: grid; gap: var(--space-7) clamp(2rem, 4vw, 4rem); }
  .columns > * { min-width: 0; }
  .lesson h2 { margin-block: var(--space-6) var(--space-2); font-size: 1.1875rem; font-weight: 700; line-height: 1.3; }
  .lesson h2:first-child { margin-top: 0; }
  .lesson .code-block { margin-top: var(--space-4); }
  .lesson .axb { margin-top: var(--space-3); }
  .hints li { padding-block: var(--space-3); border-top: 1px solid var(--line); }
  .clock { margin-bottom: var(--space-3); font-variant-numeric: tabular-nums; }
  .urgent { color: var(--danger); }
  kbd { font: inherit; font-weight: 700; }
  @media (pointer: coarse) { .help { display: none; } }
  .help { margin-block: var(--space-2) var(--space-4); }
  details { margin-bottom: var(--space-4); }
  summary { min-height: 44px; align-content: center; cursor: pointer; }
  textarea { font-family: var(--font-mono); resize: vertical; }
  .actions + p { margin-top: var(--space-3); }
  .feedback { padding-top: var(--space-6); scroll-margin-bottom: var(--space-6); }
  .feedback > :global(* + *) { margin-top: var(--space-4); }
  @media (min-width: 960px) {
    .columns { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); align-items: start; }
  }
</style>
