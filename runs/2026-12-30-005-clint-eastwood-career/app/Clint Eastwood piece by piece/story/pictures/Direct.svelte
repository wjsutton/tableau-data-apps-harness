<!-- Beat 4: the same rows in three columns, by whether he acted, directed or both. -->
<script module>
  import { grid } from '../grid.js';
  import { COLOUR } from '../data.js';

  export const ROLES = [
    { role: 'Acted only', head: 'Acted, another directed', short: 'Acted only', across: 6 },
    { role: 'Acted and directed', head: 'Acted and directed', short: 'Both', across: 4 },
    { role: 'Directed only', head: 'Directed only', short: 'Directed only', across: 4 },
  ];

  export function placeDirect(titles, c) {
    const g = grid(c);
    const slots = ROLES.reduce((n, r) => n + r.across, 0);
    const between = Math.min(g.phone ? 60 : 120, (c.w - g.label - slots * g.step) / 2);
    let x = g.label;
    const column = new Map();
    for (const r of ROLES) {
      column.set(r.role, { x, across: r.across });
      x += r.across * g.step + between;
    }
    const spot = new Map();
    const seen = {};
    for (const d of titles) {
      const col = column.get(d.role);
      const key = `${d.role}${d.decade}`;
      const k = (seen[key] = (seen[key] ?? -1) + 1);
      spot.set(d, { x: col.x + (k % col.across) * g.step, y: g.rowY(d.decade) + Math.floor(k / col.across) * g.step });
    }
    return {
      g, column,
      at: (d) => spot.get(d),
      look: (d) => ({ w: g.side, h: g.side, fill: d.role === 'Acted only' ? COLOUR.grey : d.role === 'Directed only' ? COLOUR.page : COLOUR.teal, outline: d.role === 'Directed only' ? COLOUR.teal : null }),
    };
  }
</script>

<script>
  import RowLabels from './RowLabels.svelte';
  let { c, titles, place, part } = $props();
  const g = $derived(place.g);
  const line = $derived(g.rowY(4) - (g.phone ? 4 : 9));
  const titled = (name) => titles.find((d) => d.title === name);
  const beside = (name) => ({ x: place.at(titled(name)).x + g.side + (g.phone ? 5 : 10), y: place.at(titled(name)).y + g.side / 2 + 5 });
  const misty = $derived(place.at(titled('Play Misty for Me')));
  const mistyTop = $derived(g.rowY(1) + (g.phone ? 8 : 20));
</script>

{#if part === 'behind'}
  <RowLabels {g} />
  <line class="boundary" x1="0" x2={c.w} y1={line} y2={line} />
{:else}
  <g class="notes" aria-hidden="true">
    {#each ROLES as r (r.role)}
      <text class={['head', { teal: r.role !== 'Acted only' }]} x={Math.min(place.column.get(r.role).x, c.w - (g.phone ? 90 : 120))} y={g.top - (g.phone ? 8 : 16)}>{g.phone ? r.short : r.head}</text>
    {/each}
    <line class="lead" x1={misty.x + g.side / 2} x2={misty.x + g.side / 2} y1={mistyTop + 4} y2={misty.y - 1} />
    <text x={misty.x} y={mistyTop}>Play Misty for Me, 41</text>
    <text x={beside('In the Line of Fire').x} y={beside('In the Line of Fire').y}>In the Line of Fire</text>
    <text x={beside('Trouble with the Curve').x} y={beside('Trouble with the Curve').y}>Trouble with the Curve</text>
    <text x={place.column.get('Directed only').x - 8} y={line - 5} text-anchor="end" class="mark-60">Age 60</text>
  </g>
{/if}

<style>
  .boundary { stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .lead { stroke: var(--soft); stroke-width: 1; }
  .notes text { font: 400 15px var(--label); fill: var(--ink); paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
  .notes .head { font: 700 18px var(--head); }
  .notes .teal { fill: #2c6b61; }
  .notes .mark-60 { fill: var(--soft); font-size: 14px; }
  @media (max-width: 859px) {
    .notes text { font-size: 13px; }
    .notes .head { font-size: 14px; }
  }
</style>
