<script lang="ts">
  // The boss guards a door. Every passed test pulls a bolt, the last one opens it.
  let { bolts, pulled, open, beyond }: { bolts: number; pulled: number; open: boolean; beyond: string } = $props();
  const gap = $derived(220 / (bolts + 1));
  const seams = [60, 120, 180, 240, 300, 360];
</script>

<div class="door" role="img" aria-label={open ? 'Die Tür ist offen.' : `Tür mit ${bolts} Riegeln, ${pulled} davon offen.`}>
  <p class={['beyond', 'ds-display-m', { open }]}>{beyond}</p>
  <svg viewBox="0 0 1200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g class={['leaf', 'left', { open }]}>
      <rect class="plate" width="600" height="220" />
      {#each seams as x (x)}<path class="seam" d="M{x} 0V220" />{/each}
      {#each { length: bolts }, i (i)}<rect class="case" x="470" y={gap * (i + 1) - 14} width="100" height="28" />{/each}
    </g>
    <g class={['leaf', 'right', { open }]}>
      <rect class="plate" x="600" width="600" height="220" />
      {#each seams as x (x)}<path class="seam" d="M{1200 - x} 0V220" />{/each}
      {#each { length: bolts }, i (i)}
        <rect class="case" x="630" y={gap * (i + 1) - 14} width="200" height="28" />
        <rect class={['bolt', { pulled: i < pulled }]} x="480" y={gap * (i + 1) - 7} width="190" height="14" />
      {/each}
    </g>
  </svg>
</div>

<style>
  .door { position: relative; height: clamp(9rem, 22vw, 13.75rem); overflow: hidden; border: 1px solid var(--panel-edge); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .leaf { transition: transform var(--dur-slow) var(--ease-inout) var(--dur-base); }
  .left.open { transform: translateX(-600px); }
  .right.open { transform: translateX(600px); }
  .plate { fill: var(--panel); stroke: var(--panel-edge); }
  .seam { stroke: var(--line); }
  .case { fill: var(--paper); stroke: var(--panel-edge); }
  .bolt { fill: var(--ink); transition: transform var(--dur-slow) var(--ease-out); }
  .bolt.pulled { transform: translateX(155px); }
  .beyond {
    position: absolute; inset: 0; display: grid; place-items: center; padding: var(--space-4); text-align: center;
    opacity: 0; transition: opacity var(--dur-slow) var(--dur-slow);
  }
  .beyond.open { opacity: 1; }
</style>
