<script lang="ts">
  import { game } from './game.svelte.ts';

  let choice = $state(1);
  const skippable = game.tracks.filter((track) => track.tasks.some((task) => task.boss));
  const first = skippable[0]!;
</script>

<div class="ds-shell">
  <h1 class="ds-display-hero" tabindex="-1">C# lernen, eine Tür nach der anderen</h1>
  <p class="ds-pagehead__lead">Du schreibst echten Code, und Dein Browser prüft ihn sofort. Du brauchst kein Konto, und Dein Spielstand bleibt auf diesem Gerät.</p>
  <form onsubmit={(event) => { event.preventDefault(); game.set({ ...game.save, startTrack: choice }); location.hash = '#/'; }}>
    <fieldset>
      <legend class="ds-display-m">Wo steigst Du ein?</legend>
      <label class="ds-row">
        <input type="radio" name="start" value={1} bind:group={choice} />
        <span><strong>Ganz vorn</strong><br /><span class="muted">{first.summary}</span></span>
      </label>
      {#each skippable as track (track.id)}
        <label class="ds-row">
          <input type="radio" name="start" value={track.number + 1} bind:group={choice} />
          <span>
            <strong>{track.title} überspringen</strong><br />
            <span class="muted">Du beginnst mit „{game.tracks[track.number]?.title}“. Alles davor bleibt offen, auch der Boss.</span>
          </span>
        </label>
      {/each}
    </fieldset>
    <button class="axb" data-variant="primary" data-size="lg" type="submit">Losspielen</button>
  </form>
</div>

<style>
  .ds-shell { padding-top: clamp(2.5rem, 7vw, 6rem); }
  h1 { max-width: 14ch; }
  form { max-width: var(--shell-narrow); margin-top: var(--space-9); }
  fieldset { margin: 0 0 var(--space-6); padding: 0; border: 0; }
  legend { margin-bottom: var(--space-4); padding: 0; }
  label { display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: var(--space-4); cursor: pointer; }
  input { margin-top: 3px !important; }
</style>
