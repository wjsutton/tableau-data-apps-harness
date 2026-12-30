<!-- Beat 2: the same rows, westerns to the left of an upright line and everything else to the right. -->
<script module>
  import { grid } from '../grid.js';
  import { COLOUR } from '../data.js';

  export function placeWest(titles, c) {
    // On the phone the 30s row drops a line, so "Fistful" sits well under "Rawhide"; the gap closes up again by the 90s.
    const base = grid(c);
    const g = base.phone ? { ...base, rowY: (decade) => base.rowY(decade) + (decade ? 16 - 2 * decade : 0) } : base;
    const gutter = g.phone ? 8 : 18;
    // Room left of the westerns for their names.
    const spine = g.label + 5 * g.step + gutter + (g.phone ? 4 : 76);
    const spot = new Map();
    const seen = {};
    for (const d of titles) {
      const key = `${d.western}${d.decade}`;
      const k = (seen[key] = (seen[key] ?? -1) + 1);
      const x = d.western ? spine - gutter / 2 - (k + 1) * g.step + g.gap : spine + gutter / 2 + k * g.step;
      spot.set(d, { x, y: g.rowY(d.decade) });
    }
    return {
      g, spine,
      at: (d) => spot.get(d),
      look: (d) => ({ w: g.side, h: g.side, fill: d.western ? COLOUR.rust : COLOUR.grey }),
    };
  }
</script>

<script>
  import RowLabels from './RowLabels.svelte';
  let { c, titles, place, part } = $props();
  const g = $derived(place.g);
  const half = $derived(g.side / 2);
  const line = $derived(g.rowY(2) - (g.phone ? 4 : 9));

  // A short line runs from each name to its square. A Fistful of Dollars goes above, so the 30s row holds one name a side.
  const NAMED = [
    ['Rawhide', 'Rawhide'],
    ['A Fistful of Dollars', 'Fistful', true],
    ['The Good, the Bad and the Ugly', 'The Good, the Bad...'],
    ['The Outlaw Josey Wales', 'Josey Wales'],
    ['Unforgiven', 'Unforgiven'],
    ['Cry Macho', 'Cry Macho, 91'],
  ];
  const names = $derived(NAMED.map(([title, short, above]) => {
    const spot = place.at(titles.find((d) => d.title === title));
    const cx = spot.x + half;
    const end = Math.min(cx + (g.phone ? 20 : 24), place.spine - 5);
    // The long phone name ends near the upright line, clear of its square's neighbours.
    // Rawhide ends early on the phone, so it and Fistful don't read as one name.
    const x = g.phone && title === 'The Good, the Bad and the Ugly' ? place.spine - 6 : g.phone && title === 'Rawhide' ? cx + 8 : end;
    const from = above ? spot.y - 1 : spot.y + g.side + 1;
    const to = from + (above ? -5 : 5);
    return { title, text: g.phone || title === 'Cry Macho' ? short : title, cx, from, to, x, y: above ? to - 3 : to + (g.phone ? 11 : 13) };
  }));
  // Each total sits level with the middle of the rows it counts.
  const before = $derived({ x: c.w - 4, y: (g.rowY(0) + g.rowY(1)) / 2 + half + 5 });
  const after = $derived({ x: c.w - 4, y: (g.rowY(2) + g.rowY(7)) / 2 + half + 5 });
</script>

{#if part === 'behind'}
  <RowLabels {g} />
  <g aria-hidden="true">
    <line class="spine" x1={place.spine} x2={place.spine} y1={g.top - 8} y2={g.end - 8} />
    <line class="boundary" x1="0" x2={c.w} y1={line} y2={line} />
  </g>
{:else}
  <g class="notes" aria-hidden="true">
    <text x={place.spine - 8} y={g.top - (g.phone ? 8 : 16)} text-anchor="end" class="side west">Westerns</text>
    <text x={place.spine + 8} y={g.top - (g.phone ? 8 : 16)} class="side">Everything else</text>
    <text x={before.x} y={before.y - (g.phone ? 8 : 12)} text-anchor="end" class="tally">9 of 20</text>
    <text x={before.x} y={before.y + (g.phone ? 7 : 10)} text-anchor="end">before 40</text>
    <text x={after.x} y={after.y - (g.phone ? 8 : 12)} text-anchor="end" class="tally">7 of 57</text>
    <text x={after.x} y={after.y + (g.phone ? 7 : 10)} text-anchor="end">from 40</text>
    {#each names as n (n.title)}
      <line class="lead" x1={n.cx} x2={n.cx} y1={n.from} y2={n.to} />
      <text x={n.x} y={n.y} text-anchor="end" class="name">{n.text}</text>
    {/each}
  </g>
{/if}

<style>
  .spine { stroke: var(--ink); stroke-width: 1.5; }
  .lead { stroke: var(--ink); stroke-width: 1.5; }
  .boundary { stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .notes text { font: 400 14px var(--label); fill: var(--soft); }
  .notes .side { font-weight: 600; fill: var(--ink); }
  .notes .west { fill: #97381a; }
  .notes .name { fill: var(--ink); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; font-size: 15px; }
  .notes .tally { font: 700 24px var(--head); fill: var(--ink); }
  @media (max-width: 859px) {
    .notes text { font-size: 13px; }
    .notes .name { font-size: 13px; }
    .notes .tally { font-size: 18px; }
  }
</style>
