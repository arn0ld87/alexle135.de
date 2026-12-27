<script lang="ts">
  import { achievements } from '../rules/achievements.ts';
  import { levelFor, levels } from '../rules/levels.ts';
  import { streakMultiplier } from '../rules/streak.ts';
  import { game } from './game.svelte.ts';

  const now = $derived(levelFor(game.save.xp));
  const number = (value: number): string => value.toLocaleString('de-DE');
</script>

<div class="ds-shell">
  <h1 class="ds-display-hero" tabindex="-1">{now.level.title}</h1>
  <p class="ds-pagehead__lead">
    Level {now.level.number} von {levels.length}.
    {#if now.next}Noch {number(now.next.fromXp - game.save.xp)} XP bis {now.next.title}.{:else}Höher geht es nicht.{/if}
  </p>
  <dl>
    <div><dt>XP</dt><dd>{number(game.save.xp)}</dd></div>
    <div><dt>Bytes</dt><dd>{number(game.save.bytes)}</dd></div>
    <div><dt>Tagesaufgaben</dt><dd>{number(game.save.daily.solved)}</dd></div>
    <div><dt>Serie</dt><dd>x{number(streakMultiplier(game.streak))}</dd></div>
  </dl>
  <p class="muted">Löst Du am nächsten Tag wieder etwas, wächst die Serie um 0,25, höchstens auf 3. Ein Tag Pause kostet eine Stufe, nicht die ganze Serie.</p>

  <h2 class="ds-display-m">Erfolge</h2>
  <ul>
    {#each achievements as one (one.id)}
      {const day = $derived(game.save.achievements[one.id])}
      <li class={['ds-row', { missing: !day }]}>
        <span><strong>{one.title}</strong><br /><span class="muted">{one.text}</span></span>
        <span class="muted small">{day ? new Date(`${day}T12:00`).toLocaleDateString('de-DE') : 'Noch offen'}</span>
      </li>
    {/each}
  </ul>
</div>

<style>
  .ds-shell { padding-top: clamp(2rem, 6vw, 5rem); }
  h2 { margin-block: var(--space-9) var(--space-4); }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, max-content)); gap: var(--space-5) var(--space-7); margin-block: var(--space-7) var(--space-4); }
  dt { color: var(--muted); font-size: var(--ds-text-sm); }
  dd { margin: 0; font-size: var(--text-display-m); font-weight: 500; font-stretch: 118%; font-variant-numeric: tabular-nums; }
  p { max-width: 62ch; }
  li { display: flex; justify-content: space-between; gap: var(--space-4); }
  .missing strong { color: var(--muted); }
  li > :last-child { flex: none; }
</style>
