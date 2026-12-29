<!-- The wall: states and years named, the averaged years bracketed, the first vaccine marked. -->
<script>
  import { BLUE, INK } from '../colours.js';
  import { wallScales } from '../layout.js';
  let { c, data, pick } = $props();
  const s = $derived(wallScales(c, data));
  const DECADES = [1930, 1940, 1990, 2000, 2010, 2022];
  const SPANS = [[1953, 1962], [1968, 1977]];
  // Named across the top on a phone, where 50 names don't fit; the reader's own state takes over from any neighbour.
  const across = $derived.by(() => {
    const at = data.states.indexOf(pick);
    const rest = ['California', 'New York', 'Texas', 'Wyoming'].filter((name) => name !== pick && Math.abs(data.states.indexOf(name) - at) > 6);
    return [pick, ...rest];
  });
  const SHORT = { California: 'CA', 'New York': 'NY', Texas: 'TX', Wyoming: 'WY' };
</script>

{#if !s.turned}
  <text x="0" y="14">Colour: reported cases per 100,000 people</text>
  {#each data.states as name, i (name)}
    <text x={s.left - 8} y={s.y(i) + s.down / 2} dy="0.35em" text-anchor="end" font-size="12" style:fill={name === pick ? BLUE : null} font-weight={name === pick ? 700 : 400}>{name}</text>
  {/each}
  {#each DECADES as year (year)}
    <text x={s.x(year) + s.across / 2} y={s.bottom + 17} text-anchor={year === 2022 ? 'end' : 'middle'}>{year}</text>
  {/each}
  {#each SPANS as [from, to] (from)}
    <path d="M{s.x(from)},{s.top - 4}v-5H{s.x(to + 1) - 1}v5" fill="none" stroke={INK} stroke-width="1.5" />
    <text x={(s.x(from) + s.x(to + 1)) / 2} y={s.top - 16} text-anchor="middle" font-size="13">{from} to {to}</text>
  {/each}
  <line x1={s.x(1963) - 0.5} x2={s.x(1963) - 0.5} y1={s.top - 2} y2={s.bottom + 4} stroke={INK} stroke-width="1.5" />
  <text x={s.x(1963) + 2} y={s.bottom + 17} class="strong">first vaccine, 1963</text>
  <rect x={s.left - 1} y={s.y(data.states.indexOf(pick)) - 1.5} width={s.right - s.left + 1} height={s.down + 2} fill="none" stroke={BLUE} stroke-width="2" />
{:else}
  <text x="0" y="14">Colour: reported cases per 100,000 people</text>
  {#each across as name (name)}
    {const at = $derived(s.x(data.states.indexOf(name)) + s.across / 2)}
    <text x={Math.min(c.w - 10, Math.max(s.left + 8, at))} y={s.top - 6} text-anchor="middle" font-size="13" style:fill={name === pick ? BLUE : null} font-weight={name === pick ? 700 : 400}>{SHORT[name] ?? name}</text>
  {/each}
  {#each [1928, 1945, 1990, 2005, 2022] as year (year)}
    <text x={s.left - 6} y={s.y(year) + s.down / 2} dy="0.35em" text-anchor="end" font-size="12">{year}</text>
  {/each}
  {#each SPANS as [from, to] (from)}
    <line x1={s.left - 4} x2={s.left - 4} y1={s.y(from)} y2={s.y(to + 1) - 1} stroke={INK} stroke-width="3" />
    <!-- The two labels lean apart, away from the vaccine's between them. -->
    {const middle = $derived((s.y(from) + s.y(to + 1)) / 2 + (from < 1963 ? -7 : 5))}
    <text x={s.left - 8} y={middle - 3} text-anchor="end" font-size="12" font-weight="700">{from}–</text>
    <text x={s.left - 8} y={middle + 11} text-anchor="end" font-size="12" font-weight="700">{to}</text>
  {/each}
  <line x1={s.left - 8} x2={s.right} y1={s.y(1963)} y2={s.y(1963)} stroke={INK} stroke-width="1.5" />
  <text class="strong" x={s.left - 10} y={s.y(1963) + 4} text-anchor="end" font-size="12">vaccine</text>
  <text class="strong" x={s.left - 10} y={s.y(1963) + 17} text-anchor="end" font-size="12">1963</text>
  <rect x={s.x(data.states.indexOf(pick)) - 1} y={s.top - 1} width={s.across + 1.5} height={s.bottom - s.top + 1} fill="none" stroke={BLUE} stroke-width="1.5" />
{/if}
