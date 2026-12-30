<!-- Beat 1: every title at the age he turned that year, the nominated ones in gold, and the line at 62. -->
<script module>
  import { grid } from '../grid.js';
  import { COLOUR } from '../data.js';

  const grown = (g, d) => (g.phone && d.nominations ? 4 : 0);

  export function placeCalendar(titles, c) {
    const g = grid(c);
    // Up to four titles share a year, two by two.
    const spot = new Map();
    const seen = {};
    for (const d of titles) {
      const k = (seen[d.age] = (seen[d.age] ?? -1) + 1);
      spot.set(d, { x: g.label + d.digit * g.cell + (k % 2) * g.step, y: g.rowY(d.decade) + Math.floor(k / 2) * g.step });
    }
    return {
      g,
      // On the phone a gold square is a little larger, to hold its number and dots.
      at: (d) => { const p = spot.get(d); const out = grown(g, d) / 2; return { x: p.x - out, y: p.y - out }; },
      look: (d) => ({ w: g.side + grown(g, d), h: g.side + grown(g, d), fill: d.nominations ? COLOUR.gold : COLOUR.grey, count: d.nominations, wins: d.wins }),
    };
  }
</script>

<script>
  import Names from '../lib/Names.svelte';
  import RowLabels from './RowLabels.svelte';
  let { c, titles, place, part } = $props();
  const g = $derived(place.g);
  const half = $derived(g.side / 2);
  const centre = (d) => ({ x: place.at(d).x + half, y: place.at(d).y + half, r: half });
  const titled = (name) => titles.find((d) => d.title === name);

  // The empty years and the empty corners carry their own words.
  const before = $derived({ x: g.label + 2.5 * g.cell, y: g.rowY(0) + half });
  const bigSize = $derived(g.phone ? 58 : Math.min(132, g.rowHeight * 1.5));
  const bigX = $derived(g.label + 5 * g.cell + (g.phone ? 4 : 30));
  const bigY = $derived(g.rowY(7) + bigSize * 0.72);
  const step = $derived({ x: g.label + 2 * g.cell - (g.phone ? 2 : 4), top: g.rowY(4) - (g.phone ? 4 : 9), bottom: g.rowY(5) - (g.phone ? 4 : 9) });
  // On the phone "Unforgiven" sits across the step, so the line breaks for it.
  const down = $derived(g.phone ? `V${g.rowY(4) + g.side + 1}m0 17V${step.bottom}` : `V${step.bottom}`);

  const names = $derived.by(() => {
    if (g.phone) return []; // placed by hand below: the label placer drops two of the five
    // Unforgiven and Rawhide are placed by hand: Unforgiven under the step, Rawhide with a line to its square.
    const films = ['Million Dollar Baby', 'American Sniper', 'Letters from Iwo Jima', 'Mystic River', 'Juror #2', 'Dirty Harry'];
    const items = films.map((name) => ({ ...centre(titled(name)), text: name === 'Dirty Harry' ? 'Dirty Harry, 41' : name === 'Juror #2' ? 'Juror #2, 94' : name, strong: titled(name).nominations > 0 }));
    items.push({ ...centre(titled('Francis in the Navy')), text: 'First films out, 25' });
    return items;
  });
  // The line from Rawhide's square down to its name.
  const raw = $derived.by(() => {
    const at = centre(titled('Rawhide'));
    const from = at.y + half + 1;
    return { x: at.x, from, to: from + (g.phone ? 6 : 12) };
  });
  // On the phone each gold film is named right under its own square.
  const gold = $derived.by(() => {
    const under = (name, lines, anchor, dx) => ({ name, lines, anchor, x: centre(titled(name)).x + dx, y: centre(titled(name)).y + half + (g.phone ? 15 : 13) });
    const rawhide = { ...under('Rawhide', [g.phone ? 'Rawhide, 29–35' : 'Rawhide, 29 to 35'], 'end', half), y: raw.to + 12, plain: true };
    if (!g.phone) return [under('Unforgiven', ['Unforgiven'], 'middle', 0), rawhide];
    return [
      under('Unforgiven', ['Unforgiven'], 'middle', 1),
      under('Mystic River', ['Mystic', 'River'], 'end', half),
      under('Million Dollar Baby', ['Million', 'Dollar Baby'], 'start', -half),
      under('Letters from Iwo Jima', ['Letters from', 'Iwo Jima'], 'start', -half),
      under('American Sniper', ['American Sniper'], 'middle', 0),
      rawhide,
    ];
  });
  const torino = $derived(centre(titled('Gran Torino')));
  const avoid = $derived([
    { x: torino.x - 36, y: torino.y - half - 25, w: 80, h: 24 },
    ...titles.map(centre),
    { x: 0, y: 0, w: c.w, h: g.top - 4 },
    { x: before.x - (g.phone ? 85 : 110), y: before.y - 10, w: g.phone ? 170 : 220, h: 20 },
    { x: bigX - 2, y: g.rowY(7) - 2, w: c.w - bigX, h: bigSize },
    { x: step.x - 3, y: step.top, w: 6, h: step.bottom - step.top },
    { x: c.w - 60, y: step.top - 22, w: 60, h: 17 },
    ...(g.phone ? [] : [
      { x: centre(titled('Unforgiven')).x - 36, y: centre(titled('Unforgiven')).y + half, w: 72, h: 18 },
      { x: raw.x - 110, y: raw.from, w: 112, h: raw.to - raw.from + 16 },
    ]),
  ]);
</script>

{#if part === 'behind'}
  <RowLabels {g} />
  <!-- Across a row: the last figure of his age, over each pair of squares. -->
  <g class="notes" aria-hidden="true">
    <text x={g.label + 5 * g.cell} y={g.top - (g.phone ? 23 : 29)} text-anchor="middle">Age ends in</text>
    {#each { length: 10 } as _, digit (digit)}
      <text x={g.label + digit * g.cell + g.step - g.gap / 2} y={g.top - (g.phone ? 8 : 12)} text-anchor="middle">{digit}</text>
    {/each}
  </g>
  <path class="boundary" d="M{c.w} {step.top}H{step.x}{down}H{g.label}" />
{:else}
  <g class="notes" aria-hidden="true">
    <text x={before.x} y={before.y + 5} text-anchor="middle">{g.phone ? 'None in 50 titles before 62' : 'No nomination in the 50 titles before 62'}</text>
    <text x={c.w - 4} y={step.top - 8} text-anchor="end" class="mark-62">Age 62</text>
    <text data-big x={bigX} y={bigY} class="big" style:font-size="{bigSize}px">11</text>
    <text x={bigX + bigSize * 1.12} y={bigY - bigSize * 0.36} class="beside">Oscar</text>
    <text x={bigX + bigSize * 1.12} y={bigY - bigSize * 0.36 + (g.phone ? 14 : 22)} class="beside">nominations</text>
    <text x={bigX + bigSize * 1.12} y={bigY - bigSize * 0.36 + (g.phone ? 28 : 44)} class="beside">from 62, {titles.reduce((n, d) => n + d.wins, 0)} wins</text>
  </g>
  <g class="notes" aria-hidden="true">
    <line class="lead" x1={torino.x} x2={torino.x} y1={torino.y - half - 9} y2={torino.y - half - 1} />
    <text x={torino.x + half} y={torino.y - half - 12} text-anchor="middle">Gran Torino</text>
  </g>
  <line class="lead" x1={raw.x} x2={raw.x} y1={raw.from} y2={raw.to} aria-hidden="true" />
  <g class="notes gold" aria-hidden="true">
    {#each gold as film (film.name)}
      <!-- One text for both lines: the pale outline of the second then never paints over the first. -->
      <text y={film.y} text-anchor={film.anchor} class:plain={film.plain}>
        {#each film.lines as line, i (line)}
          <tspan x={film.x} dy={i ? 13 : 0}>{line}</tspan>
        {/each}
      </text>
    {/each}
  </g>
  <Names {c} items={names} {avoid} size={g.phone ? 13 : 15} />
{/if}

<style>
  .lead { stroke: var(--soft); stroke-width: 1; }
  .boundary { fill: none; stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 5 4; }
  .notes text { font: 400 14px var(--label); fill: var(--soft); }
  .notes .big { font-family: var(--head); font-weight: 700; fill: #956409; }
  .notes .beside { font-size: 16px; fill: var(--ink); }
  .notes .mark-62 { font-weight: 600; fill: var(--ink); }
  .gold text { font-weight: 600; paint-order: stroke; stroke: var(--bg); stroke-width: 3px; }
  @media (max-width: 859px) {
    .notes text { font-size: 13px; }
    .notes .beside { font-size: 13px; }
  }
</style>
