<!-- The answer: the old average as a line across everything, and this year ringed. -->
<script>
  import { OUTSIDE, average, whole } from '../data.js';
  import { INK } from '../colours.js';
  let { c, data, s } = $props();
  const latest = OUTSIDE.at(-1);
  const before = $derived(average(data, 1953, 1962));
  const cx = $derived(s.x(latest.year) + s.bar / 2);
  const cy = $derived(s.y(latest.cases / 2));
  // Midway between the lowest gridlines, so no rule runs through the words.
  const label = $derived((s.y(250000) + s.bottom) / 2);
</script>

<line x1={s.left} x2={s.right} y1={s.y(before)} y2={s.y(before)} stroke={INK} stroke-width="1.5" />
<text class="halo strong" x={s.right} y={s.y(before) - 26} text-anchor="end">{whole(before)} a year</text>
<text class="halo" x={s.right} y={s.y(before) - 8} text-anchor="end">average, 1953 to 1962</text>

<circle {cx} {cy} r={c.phone ? 7 : 8} fill="none" stroke={INK} stroke-width="2" />
<line x1={cx} x2={cx} y1={cy - (c.phone ? 8 : 9)} y2={label + 16} stroke={INK} />
<text class="value" x={s.right} y={label - 10} text-anchor="end">{whole(latest.cases)}</text>
<text class="halo" x={s.right} y={label + 10} text-anchor="end">in 2026, to 17 December</text>
