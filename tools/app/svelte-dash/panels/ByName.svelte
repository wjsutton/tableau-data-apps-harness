<!-- The lead panel: a bar for each of the biggest items. Every bar stays when one is picked, so it can be compared. -->
<script>
  import { scaleBand, scaleLinear } from 'd3';
  import { biggestFirst, short } from '../data.js';
  import Panel from '../lib/Panel.svelte';
  import Things from '../lib/Things.svelte';
  let { rows, picked, pick } = $props();

  const MOST = 10;
  const ranked = $derived(biggestFirst(rows));
  const bars = $derived(ranked.filter((item, i) => i < MOST || item.name === picked));
  const says = $derived(`${ranked[0].name} is first with ${short(ranked[0].value)}; ${picked ? `${picked} is number ${ranked.findIndex((item) => item.name === picked) + 1}` : `${bars.length} of ${rows.length} are drawn`}`);
  const yOf = (c) => scaleBand(bars.map((item) => item.name), [0, c.h]).padding(0.25);
  const xOf = (c) => scaleLinear([0, ranked[0].value], [0, c.w - 170]);
</script>

<Panel name="Items by value" title={`${ranked[0].name} leads the ${rows.length} items`} {says} cols={7} rows={2} phone="420px" key={picked ? [{ label: picked, colour: 'var(--accent)' }] : []}>
  {#snippet chart(c)}
    {const y = $derived(yOf(c))}
    {const x = $derived(xOf(c))}
    <Things {c} items={bars} key={(item) => item.name} at={(item) => ({ x: 110, y: y(item.name) })} text={(item) => [item.name, short(item.value)]} order={(item) => -item.value} onPick={(item) => pick(item.name)}>
      {#snippet mark(item)}<rect data-bar-value={item.value} width={x(item.value)} height={y.bandwidth()} fill={item.name === picked ? 'var(--accent)' : 'var(--quiet)'} />{/snippet}
    </Things>
    <g aria-hidden="true">
      {#each bars as item (item.name)}
        <text x="102" y={y(item.name) + y.bandwidth() / 2 + 5} text-anchor="end">{item.name}</text>
        <text x={116 + x(item.value)} y={y(item.name) + y.bandwidth() / 2 + 5}>{short(item.value)}</text>
      {/each}
    </g>
  {/snippet}
</Panel>
