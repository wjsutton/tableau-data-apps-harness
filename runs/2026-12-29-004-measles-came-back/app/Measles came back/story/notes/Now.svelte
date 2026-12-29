<!-- Lately: this year's count set large over its column, and a level line from it back to 1991. -->
<script>
  import { NATIONAL, OUTSIDE, whole } from '../data.js';
  import { CRIMSON, INK } from '../colours.js';
  let { c, s } = $props();
  const latest = OUTSIDE.at(-1);
  const before = OUTSIDE.at(-2);
  const end = $derived(s.x(2023) - 1);
  const level = $derived(s.y(latest.cases));
  const right = $derived(s.x(latest.year) + s.wide);
  const from = $derived(s.x(1991) + s.bar);
  const cap = $derived(s.y(NATIONAL[1991]));
</script>

<text class="strong" x="0" y="14">Scale: back up to 30,000</text>

<!-- The line breaks where this year's count is written. -->
<path d="M{end},{s.top + 4}V{level - (c.phone ? 52 : 72)}M{end},{level}V{s.bottom}" stroke={INK} stroke-width="1.5" />
<text class="halo strong" x={end - 6} y={s.top + 16} text-anchor="end">data ends 2022</text>
<text class="halo" x={end - 6} y={s.top + 33} text-anchor="end">dashed: from outside the data</text>

<defs>
  <marker id="level-end" viewBox="-4 -4 8 8" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse"><circle r="3.5" fill={CRIMSON} /></marker>
</defs>
<path class="level" d="M{s.x(latest.year)},{level}H{from}" marker-end={c.phone ? null : 'url(#level-end)'} style:stroke-dasharray={s.x(latest.year) - from} style:--length={s.x(latest.year) - from} fill="none" stroke={CRIMSON} stroke-width="2" />

<text class="big" data-big x={right} y={level - (c.phone ? 25 : 30)} text-anchor="end">{whole(latest.cases)}</text>
<text class="halo strong" x={right} y={level - 8} text-anchor="end" style:fill={CRIMSON}>2026, to 17 December</text>
<!-- 2025's count sits left of the rule, which it would otherwise cross. -->
<line x1={end - 3} x2={s.x(before.year)} y1={s.y(before.cases)} y2={s.y(before.cases)} stroke={INK} />
<text class="halo" x={end - 6} y={s.y(before.cases)} dy="0.35em" text-anchor="end">{whole(before.cases)} in 2025</text>

<line x1={s.x(1991) + s.bar / 2} x2={from + 10} y1={cap - 3} y2={cap - 24} stroke={INK} />
<text class="halo strong" x={from + 8} y={cap - 29}>1991: {whole(NATIONAL[1991])}</text>

<style>
  @media (prefers-reduced-motion: no-preference) {
    :global(.notes.settled) .level {
      animation: draw 0.25s 0.15s ease-out both;
    }
  }
  @keyframes draw {
    from { stroke-dashoffset: var(--length); }
    to { stroke-dashoffset: 0; }
  }
</style>
