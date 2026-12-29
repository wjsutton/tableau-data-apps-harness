<!-- Your state: its row stood up as rates, with the years since 1981 magnified underneath. -->
<script>
  import { oneIn, stateRate } from '../data.js';
  import { BLUE, HATCH, INK, RULE } from '../colours.js';
  import { yoursScales } from '../layout.js';
  let { c, data, pick } = $props();
  const s = $derived(yoursScales(c, data, pick));
  const late = $derived(data.years.filter((year) => year >= 1981));
  const in1990 = $derived(data.get(pick, 1990)?.rate);
  // The highest year since 1981, where it isn't 1990.
  const worst = $derived(late.map((year) => ({ year, rate: data.get(pick, year)?.rate })).filter((d) => d.rate > (in1990 ?? 0)).sort((a, b) => b.rate - a.rate)[0]);
  // One label, in the heading's own unit: two would print over each other.
  const tailLabel = $derived.by(() => {
    const then = in1990 == null ? '' : in1990 === 0 ? 'None reported in 1990' : `${oneIn(in1990)} in 1990`;
    if (!worst) return then;
    const top = `Highest: ${oneIn(worst.rate)} in ${worst.year}`;
    return then ? `${top}. ${in1990 === 0 ? then : `In 1990: ${oneIn(in1990)}`}` : top;
  });
  // The two averages the heading quotes, drawn where they can be found.
  const before = $derived(stateRate(data, pick, 1953, 1962));
  const lately = $derived(stateRate(data, pick, 2013, 2022));
  const beforeY = $derived(before ? Math.max(s.top + 30, Math.min(s.bottom - 76, s.y(before.mean))) : 0);
  const fmt = (v) => v.toLocaleString('en-GB');
  // How far the strip's scale is stretched against the chart above, said as on the earlier beats.
  const stripName = $derived.by(() => {
    // Height per case here against the chart above: the strip is shorter, so the axis tops alone overstate it.
    const times = (s.tailY(0) - s.tailY(1)) / (s.y(0) - s.y(1));
    if (times < 2) return 'Since 1981, per 100,000';
    const about = Number.isInteger(times) ? '' : 'about ';
    return `Since 1981, per 100,000, stretched ${about}${fmt(Math.round(times))} times`;
  });
  const x1990 = $derived(s.tailX(1990) + s.tailWidth / 2);
</script>

<!-- Years with no figure are hatched, as on the wall: a blank would read as none. -->
<defs><pattern id="no-figure" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0,5L5,0" stroke={HATCH} stroke-width="1" /></pattern></defs>
{#each data.years.filter((year) => data.get(pick, year)?.rate == null) as year (year)}
  <rect x={s.x(year)} y={s.top} width={s.width} height={s.bottom - s.top} fill="url(#no-figure)" />
  {#if year >= 1981}<rect x={s.tailX(year)} y={s.tailTop + 22} width={s.tailWidth} height={s.tailBottom - s.tailTop - 22} fill="url(#no-figure)" />{/if}
{/each}

{#if c.phone}
  <text x="0" y={s.top - 30}>Cases per 100,000 people (100 is 1 in 1,000)</text>
  <text x="0" y={s.top - 14}>State figures stop at 2022</text>
{:else}
  <text x="0" y={s.top - 14}>Cases per 100,000 people (100 is 1 in 1,000). State figures stop at 2022</text>
{/if}
{#each s.y.ticks(3) as v (v)}
  <line x1={s.left} x2={s.right} y1={s.y(v)} y2={s.y(v)} stroke={v === 0 ? INK : RULE} />
  <text x={s.left - 7} y={s.y(v)} dy="0.35em" text-anchor="end">{fmt(v)}</text>
{/each}
<line x1={s.x(1963)} x2={s.x(1963)} y1={s.top} y2={s.bottom} stroke={INK} stroke-width="1.5" />
<text class="halo" x={s.x(1963) + 5} y={s.top + 8}>first vaccine, 1963</text>
{#each [1928, 1950, 1970, 1990, 2022] as year (year)}
  <text x={s.x(year) + s.bar / 2} y={s.bottom + 18} text-anchor={year === 2022 ? 'end' : 'middle'}>{year}</text>
{/each}

{#if c.phone}
  <text class="strong" x="0" y={s.tailTop - 30}>{stripName}</text>
  <text x="0" y={s.tailTop - 14}>Bracket: 1989–91 undercounted</text>
{:else}
  <text x="0" y={s.tailTop - 14}><tspan class="strong">{stripName}.</tspan> Bracket: 1989 to 1991, undercounted</text>
{/if}
{#each s.tailY.ticks(2) as v (v)}
  <line x1={s.left} x2={s.right} y1={s.tailY(v)} y2={s.tailY(v)} stroke={v === 0 ? INK : RULE} />
  <text x={s.left - 7} y={s.tailY(v)} dy="0.35em" text-anchor="end">{fmt(v)}</text>
{/each}
{#each late as year (year)}
  {const rate = $derived(data.get(pick, year)?.rate)}
  {#if rate != null}
    <rect x={s.tailX(year)} y={s.tailY(rate)} width={Math.max(1.5, s.tailWidth - 2)} height={s.tailBottom - s.tailY(rate)} fill={BLUE} data-bar-value={rate} />
  {/if}
{/each}
{#each [1981, 1990, 2000, 2010, 2022] as year (year)}
  <text x={s.tailX(year) + s.tailWidth / 2} y={s.tailBottom + 18} text-anchor={year === 2022 ? 'end' : 'middle'}>{year}</text>
{/each}
<!-- The years this data undercounts. -->
<path d="M{s.tailX(1989)},{s.tailBottom + 2}v3H{s.tailX(1992) - 2}v-3" fill="none" stroke={INK} stroke-width="1.5" />
{#if before}
  <path d="M{s.x(1953)},{s.y(before.mean) + 5}v-5H{s.x(1963) - 1}v5" fill="none" stroke={INK} stroke-width="2" />
  <path d="M{s.x(1963) - 1},{s.y(before.mean)}L{s.x(1971) - 4},{beforeY}" fill="none" stroke={INK} />
  <text class="halo strong" x={s.x(1971)} y={beforeY} dy="0.35em">{oneIn(before.mean)} a year</text>
  <text class="halo" x={s.x(1971)} y={beforeY + 17} dy="0.35em">1953 to 1962</text>
{/if}
{#if lately}
  <path d="M{s.x(2013)},{s.bottom - 5}v-5H{s.right}v5" fill="none" stroke={INK} stroke-width="1.5" />
  <text class="halo strong" x={s.right} y={s.bottom - 33} text-anchor="end">{lately.mean === 0 ? 'none reported' : `${oneIn(lately.mean)} a year`}</text>
  <text class="halo" x={s.right} y={s.bottom - 17} text-anchor="end">2013 to 2022</text>
{/if}
{#if in1990 != null && !worst}
  {#if in1990 > 0}<line x1={x1990} x2={x1990} y1={s.tailTop + 9} y2={s.tailY(in1990) - 2} stroke={BLUE} />{/if}
  <text class="halo strong" x={x1990 - 4} y={s.tailTop + 6} style:fill={BLUE}>{tailLabel}</text>
{:else if tailLabel}
  <text class="halo strong" x="0" y={s.tailTop + 6} style:fill={BLUE}>{tailLabel}</text>
{/if}
