<script lang="ts">
  import type { Task } from '../content/types.ts';
  import { explainDiagnostic, explainFailure } from '../rules/explain.ts';
  import { describeMismatch } from '../rules/verdict.ts';
  import type { CheckResult } from '../runner/client.ts';
  import Rich from './Rich.svelte';

  let { task, result, code, shown, ongoto }: {
    task: Task;
    result: CheckResult;
    code: string;
    /** How many tests are revealed so far. */
    shown: number;
    ongoto: (line: number) => void;
  } = $props();

  // Further errors in the same line usually follow from the first one.
  const errors = $derived(
    result.compile.diagnostics.filter((one, i, all) => all.findIndex((other) => other.line === one.line) === i).slice(0, 3),
  );
  const missing = $derived(task.requiredSyntax.filter(({ kind }) => result.compile.missingSyntax.includes(kind)));
  const allPassed = $derived(result.tests.length === task.tests.length && result.tests.every((test) => test.passed));
  const firstFailure = $derived(result.tests.findIndex((test) => !test.passed));
</script>

{#if !result.compile.ok}
  <h2 class="ds-display-s">C# versteht den Code noch nicht</h2>
  <p class="muted small">Das zählt nicht als Versuch.</p>
  <ol>
    {#each errors as error, i (i)}
      <li class="row enter">
        <button class="line ds-textlink" type="button" onclick={() => ongoto(error.line)}>Zeile {error.line}</button>
        <p><Rich inline text={explainDiagnostic(error, code)} /></p>
        <p class="muted small" lang="en"><code>{error.id}: {error.message}</code></p>
      </li>
    {/each}
  </ol>
  {#if result.compile.diagnostics.length > errors.length}
    <p class="muted small">Es gibt weitere Meldungen. Oft verschwinden sie, sobald die erste behoben ist.</p>
  {/if}
{:else}
  <h2 class="ds-display-s">{result.tests.slice(0, shown).filter((test) => test.passed).length} von {task.tests.length} Tests bestanden</h2>
  <ol>
    {#each task.tests as test, i (i)}
      {const outcome = $derived(i < shown ? result.tests[i] : undefined)}
      <li class={['row', { enter: outcome }]}>
        <p class="name">
          <span class={['mark', { failed: outcome && !outcome.passed }]} aria-hidden="true">{outcome ? (outcome.passed ? '✓' : '✕') : '·'}</span>
          <span>{test.name}{#if test.hidden}{' '}<span class="muted">(versteckt)</span>{/if}</span>
          <span class="visually-hidden">{outcome ? (outcome.passed ? 'bestanden' : 'nicht bestanden') : 'nicht geprüft'}</span>
        </p>
        {#if outcome && !outcome.passed && i === firstFailure}
          {const failure = $derived('stopped' in outcome || outcome.error ? outcome : null)}
          <div class="detail stack">
            {#if failure}
              <p>
                {#if 'errorLine' in failure && failure.errorLine}<button class="line ds-textlink" type="button" onclick={() => ongoto(failure.errorLine ?? 1)}>Zeile {failure.errorLine}</button><br />{/if}
                <Rich inline text={explainFailure(failure)} />
              </p>
              {#if 'errorMessage' in failure && failure.errorMessage && !['GivenMissing', 'HarnessCompile'].includes(failure.error ?? '')}
                <p class="muted small" lang="en"><code>{failure.error}: {failure.errorMessage}</code></p>
              {/if}
            {:else if test.hidden}
              <p><Rich inline text={test.note ?? ''} /></p>
            {:else if 'output' in outcome}
              <p>{describeMismatch(test.expected, outcome.output)}</p>
            {/if}
            {#if !test.hidden && 'output' in outcome}
              {#if test.probe}<div><h3>Der Test ruft auf</h3><pre class="code-block">{test.probe.trimEnd()}</pre></div>{/if}
              {#if test.stdin}<div><h3>Eingabe</h3><pre class="code-block">{test.stdin}</pre></div>{/if}
              <div class="compare">
                <div><h3>Erwartet</h3><pre class="code-block">{test.expected}</pre></div>
                <div><h3>Deine Ausgabe</h3><pre class="code-block">{outcome.output.slice(0, 2000) || '(leer)'}</pre></div>
              </div>
            {/if}
          </div>
        {/if}
      </li>
    {/each}
  </ol>
  {#if missing.length > 0 && allPassed && shown >= task.tests.length}
    {#each missing as { kind, message } (kind)}<div class="ds-note enter"><Rich text={message} /></div>{/each}
  {/if}
{/if}

<style>
  .row { padding-block: var(--space-3); border-top: 1px solid var(--line); }
  ol { margin-top: var(--space-4); border-bottom: 1px solid var(--line); }
  .name { display: flex; gap: var(--space-3); }
  .mark { width: 1ch; font-weight: 700; }
  .failed { color: var(--danger); }
  .detail { margin: var(--space-3) 0 var(--space-3) calc(1ch + var(--space-3)); }
  .compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: var(--space-3); }
  h3 { margin-bottom: var(--space-1); font-size: var(--ds-text-sm); font-weight: 500; color: var(--muted); }
  .line { padding: 0; border: 0; background: none; font: inherit; font-weight: 700; cursor: pointer; text-decoration: underline; text-decoration-color: var(--accent); }
</style>
