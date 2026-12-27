<script lang="ts">
  import { newSave } from '../save/schema.ts';
  import { parseSave } from '../save/storage.ts';
  import { game } from './game.svelte.ts';
  import { pwa } from './pwa.svelte.ts';

  let message = $state('');
  let failed = $state(false);
  let file: HTMLInputElement;

  function say(text: string, isError = false): void {
    message = text;
    failed = isError;
  }

  function download(): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(game.save, null, 2)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'codehack-spielstand.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('Der Spielstand ist als Datei gespeichert.');
  }

  async function upload(): Promise<void> {
    const chosen = file.files?.[0];
    if (!chosen) return;
    const parsed = parseSave(await chosen.text());
    file.value = '';
    if (!parsed.ok) {
      say(
        parsed.reason === 'newer'
          ? 'Diese Datei stammt aus einer neueren Version von CodeHack. Lade die Seite neu und versuch es noch einmal.'
          : 'Diese Datei ist kein gültiger Spielstand. An Deinem jetzigen Stand hat sich nichts geändert.',
        true,
      );
      return;
    }
    if (!confirm(`Den jetzigen Spielstand (${game.save.xp} XP) durch die Datei (${parsed.save.xp} XP) ersetzen?`)) return;
    game.set(parsed.save);
    say('Der Spielstand aus der Datei ist geladen.');
  }

  function erase(): void {
    if (!confirm('Den ganzen Spielstand löschen? Das lässt sich nur mit einer gespeicherten Datei rückgängig machen.')) return;
    game.set({ ...newSave(), settings: game.save.settings });
    location.hash = '#/';
  }
</script>

<div class="ds-shell">
  <h1 class="ds-display-xl" tabindex="-1">Einstellungen</h1>

  <section>
    <h2 class="ds-display-s">Spiel</h2>
    <label><input type="checkbox" checked={game.save.settings.sound} onchange={(event) => { game.changeSettings({ sound: event.currentTarget.checked }); game.sound('win'); }} /> Töne</label>
    <label><input type="checkbox" checked={game.save.settings.bossTimer} onchange={(event) => game.changeSettings({ bossTimer: event.currentTarget.checked })} /> Timer bei Bossen</label>
    <p class="muted small">Ohne Timer zählt ein Sieg genauso.</p>
  </section>

  <section>
    <h2 class="ds-display-s">Spielstand</h2>
    <p>Dein Stand liegt nur in diesem Browser. Als Datei kannst Du ihn sichern oder auf ein anderes Gerät mitnehmen.</p>
    <div class="actions">
      <button class="axb" data-variant="secondary" type="button" onclick={download}>Als Datei speichern</button>
      <button class="axb" data-variant="secondary" type="button" onclick={() => file.click()}>Datei laden</button>
      <input class="visually-hidden" type="file" accept="application/json,.json" aria-label="Spielstand-Datei" tabindex="-1" bind:this={file} onchange={upload} />
    </div>
    <p role="status" class={{ failed }}>{message}</p>
  </section>

  <section>
    <h2 class="ds-display-s">Ohne Internet spielen</h2>
    <p id="offline">
      {pwa.offline
        ? 'Alles ist auf diesem Gerät gespeichert. Du kannst auch ohne Verbindung spielen.'
        : pwa.possible
          ? 'Das Spiel wird noch auf dieses Gerät geladen. Lass die Seite so lange offen.'
          : 'Dieser Browser kann das Spiel hier nicht speichern. Du brauchst eine Verbindung.'}
    </p>
    <p class="muted small">Über das Menü Deines Browsers kannst Du CodeHack auch als App auf den Startbildschirm legen.</p>
  </section>

  <section>
    <h2 class="ds-display-s">Von vorn beginnen</h2>
    <p>Löscht XP, Bytes, Erfolge und Deinen Code auf diesem Gerät.</p>
    <button class="axb" data-variant="secondary" type="button" onclick={erase}>Spielstand löschen</button>
  </section>
</div>

<style>
  .ds-shell { padding-top: clamp(2rem, 5vw, 4rem); }
  section { max-width: var(--shell-narrow); margin-top: var(--space-7); padding-top: var(--space-5); border-top: 1px solid var(--line); }
  section > :global(* + *) { margin-top: var(--space-3); }
  label { display: flex; min-height: 44px; align-items: center; gap: var(--space-3); cursor: pointer; }
  .failed { color: var(--danger); }
</style>
