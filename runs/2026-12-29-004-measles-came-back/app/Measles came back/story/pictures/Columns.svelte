<!-- Yearly columns: their two axes, the dashed figures from outside the data, and each beat's own notes. -->
<script>
  import { NATIONAL, OUTSIDE, whole } from '../data.js';
  import { CRIMSON, INK, NO_RATE, PAGE, RULE } from '../colours.js';
  import { COLUMNS, columnScales } from '../layout.js';
  import Answer from '../notes/Answer.svelte';
  import Back from '../notes/Back.svelte';
  import Cliff from '../notes/Cliff.svelte';
  import Clumps from '../notes/Clumps.svelte';
  import Now from '../notes/Now.svelte';
  let { c, data, beat, part } = $props();
  const NOTES = { cliff: Cliff, back: Back, clumps: Clumps, now: Now, answer: Answer };
  const s = $derived(columnScales(c, beat));
  const Notes = $derived(NOTES[beat]);
  const ticks = $derived({ cliff: [0, 250000, 500000, 750000, 1000000], answer: [0, 250000, 500000, 750000, 1000000], back: [0, 10000, 20000, 30000], now: [0, 10000, 20000, 30000], clumps: [0, 500, 1000] }[beat]);
  const short = (v) => (v >= 1000000 ? '1m' : v >= 1000 ? `${v / 1000}k` : String(v));
  const years = $derived(
    (c.phone
      ? { 1928: [1928, 1950, 1970, 1990, 2022], 1981: [1981, 1990, 2000, 2010, 2022], 1993: [1993, 2000, 2010, 2022] }[COLUMNS[beat].from]
      : { 1928: [1928, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2022], 1981: [1981, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2022], 1993: [1993, 2000, 2005, 2010, 2015, 2019, 2022] }[COLUMNS[beat].from]
    ).concat(COLUMNS[beat].to > 2022 ? [2026] : []).filter((y) => !(COLUMNS[beat].to > 2022 && y === 2022)),
  );
  // The national counts for the years this file falls well short in.
  const caps = $derived(Object.entries(NATIONAL).map(([year, count]) => ({ year: Number(year), count, have: data.totals.get(Number(year)) })).filter((d) => d.year >= s.from));
  const outside = $derived(OUTSIDE.filter((d) => d.year <= s.to));
</script>

{#if part === 'behind'}
  <text x="0" y={s.top - 14}>{beat === 'clumps' ? 'Cases a year' : c.phone ? 'Height: cases. Colour: each state\'s rate per 100,000' : 'Height: reported cases a year. Colour: each state\'s cases per 100,000 people'}</text>
  {#each ticks as v (v)}
    <line x1={s.left} x2={s.right} y1={s.y(v)} y2={s.y(v)} stroke={v === 0 ? INK : RULE} stroke-width="1" />
    <text x={s.left - 7} y={s.y(v)} dy="0.35em" text-anchor="end">{c.phone ? short(v) : whole(v)}</text>
  {/each}
  {#each years as year (year)}
    <text x={s.x(year) + (year === s.to ? (beat === 'now' ? s.wide : s.bar) : s.bar / 2)} y={s.bottom + 18} text-anchor={year === s.to ? 'end' : 'middle'}>{year}</text>
  {/each}
{:else}
  <!-- Figures from outside the data are dashed and hatched. On the answer beat they are too small to hatch. -->
  <defs>
    <pattern id="outside-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="4" height="4" fill={PAGE} />
      <rect width="1.5" height="4" fill={CRIMSON} />
    </pattern>
  </defs>
  {#if beat === 'back' || beat === 'now'}
    {#each caps as d (d.year)}
      {const quiet = $derived(beat === 'now' && d.year !== 1991)}
      <rect x={s.x(d.year) + 0.75} y={s.y(d.count)} width={Math.max(1, s.bar - 1.5)} height={Math.max(0, s.y(d.have) - s.y(d.count))} fill="url(#outside-hatch)" stroke={quiet ? NO_RATE : INK} stroke-width={quiet ? 1 : beat === 'now' ? 2 : 1.5} stroke-dasharray="3 2" data-bar-value={d.count - d.have} />
    {/each}
  {/if}
  {#if s.to > 2022}
    {#each outside as d (d.year)}
      {const loud = $derived(beat === 'now' && d.year === 2026)}
      {const height = $derived(beat === 'now' ? Math.max(2, s.bottom - s.y(d.cases)) : s.bottom - s.y(d.cases))}
      <rect class={{ rise: loud }} x={s.x(d.year) + (loud ? 1.5 : 0.75)} y={s.bottom - height} width={loud ? s.wide - 3 : Math.max(1, s.bar - 1.5)} {height} fill={beat === 'now' ? 'url(#outside-hatch)' : 'none'} stroke={loud ? CRIMSON : INK} stroke-width={loud ? 3 : 1.5} stroke-dasharray={loud ? '6 3' : '3 2'} data-bar-value={d.cases} />
    {/each}
  {/if}
  <Notes {c} {data} {s} />
{/if}

<style>
  /* This year's column goes up first, then the line runs back from it. */
  @media (prefers-reduced-motion: no-preference) {
    :global(.notes.settled) .rise {
      transform-box: fill-box;
      transform-origin: bottom;
      animation: rise 0.2s ease-out both;
    }
  }
  @keyframes rise {
    from { transform: scaleY(0); }
  }
</style>
