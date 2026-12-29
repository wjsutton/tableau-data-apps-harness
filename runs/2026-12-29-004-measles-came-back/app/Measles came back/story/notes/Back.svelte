<!-- The return: the stretched scale said in words, the 1990 national count first, then what this data holds. -->
<script>
  import { NATIONAL, whole } from '../data.js';
  import { INK } from '../colours.js';
  let { c, data, s } = $props();
  const in1990 = $derived(data.totals.get(1990));
</script>

<text class="strong" x="0" y="14">Scale stretched over 30 times</text>

<line x1={s.x(1990) + s.bar} x2={s.x(1992) + 4} y1={s.y(in1990)} y2={s.y(in1990)} stroke={INK} />
<text class="halo soft" x={s.x(1992) + 8} y={s.y(in1990)} dy="0.35em">{whole(in1990)} in this data</text>

<text class="halo strong" x={s.x(1990) + s.bar + 6} y={s.y(NATIONAL[1990]) + 6}>{whole(NATIONAL[1990])} nationally</text>
<text class="halo soft" x={s.x(1990) + s.bar + 6} y={s.y(NATIONAL[1990]) + 23}>1990</text>
{#if !c.phone}
  <text class="halo" x={s.x(1989) - 6} y={s.y(NATIONAL[1989]) + 6} text-anchor="end">{whole(NATIONAL[1989])} nationally, 1989</text>
  <text class="halo" x={s.x(1991) + s.bar + 6} y={s.y(NATIONAL[1991]) + 4}>{whole(NATIONAL[1991])} nationally, 1991</text>
{/if}
