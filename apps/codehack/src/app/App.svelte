<script lang="ts">
  import { tick } from 'svelte';
  import { levelFor } from '../rules/levels.ts';
  import { isTaskOpen } from '../rules/unlock.ts';
  import logo from './brand/logo-symbol-on-dark.svg';
  import wordmark from './brand/wordmark-on-dark.svg';
  import { game } from './game.svelte.ts';
  import MapView from './MapView.svelte';
  import ProfileView from './ProfileView.svelte';
  import { pwa } from './pwa.svelte.ts';
  import SettingsView from './SettingsView.svelte';
  import ShopView from './ShopView.svelte';
  import TaskView from './TaskView.svelte';
  import Welcome from './Welcome.svelte';

  let route = $state(location.hash.slice(2));
  game.enter(location.hash.slice(2));
  const now = $derived(levelFor(game.save.xp));
  const task = $derived.by(() => {
    if (route === 'heute') return game.daily;
    const id = route.startsWith('aufgabe/') ? route.slice('aufgabe/'.length) : null;
    const found = game.tasks.find((one) => one.id === id);
    return found && isTaskOpen(game.save, game.tracks, found) ? found : null;
  });
  const isNew = $derived(game.save.startTrack === null && route !== 'einstellungen');
  const title = $derived(
    isNew ? 'CodeHack' : `${task?.title ?? ({ profil: 'Profil', shop: 'Shop', einstellungen: 'Einstellungen' }[route] ?? 'Lernpfad')} | CodeHack`,
  );

  async function navigate(): Promise<void> {
    route = location.hash.slice(2);
    game.enter(route);
    await tick();
    scrollTo(0, 0);
    document.querySelector('h1')?.focus({ preventScroll: true });
  }
</script>

<svelte:head><title>{title}</title></svelte:head>
<svelte:window onhashchange={navigate} />

<header class="bar">
  <div class="ds-shell">
    <a class="home" href="#/"><img src={logo} alt="" width="32" height="32" /><span>CodeHack</span></a>
    {#if game.save.startTrack !== null}
      <nav aria-label="Hauptmenü">
        <a href="#/profil" aria-current={route === 'profil' ? 'page' : undefined}>Level {now.level.number}<span class="wide">, {game.save.xp.toLocaleString('de-DE')} XP</span></a>
        <a href="#/shop" aria-current={route === 'shop' ? 'page' : undefined}>Shop</a>
        <a href="#/einstellungen" aria-current={route === 'einstellungen' ? 'page' : undefined}>Einstellungen</a>
      </nav>
    {/if}
  </div>
  <div class="level" role="progressbar" aria-label="Fortschritt bis zum nächsten Level" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(now.progress * 100)}>
    <div style:transform="scaleX({now.progress})"></div>
  </div>
</header>

<main>
  {#if game.problem}
    <div class="ds-shell"><p class="ds-note problem" role="alert">
      {game.problem === 'broken'
        ? 'Dein Spielstand war beschädigt und ließ sich nicht lesen. Eine Kopie liegt noch im Speicher Deines Browsers. Hast Du eine gespeicherte Datei, lade sie in den Einstellungen.'
        : 'Dein Browser speichert gerade nichts, zum Beispiel im privaten Modus. Du kannst spielen, aber Dein Stand geht beim Schließen verloren.'}
    </p></div>
  {/if}
  {#if game.csharp === 'failed'}
    <div class="ds-shell"><p class="ds-note problem" role="alert">C# ließ sich nicht laden. Prüfe Deine Verbindung und lade die Seite neu.</p></div>
  {/if}
  {#if pwa.refresh}
    <div class="ds-shell"><p class="ds-note problem" role="status">Es gibt eine neue Version. Dein Stand bleibt erhalten. <button class="axb" data-variant="secondary" data-size="sm" type="button" onclick={pwa.refresh}>Neu laden</button></p></div>
  {/if}
  {#if game.news}
    <div class="ds-shell"><p class="ds-note problem" role="status">{game.news}</p></div>
  {/if}

  {#if isNew}
    <Welcome />
  {:else if task}
    {#key task.id}<TaskView {task} />{/key}
  {:else if route === 'profil'}
    <ProfileView />
  {:else if route === 'shop'}
    <ShopView />
  {:else if route === 'einstellungen'}
    <SettingsView />
  {:else}
    <MapView />
  {/if}
</main>

<footer>
  <div class="ds-shell">
    <a href="https://alex-schneider.dev"><img src={wordmark} alt="Alex-Schneider.dev" height="20" /></a>
    <nav aria-label="Rechtliches">
      <a href="https://alex-schneider.dev/legal/impressum/">Impressum</a>
      <a href="https://alex-schneider.dev/legal/datenschutz/">Datenschutz</a>
    </nav>
  </div>
</footer>

<style>
  .bar { position: sticky; z-index: 2; top: 0; background: var(--paper); }
  .bar .ds-shell { display: flex; min-height: 60px; align-items: center; justify-content: space-between; gap: var(--space-4); }
  .home { display: flex; min-height: 44px; align-items: center; gap: var(--space-3); color: var(--ink); font-weight: 500; font-stretch: 118%; text-decoration: none; }
  nav { display: flex; gap: var(--space-5); font-size: var(--ds-text-sm); font-variant-numeric: tabular-nums; }
  nav a { display: inline-flex; min-height: 44px; align-items: center; color: var(--ink); text-decoration: none; }
  nav a:hover, nav a[aria-current] { text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 0.35em; }
  .level { height: 2px; background: var(--line); }
  .level div { height: 100%; background: var(--accent); transform-origin: left; transition: transform var(--dur-slow) var(--ease-out); }
  .problem { margin-top: var(--space-4); }
  footer { padding-block: var(--space-6); border-top: 1px solid var(--line); }
  footer .ds-shell { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3) var(--space-5); }
  footer a { display: inline-flex; min-height: 44px; align-items: center; }
  @media (max-width: 480px) { .wide { display: none; } nav { gap: var(--space-4); } }
  @media (max-width: 420px) { .home span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
</style>
