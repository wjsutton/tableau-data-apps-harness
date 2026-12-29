<!-- Picture: items by year and value, the best one named. -->
<script module>
  import { extent, scaleLinear } from 'd3';
  import { bestOf, yearsOf } from '../data.js';

  export function placeValues(rows, c) {
    const x = scaleLinear(yearsOf(rows), [40, c.w - 20]);
    const y = scaleLinear(extent(rows, (item) => item.value), [c.h - 40, 30]).nice();
    return { x, y, at: (item) => ({ x: x(item.year), y: y(item.value) }) };
  }
</script>

<script>
  import Names from '../lib/Names.svelte';
  let { c, rows, place, part } = $props();
  const best = $derived(bestOf(rows));
</script>

{#if part === 'behind'}
  <g aria-hidden="true">
    {#each place.y.ticks(4) as value (value)}
      <line class="kit-rule" x1="40" x2={c.w} y1={place.y(value)} y2={place.y(value)} />
      <text class="kit-ax-title" x="32" y={place.y(value) + 5} text-anchor="end">{value.toLocaleString('en-GB', { notation: 'compact' })}</text>
    {/each}
  </g>
{:else}
  <Names {c} items={[{ ...place.at(best), r: 9, text: best.name }]} avoid={rows.map((item) => ({ ...place.at(item), r: 6 }))} />
{/if}
