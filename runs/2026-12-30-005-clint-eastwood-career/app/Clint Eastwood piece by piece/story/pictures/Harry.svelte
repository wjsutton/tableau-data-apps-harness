<!-- Beat 3: the five Dirty Harry pieces stretch into critic-score bars, with a line of Harry's under two of them. -->
<script module>
  import { COLOUR } from '../data.js';

  export function placeHarry(titles, c) {
    const phone = c.phone;
    const films = titles.filter((d) => d.harry);
    const others = titles.filter((d) => !d.harry);
    const head = phone ? 17 : 30;
    const bar = phone ? 16 : 46;
    const space = phone ? 3 : 34;
    // Room under the two bars that carry a line: the first credit is longer.
    const room = { 'Dirty Harry': phone ? 74 : 112, 'Sudden Impact': phone ? 50 : 84 };
    const barY = new Map();
    let y = phone ? 0 : 8;
    for (const d of films) {
      barY.set(d, y + head);
      y += head + bar + space + (room[d.title] ?? 0);
    }
    const across = phone ? 36 : 36;
    const pitch = c.w / across;
    const piece = Math.min(pitch - 2, phone ? 8 : 12);
    const stripTop = Math.min(c.h - 2 * (piece + 2) - 2, y + 24);
    const width = c.w - (phone ? 44 : 90);
    const rest = new Map(others.map((d, i) => [d, { x: (i % across) * pitch, y: stripTop + Math.floor(i / across) * (piece + 2) }]));
    return {
      films, barY, bar, head, stripTop, width, others: others.length,
      at: (d) => (d.harry ? { x: 0, y: barY.get(d) } : rest.get(d)),
      look: (d) => (d.harry ? { w: (width * d.score) / 100, h: bar, fill: COLOUR.blue, bar: d.score } : { w: piece, h: piece, fill: COLOUR.grey }),
    };
  }
</script>

<script>
  let { c, place, part } = $props();
  const QUOTES = {
    'Dirty Harry': { id: 'V5', words: "You've got to ask yourself one question: 'Do I feel lucky?'", credit: 'As Harry Callahan in Dirty Harry, 1971. Written by Harry Julian Fink, R.M. Fink and Dean Riesner' },
    'Sudden Impact': { id: 'V6', words: 'Go ahead, make my day', credit: 'As Harry Callahan in Sudden Impact, 1983. Written by Joseph Stinson' },
  };
</script>

{#if part === 'front'}
  <g class="notes">
    <g aria-hidden="true">
      {#each place.films as d (d.title)}
        <text x="0" y={place.barY.get(d) - (c.phone ? 4 : 8)}><tspan class="name">{d.title}</tspan><tspan dx="8">{d.year}, age {d.age}</tspan></text>
        <text class="score" x={(place.width * d.score) / 100 + 8} y={place.barY.get(d) + place.bar * 0.5 + (c.phone ? 6 : 9)}>{d.score}%</text>
      {/each}
      <text x="0" y={place.stripTop - 7}>The other {place.others} titles</text>
    </g>
    {#each place.films as d (d.title)}
      {#if QUOTES[d.title]}
        <foreignObject x="0" y={place.barY.get(d) + place.bar + (c.phone ? 3 : 10)} width={c.w} height={c.phone ? 76 : 108}>
          <figure class="kit-quote line" data-quote={QUOTES[d.title].id}>
            <blockquote class={{ goes: d.title === 'Dirty Harry' }}>{QUOTES[d.title].words}</blockquote>
            <figcaption>{QUOTES[d.title].credit}</figcaption>
          </figure>
        </foreignObject>
      {/if}
    {/each}
  </g>
{/if}

<style>
  /* The line goes on after "lucky?": an ellipsis before the closing mark, with the words left as sourced. */
  blockquote.goes::after { content: '\2009\2026\201D'; }
  .notes text { font: 400 15px var(--label); fill: var(--soft); }
  .notes .name { font: 700 19px var(--head); fill: var(--ink); }
  .notes .score { font: 700 26px var(--head); fill: #1f5a86; }
  .line { margin: 0; padding-left: 12px; }
  .line blockquote { font-size: 24px; line-height: 1.2; }
  .line figcaption { margin-top: 4px; font-size: 14px; line-height: 1.3; }
  @media (max-width: 859px) {
    .notes text { font-size: 13px; }
    .notes .name { font-size: 15px; }
    .notes .score { font-size: 18px; }
    .line { padding-left: 8px; border-left-width: 3px; }
    .line blockquote { font-size: 16px; }
    .line figcaption { margin-top: 2px; font-size: 12px; }
  }
</style>
