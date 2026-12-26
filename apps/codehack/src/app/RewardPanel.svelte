<script lang="ts">
  import type { Task } from '../content/types.ts';
  import type { Reward } from '../rules/progress.ts';
  import { nextTask } from '../rules/unlock.ts';
  import { game, reducedMotion } from './game.svelte.ts';

  let { task, reward }: { task: Task; reward: Reward } = $props();

  const next = $derived(nextTask(game.save, game.tracks));
  const number = (value: number): string => value.toLocaleString('de-DE');
  let xp = $state(0);
  let title: HTMLHeadingElement;

  $effect(() => {
    title.focus();
    const target = reward.xp;
    if (reducedMotion()) {
      xp = target;
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function count(now) {
      const part = Math.min(1, (now - start) / 700);
      xp = Math.round(target * (1 - (1 - part) ** 3));
      if (part < 1) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<section class="reward enter" aria-labelledby="reward-title">
  <h2 class="ds-display-l" id="reward-title" tabindex="-1" bind:this={title}>{task.boss ? 'Tür offen' : 'Gelöst'}</h2>
  {#if task.boss}<p>{task.boss.victory}</p>{/if}
  {#if reward.counted}
    <p class="xp"><span class="ds-display-xl" aria-hidden="true">+{number(xp)} XP</span><span class="visually-hidden">Plus {reward.xp} XP</span></p>
    <dl>
      <div><dt>Aufgabe</dt><dd>{reward.base} XP</dd></div>
      {#if reward.noHints}<div><dt>Ohne Tipps</dt><dd>x{number(1.5)}</dd></div>{/if}
      {#if reward.firstTry}<div><dt>Erster Versuch</dt><dd>x{number(1.3)}</dd></div>{/if}
      {#if reward.streak > 1}<div><dt>Serie</dt><dd>x{number(reward.streak)}</dd></div>{/if}
      <div><dt>Bytes</dt><dd>+{reward.bytes}</dd></div>
    </dl>
  {:else}
    <p>Schon einmal gelöst, deshalb gibt es keine neuen XP. Für Deine Serie zählt der Tag trotzdem.</p>
  {/if}
  {#if reward.levelUp}
    <p class="ds-note">Neues Level: <strong>{reward.levelUp.number}, {reward.levelUp.title}</strong></p>
  {/if}
  {#each reward.achievements as one (one.id)}<p class="ds-note">Erfolg: <strong>{one.title}</strong>. {one.text}</p>{/each}
  <div class="actions">
    {#if next && next.id !== task.id}
      <a class="axb" data-variant="primary" href="#/aufgabe/{next.id}">{next.boss ? 'Zum Boss' : 'Weiter'}: {next.title}</a>
    {/if}
    <a class="axb" data-variant={next ? 'ghost' : 'primary'} href="#/">Zum Lernpfad</a>
  </div>
</section>

<style>
  .reward { padding-block: var(--space-5); border-top: 1px solid var(--ink); }
  .reward > * + * { margin-top: var(--space-4); }
  h2:focus { outline: none; }
  .xp { font-variant-numeric: tabular-nums; }
  dl { display: grid; margin-block: 0; max-width: 22rem; }
  dl div { display: flex; justify-content: space-between; padding-block: var(--space-2); border-top: 1px solid var(--line); }
  dd { margin: 0; font-variant-numeric: tabular-nums; }
</style>
