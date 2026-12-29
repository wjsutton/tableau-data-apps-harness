<!-- The marks that travel through the story: which picture each beat shows, and which marks stand out in it. -->
<script>
  import { bestOf } from './data.js';
  import Things from './lib/Things.svelte';
  import Mark from './Mark.svelte';
  import Values, { placeValues } from './pictures/Values.svelte';
  import Timeline, { placeTimeline } from './pictures/Timeline.svelte';
  let { c, rows } = $props();

  // One line a beat: its picture, and where that picture puts each mark.
  // A beat with a different chart on a phone adds it: phone: { Picture: ValuesPhone, place: placeValuesPhone }
  const BEATS = {
    all: { Picture: Timeline, place: placeTimeline },
    best: { Picture: Values, place: placeValues },
  };
  const beat = $derived((c.phone && BEATS[c.step].phone) || BEATS[c.step]);
  const place = $derived(beat.place(rows, c));

  const best = $derived(bestOf(rows));
  const standsOut = (item) => c.step === 'all' || item === best;
</script>

<svg class="kit-svg" width={c.w} height={c.h}>
  <beat.Picture {c} {rows} {place} part="behind" />
  <Things {c} items={rows} key={(item) => item.name} at={place.at} text={(item) => [item.name, String(item.year)]} order={(item) => item.year}>
    {#snippet mark(item)}<Mark standsOut={standsOut(item)} />{/snippet}
  </Things>
  <beat.Picture {c} {rows} {place} part="front" />
</svg>
