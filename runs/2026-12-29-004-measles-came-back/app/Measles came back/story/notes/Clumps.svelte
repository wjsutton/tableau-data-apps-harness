<!-- The clumps: New York's slice of 2019, and the 65 cases of the year measles was declared eliminated. -->
<script>
  import { whole } from '../data.js';
  import { INK } from '../colours.js';
  let { c, data, s } = $props();
  const total = $derived(data.totals.get(2019));
  const york = $derived(data.get('New York', 2019).cases);
  const in2000 = $derived(data.totals.get(2000));
  const x = $derived(s.x(2019));
  // On a phone the label sits above the columns beside it, not across them.
  const at = $derived(s.y(c.phone ? 900 : york / 2));
</script>

<text class="strong" x="0" y="14">Scale stretched again</text>

<line x1={x - 2} x2={x - 18} y1={at} y2={at} stroke={INK} />
<text class="value" x={x - 24} y={at} dy="0.1em" text-anchor="end">{whole(york)}</text>
<text class="halo strong" x={x - 24} y={at + 24} text-anchor="end">in New York</text>
<text class="halo strong" x={x + s.bar} y={s.y(total) - 10} text-anchor="end">{whole(total)} in 2019</text>

<line x1={s.x(2000) + s.bar / 2} x2={s.x(2000) + s.bar / 2} y1={s.y(in2000) - 3} y2={s.y(520)} stroke={INK} />
<text class="halo strong" x={s.x(2000) + (c.phone ? -14 : s.bar / 2)} y={s.y(520) - 24} text-anchor={c.phone ? 'start' : 'middle'}>2000: {whole(in2000)} cases</text>
<text class="halo" x={s.x(2000) + (c.phone ? -14 : s.bar / 2)} y={s.y(520) - 7} text-anchor={c.phone ? 'start' : 'middle'}>declared eliminated</text>
