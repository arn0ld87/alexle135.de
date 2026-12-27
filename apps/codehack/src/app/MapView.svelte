<script lang="ts">
  import type { Task, Track } from '../content/types.ts';
  import { isSolved, isTaskOpen, isTrackOpen, nextTask } from '../rules/unlock.ts';
  import { game } from './game.svelte.ts';

  const next = $derived(nextTask(game.save, game.tracks));
  const bossBefore = (track: Track): string =>
    game.tracks.find((one) => one.number === track.number - 1)?.tasks.find((task) => task.boss)?.title ?? '';
  const state = (task: Task): string =>
    isSolved(game.save, task) ? 'Gelöst' : isTaskOpen(game.save, game.tracks, task) ? `${task.xp} XP` : 'Erst alle Aufgaben lösen';
</script>

<div class="ds-shell">
  <header class="top">
    <h1 class="ds-display-hero" tabindex="-1">Lernpfad</h1>
    <p class="ds-pagehead__lead">45 Aufgaben, 8 Bosse und jeden Tag eine Tagesaufgabe. Jeder Sieg öffnet das nächste Kapitel.</p>
    {#if next}
      <p class="go"><a class="axb" data-variant="primary" data-size="lg" href="#/aufgabe/{next.id}">{next.boss ? 'Gegen' : 'Weiter mit'}: {next.title}</a></p>
    {:else}
      <p class="go">Du hast alles gelöst, was auf Deinem Weg liegt. Jede offene Aufgabe kannst Du jederzeit wieder spielen.</p>
    {/if}
    <p class="today">
      {#if game.dailySolved}
        Die Tagesaufgabe ist gelöst. Morgen gibt es eine neue.
      {:else}
        Heute für alle: <a href="#/heute">{game.daily.title}</a>, {game.daily.xp} XP und doppelte Bytes
      {/if}
    </p>
  </header>

  <ol>
    {#each game.tracks as track (track.id)}
      {const open = $derived(isTrackOpen(game.save, game.tracks, track))}
      <li class={['track', { closed: !open }]}>
        <div>
          <h2 class="ds-display-m">{track.title}</h2>
          <p class="muted">{track.summary}</p>
        </div>
        {#if !open}
          <p class="muted small">Öffnet sich nach dem Sieg gegen: {bossBefore(track)}</p>
        {:else if track.tasks.every((task) => isSolved(game.save, task))}
          <details><summary>Alle {track.tasks.length} gelöst. Zum Üben öffnen</summary>{@render list(track)}</details>
        {:else}
          {@render list(track)}
        {/if}
      </li>
    {/each}
  </ol>
</div>

{#snippet list(track: Track)}
  <ol class="tasks">
    {#each track.tasks as task (task.id)}
      {const solved = $derived(isSolved(game.save, task))}
      {const reachable = $derived(isTaskOpen(game.save, game.tracks, task))}
      <li class={{ boss: task.boss, next: task === next }}>
        <span class={['node', { solved }]} aria-hidden="true">{solved ? '✓' : ''}</span>
        <div class="text">
          {#if reachable}<a href="#/aufgabe/{task.id}">{task.title}</a>{:else}<span>{task.title}</span>{/if}
          <p class="muted small">{task.boss ? 'Boss. ' : ''}{task.goal}</p>
        </div>
        <span class="muted small state">{state(task)}</span>
      </li>
    {/each}
  </ol>
{/snippet}

<style>
  .top { padding-block: clamp(2rem, 6vw, 5rem) clamp(2.5rem, 5vw, 4rem); }
  .go { margin-top: var(--space-6); }
  .today { margin-top: var(--space-5); }
  summary { min-height: 44px; align-content: center; cursor: pointer; }
  .track { display: grid; gap: var(--space-5) clamp(2rem, 5vw, 6rem); padding-block: var(--space-6); border-top: 1px solid var(--line); }
  .track h2 + p { margin-top: var(--space-2); }
  .track:last-child { border-bottom: 1px solid var(--line); }
  .closed { padding-block: var(--space-4); }
  .closed h2 { font-size: var(--text-display-s); color: var(--muted); }
  .tasks li { position: relative; display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; gap: var(--space-4); align-items: start; padding-block: var(--space-3); }
  /* The path that connects the tasks. */
  .tasks li:not(:last-child)::before { content: ''; position: absolute; top: 40px; bottom: -14px; left: 11px; width: 1px; background: var(--panel-edge); }
  .node { display: grid; width: 24px; height: 24px; margin-top: 2px; place-items: center; border: 1px solid var(--panel-edge); font-size: 0.875rem; font-weight: 700; line-height: 1; }
  .solved { border-color: var(--ink); background: var(--ink); color: var(--paper); }
  .next .node { outline: 2px solid var(--accent); }
  .boss .node:not(.solved) { transform: rotate(45deg) scale(0.85); }
  a:not(.axb) { color: var(--ink); font-weight: 700; text-decoration-color: var(--accent); text-decoration-thickness: 1px; text-underline-offset: 0.3em; }
  .tasks a::after { content: ''; position: absolute; inset: 0; }
  .text { min-width: 0; }
  .state { padding-top: 2px; text-align: right; }
  @media (max-width: 480px) { .state { max-width: 6.5rem; } }
  @media (min-width: 801px) { .track { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); } }
</style>
