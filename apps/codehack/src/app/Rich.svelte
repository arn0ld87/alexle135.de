<script lang="ts">
  // Task texts know two things only: paragraphs, and `code` in backticks.
  let { text, inline = false }: { text: string; inline?: boolean } = $props();
  const paragraphs = $derived(text.trim().split(/\n\s*\n/).map((part) => part.replaceAll('\n', ' ').split('`')));
</script>

{#snippet parts(list: string[])}{#each list as part, i (i)}{#if i % 2}<code>{part}</code>{:else}{part}{/if}{/each}{/snippet}

{#if inline}{@render parts(paragraphs.flat())}{:else}{#each paragraphs as list, i (i)}<p>{@render parts(list)}</p>{/each}{/if}

<style>
  p + p { margin-top: var(--space-3); }
  p { max-width: 62ch; }
</style>
