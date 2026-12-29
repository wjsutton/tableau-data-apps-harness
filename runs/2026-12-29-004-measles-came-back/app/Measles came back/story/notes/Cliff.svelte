<!-- The cliff: the average before the vaccine set large, the two vaccine years, the floor today. -->
<script>
  import { average, whole } from '../data.js';
  import { INK } from '../colours.js';
  let { c, data, s } = $props();
  const before = $derived(average(data, 1953, 1962));
  const lately = $derived(average(data, 2013, 2022));
  const at = $derived(s.x(1971));
</script>

<line x1={s.x(1963)} x2={s.x(1963)} y1={s.top} y2={s.bottom} stroke={INK} stroke-width="1.5" />
<text class="halo" x={s.x(1963) + 5} y={s.top + 16}>first vaccine, 1963</text>
<line x1={s.x(1968)} x2={s.x(1968)} y1={s.top + 22} y2={s.bottom} stroke={INK} stroke-width="1.5" />
<text class="halo" x={s.x(1968) + 5} y={s.top + 34}>better vaccine, 1968</text>

<path d="M{s.x(1953)},{s.y(before) + 6}v-6H{s.x(1963) - 2}v6" fill="none" stroke={INK} stroke-width="2" />
<line x1={s.x(1963) - 2} x2={at - 6} y1={s.y(before)} y2={s.y(before)} stroke={INK} stroke-width="1" />
<text class="big" data-big x={at} y={s.y(before)} dy="0.3em">{whole(before)}</text>
<text class="halo strong" x={at} y={s.y(before) + (c.phone ? 30 : 40)}>cases a year, on average,</text>
<text class="halo strong" x={at} y={s.y(before) + (c.phone ? 47 : 60)}>1953 to 1962</text>

<path d="M{s.x(2013)},{s.bottom - 14}v-6H{s.x(2023) - 1}v6" fill="none" stroke={INK} stroke-width="1.5" />
<text class="strong" x={s.right} y={s.bottom - 44} text-anchor="end">{whole(lately)} a year</text>
<text x={s.right} y={s.bottom - 27} text-anchor="end">2013 to 2022</text>
