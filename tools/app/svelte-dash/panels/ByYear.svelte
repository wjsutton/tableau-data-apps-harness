<!-- The second panel: every item by year and value, the picked one lit. -->
<script>
  import { extent, scaleLinear } from 'd3';
  import { short } from '../data.js';
  import Panel from '../lib/Panel.svelte';
  import Things from '../lib/Things.svelte';
  let { rows, picked, pick } = $props();

  const years = $derived(extent(rows, (item) => item.year));
  const says = $derived(picked ? `${picked} is from ${rows.find((item) => item.name === picked).year}` : `${rows.length} items, from ${years[0]} to ${years[1]}`);
  const xOf = (c) => scaleLinear(years, [50, c.w - 16]);
  const yOf = (c) => scaleLinear([0, Math.max(...rows.map((item) => item.value))], [c.h - 28, 12]).nice();
</script>

<Panel name="Items by year" title={`Value by year, ${years.join(' to ')}`} {says} cols={5} rows={2} key={picked ? [{ label: picked, colour: 'var(--accent)' }] : []}>
  {#snippet chart(c)}
    {const x = $derived(xOf(c))}
    {const y = $derived(yOf(c))}
    <g aria-hidden="true">
      {#each y.ticks(4) as value (value)}
        <line class="kit-rule" x1="42" x2={c.w} y1={y(value)} y2={y(value)} />
        <text x="36" y={y(value) + 5} text-anchor="end">{short(value)}</text>
      {/each}
      {#each years as year, i (i)}<text x={x(year)} y={c.h - 6} text-anchor={i ? 'end' : 'start'}>{year}</text>{/each}
    </g>
    <Things {c} items={rows} key={(item) => item.name} at={(item) => ({ x: x(item.year), y: y(item.value) })} text={(item) => [item.name, String(item.year), short(item.value)]} order={(item) => item.year} onPick={(item) => pick(item.name)}>
      {#snippet mark(item)}<circle r={item.name === picked ? 9 : 6} fill={item.name === picked ? 'var(--accent)' : 'var(--quiet)'} />{/snippet}
    </Things>
  {/snippet}
</Panel>
