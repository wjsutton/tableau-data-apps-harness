<!-- Picture: every item in one row, by year. -->
<script module>
  import { scaleLinear } from 'd3';
  import { yearsOf } from '../data.js';

  export function placeTimeline(rows, c) {
    const x = scaleLinear(yearsOf(rows), [20, c.w - 20]);
    return { x, at: (item) => ({ x: x(item.year), y: c.h / 2 }) };
  }
</script>

<script>
  let { c, rows, place, part } = $props();
</script>

{#if part === 'behind'}
  {#each yearsOf(rows) as year, i (i)}
    <text class="kit-ax-title" aria-hidden="true" x={place.x(year)} y={c.h / 2 + 40} text-anchor={i ? 'end' : 'start'}>{year}</text>
  {/each}
{/if}
