<!-- The one chart: the squares underneath, the beat's notes over them, and the reading of a mark. -->
<script>
  import Columns from './pictures/Columns.svelte';
  import Wall from './pictures/Wall.svelte';
  import Yours from './pictures/Yours.svelte';
  import Picker from './Picker.svelte';
  import Reader from './Reader.svelte';
  import Squares from './Squares.svelte';
  import { reading } from './reading.js';
  import { says } from './beats.js';
  import { stateHeading } from './data.js';
  import { yoursScales } from './layout.js';
  let { c, data, pick, onPick, onTurned } = $props();
  const said = $props.id();
  // The words under the wall differ once it is turned.
  $effect(() => onTurned(c.phone));
  // The phone's pinned heading is a copy taken on arriving at a beat, so a new pick has to rewrite it.
  // The kit names the last beat's keyboard button after its first heading, which a pick makes wrong.
  $effect(() => {
    void [pick, c.step];
    const door = document.querySelector('[data-step="yours"] .kit-go');
    if (door) door.textContent = 'Explore the chart: your state';
  });
  $effect(() => {
    const head = document.querySelector('.kit-stage-head');
    if (head && c.step === 'yours') head.textContent = stateHeading(data, pick);
  });
  let settled = $state(true);
  const columns = $derived(c.step !== 'wall' && c.step !== 'yours');
  const read = $derived(reading(c.step, c, data, pick));
  const coarse = matchMedia('(hover: none)').matches;
</script>

<div class="chart" style:width="{c.w}px" style:height="{c.h}px">
  <p class="kit-sr">{says(c.step, data, pick)}</p>
  <!-- Hidden from reading order: the canvas reads it as its description, and the story already says it once. -->
  <p class="kit-sr" id={said} aria-hidden="true">{says(c.step, data, pick)}</p>
  <Squares {c} {data} {pick} {said} onSettled={(v) => (settled = v)} />
  <svg class="kit-svg" width={c.w} height={c.h}>
    <g class={['notes', { settled }]} aria-hidden="true">
      {#if columns}
        <Columns {c} {data} beat={c.step} part="behind" />
        <Columns {c} {data} beat={c.step} part="front" />
      {:else if c.step === 'wall'}
        <Wall {c} {data} {pick} />
      {:else}
        <Yours {c} {data} {pick} />
      {/if}
      {#if !(c.phone && c.step === 'wall')}<text x={c.w} y={c.step === 'yours' ? yoursScales(c, data, pick).tailTop - 14 : 14} text-anchor="end" class="cue">{c.phone || coarse ? 'Tap' : 'Point at'} {read.cue}</text>{/if}
      {#if c.step === 'wall' && c.phone}<text x="0" y="32" class="cue">Tap a square for its state and year</text>{/if}
    </g>
    <Reader {c} {read} onPick={c.step === 'wall' && !c.phone ? (item) => onPick(item.place) : null} />
  </svg>
  {#if c.step === 'yours'}<Picker states={data.states} {pick} {onPick} />{/if}
</div>

<style>
  .chart {
    position: relative;
  }
  svg {
    position: absolute;
    inset: 0;
  }
  /* Notes come in once the squares have landed. */
  .notes {
    opacity: 0;
  }
  .notes.settled {
    opacity: 1;
    transition: opacity 0.25s;
  }
  .cue {
    font-size: 13px;
  }
</style>
