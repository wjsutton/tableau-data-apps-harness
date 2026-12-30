<!-- Beat 5: the pieces slide sideways to their critic score, with the middle score before and from 62. -->
<script module>
  import { grid } from '../grid.js';
  import { COLOUR } from '../data.js';

  export function placeCritics(titles, c) {
    const g = grid(c);
    const side = g.phone ? 9 : 20;
    const gutterX = g.label + 2;
    const gutterAcross = 5;
    const x0 = gutterX + gutterAcross * (side + 1) + (g.phone ? 14 : 30);
    const x1 = c.w - (g.phone ? 8 : 18);
    const x = (score) => x0 + ((x1 - x0) * score) / 100;
    const slot = side + 1;
    const lines = Math.max(2, Math.floor((g.rowHeight - (g.phone ? 4 : 14)) / slot));
    const spot = new Map();
    const missing = {};
    const taken = {};
    const scored = titles.filter((d) => d.score !== null).sort((a, b) => a.score - b.score || a.i - b.i);
    for (const d of scored) {
      const left = x(d.score) - side / 2;
      // His 60s split: ages 60 and 61 on the first line, 62 to 69 below the gap.
      const split = d.decade === 4;
      // Unforgiven takes the lowest line, where its name has room beside it and cannot be read as the grey square's.
      const from = d.title === 'Unforgiven' ? lines - 1 : split && d.age >= 62 ? 1 : 0;
      const to = split && d.age < 62 ? 1 : lines;
      const row = `${d.decade}${split && d.age >= 62}`;
      taken[row] ??= [];
      let best = from;
      let bestGap = -Infinity;
      for (let line = from; line < to; line++) {
        const last = taken[row][line] ?? -Infinity;
        if (left - last >= slot) { best = line; break; }
        if (left - last > bestGap) { best = line; bestGap = left - last; }
      }
      const placedX = Math.max(left, (taken[row][best] ?? -Infinity) + slot);
      taken[row][best] = placedX;
      spot.set(d, { x: placedX, y: g.rowY(d.decade) + best * slot + (from ? (g.phone ? 3 : 10) : 0) });
    }
    for (const d of titles.filter((t) => t.score === null)) {
      const k = (missing[d.decade] = (missing[d.decade] ?? -1) + 1);
      spot.set(d, { x: gutterX + (k % gutterAcross) * slot, y: g.rowY(d.decade) + Math.floor(k / gutterAcross) * slot });
    }
    return {
      g, x, gutterX, side, slot,
      at: (d) => spot.get(d),
      look: (d) => ({ w: side, h: side, fill: d.nominations ? COLOUR.gold : COLOUR.grey }),
    };
  }
</script>

<script>
  import Names from '../lib/Names.svelte';
  import RowLabels from './RowLabels.svelte';
  let { c, titles, place, part } = $props();
  const g = $derived(place.g);
  const split = $derived(g.rowY(4) + place.slot + (g.phone ? 1 : 5));
  const half = $derived(place.side / 2);
  const centre = (d) => ({ x: place.at(d).x + half, y: place.at(d).y + half, r: half });
  const named = (name) => titles.find((t) => t.title === name);
  // On the phone The Rookie is named level with its square, by hand: the placer set it between two rows.
  const names = $derived((g.phone ? [] : ['The Rookie', 'Unforgiven']).map((name) => {
    const d = named(name);
    return { ...centre(d), text: `${name} ${d.score}%`, short: name, strong: true };
  }));
  const avoid = $derived([
    ...titles.map(centre),
    { x: place.x(79) - 2, y: g.top, w: 4, h: split - g.top },
    { x: place.x(76) - 2, y: split, w: 4, h: g.end - split },
    { x: 0, y: split - 1, w: c.w, h: 2 },
    { x: c.w - 52, y: split - 18, w: 52, h: 16 },
  ]);
  // The 90s row holds only two pieces, on its top line, so the scale sits at its foot and every row stays where it was.
  const scoreY = $derived(g.end - (g.phone ? 4 : 8));
</script>

{#if part === 'behind'}
  <RowLabels {g} />
  <g aria-hidden="true">
    {#each [0, 25, 50, 75, 100] as tick (tick)}
      <line class="rule" x1={place.x(tick)} x2={place.x(tick)} y1={g.top - 6} y2={g.end - 8} />
    {/each}
    <line class="boundary" x1={place.x(0)} x2={c.w} y1={split} y2={split} />
  </g>
{:else}
  <g class="notes" aria-hidden="true">
    <line class="middle" x1={place.x(79)} x2={place.x(79)} y1={g.top - 6} y2={split - 1} />
    <!-- On the phone the line breaks where "Unforgiven 96%" crosses it. -->
    <path class="middle" d="M{place.x(76)} {split + 1}{g.phone ? `V${centre(named('Unforgiven')).y - 9}m0 18` : ''}V{scoreY - 18}" />
    <text x={place.x(79) - 6} y={g.top - (g.phone ? 9 : 14)} text-anchor="end" class="strong">{g.phone ? 'Middle 79% before 62' : 'Middle score 79% before 62'}</text>
    <text x={place.x(76) - 8} y={g.rowY(7) + g.rowHeight * 0.55} text-anchor="end" class="strong">{g.phone ? 'Middle 76% from 62' : 'Middle score 76% from 62'}</text>
    <text x={place.x(0) - 4} y={g.top - (g.phone ? 9 : 14)} class="strong">{g.phone ? 'Score' : 'Critic score'}</text>
    {#each [0, 25, 50, 75, 100] as tick (tick)}
      <text x={place.x(tick)} y={scoreY} text-anchor={tick === 100 ? 'end' : 'middle'}>{tick}%</text>
    {/each}
    <text x={place.gutterX} y={scoreY}>No score</text>
    <text x={c.w - 4} y={split - 4} text-anchor="end" class="strong">Age 62</text>
    {#if g.phone}
      <text x={place.at(named('The Rookie')).x - 6} y={centre(named('The Rookie')).y + 1} text-anchor="end" class="strong">The Rookie {named('The Rookie').score}%</text>
      <text x={place.at(named('Unforgiven')).x - 5} y={centre(named('Unforgiven')).y + 5} text-anchor="end" class="strong">Unforgiven {named('Unforgiven').score}%</text>
    {/if}
  </g>
  <Names {c} items={names} {avoid} size={g.phone ? 13 : 15} />
{/if}

<style>
  .rule { stroke: var(--rule); stroke-width: 1; }
  .boundary { stroke: var(--ink); stroke-width: 1; stroke-dasharray: 5 4; }
  .middle { fill: none; stroke: var(--ink); stroke-width: 2.5; }
  .notes text { font: 400 14px var(--label); fill: var(--soft); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
  .notes .strong { font-weight: 600; fill: var(--ink); }
  @media (max-width: 859px) { .notes text { font-size: 13px; } }
</style>
