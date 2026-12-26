<script lang="ts">
  import { buy, inUse, items, owns, use, type Item, type Slot } from '../rules/shop.ts';
  import { game } from './game.svelte.ts';
  import { play } from './sound.ts';

  const groups: { slot: Slot; title: string }[] = [
    { slot: 'editor', title: 'Farben im Editor' },
    { slot: 'cursor', title: 'Schreibmarke' },
    { slot: 'sound', title: 'Klang' },
  ];
  let status = $state('');

  function choose(item: Item): void {
    const bought = !owns(game.save, item);
    if (bought && game.save.bytes < item.price) {
      status = `Für ${item.title} fehlen Dir noch ${item.price - game.save.bytes} Bytes.`;
      return;
    }
    game.set(bought ? buy(game.save, item) : use(game.save, item));
    status = bought ? `${item.title} gehört jetzt Dir und ist in Benutzung.` : `${item.title} ist jetzt in Benutzung.`;
    game.sound('win');
  }
</script>

<div class="ds-shell">
  <h1 class="ds-display-hero" tabindex="-1">Shop</h1>
  <p class="ds-pagehead__lead">
    Du hast {game.save.bytes.toLocaleString('de-DE')} Bytes. Du verdienst sie mit Aufgaben, echtes Geld gibt es hier nicht. Was Du kaufst, sieht anders aus oder klingt anders. Leichter wird das Spiel davon nicht.
  </p>
  <p class="status" role="status">{status}</p>

  {#each groups as { slot, title } (slot)}
    <section>
      <h2 class="ds-display-m">{title}</h2>
      <ul>
        {#each items.filter((item) => item.slot === slot) as item (item.id)}
          {const mine = $derived(owns(game.save, item))}
          {const active = $derived(inUse(game.save, slot).id === item.id)}
          {const missing = $derived(item.price - game.save.bytes)}
          <li class="ds-row">
            <div class="what">
              <h3>{item.title}</h3>
              <p class="muted small">{item.text}</p>
              {#if slot === 'editor'}
                <pre class="sample" data-skin={item.id} aria-hidden="true"><b>string</b> tuer = <span>"offen"</span>; <i>// {item.title}</i></pre>
              {:else if slot === 'cursor'}
                <pre class="sample" aria-hidden="true">tuer<span class={['caret', item.id]}></span></pre>
              {/if}
            </div>
            <div class="actions">
              {#if slot === 'sound'}
                <button class="axb" data-variant="ghost" data-size="sm" type="button" aria-label="Anhören: {item.title}" onclick={() => play('win', true, 0, item.id)}>Anhören</button>
              {/if}
              {#if active}
                <span class="muted small">In Benutzung</span>
              {:else}
                <button class="axb" data-variant="secondary" data-size="sm" type="button" aria-disabled={!mine && missing > 0} onclick={() => choose(item)}
                  aria-label={mine ? `Benutzen: ${item.title}` : `${item.price} Bytes: ${item.title} kaufen`}>
                  {mine ? 'Benutzen' : `${item.price} Bytes`}
                </button>
              {/if}
            </div>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .ds-shell { padding-top: clamp(2rem, 6vw, 5rem); }
  .status { min-height: 1.6em; margin-top: var(--space-4); }
  section { margin-top: var(--space-7); }
  h2 { margin-bottom: var(--space-4); }
  h3 { font-size: 1.0625rem; font-weight: 700; }
  li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-4); }
  .what { flex: 1 1 16rem; min-width: 0; }
  li :global(.axb[aria-disabled='true']) { border-color: var(--panel-edge); color: var(--muted); }
  .sample {
    margin: var(--space-3) 0 0; padding: var(--space-3) var(--space-4); overflow: hidden; max-width: 30rem; border: 1px solid var(--panel-edge);
    background: var(--panel); color: var(--panel-text); font: 0.9375rem/1.6 var(--font-mono); white-space: pre-wrap;
  }
  .sample span:not(.caret) { color: var(--panel-accent); }
  .sample i { color: var(--panel-muted); }
  .caret { display: inline-block; height: 1.3em; vertical-align: text-bottom; }
  .bar { border-left: 2px solid var(--panel-accent); }
  .block { width: 0.6em; background: color-mix(in srgb, var(--panel-accent) 55%, transparent); }
  .line { width: 0.6em; border-bottom: 2px solid var(--panel-accent); }
</style>
