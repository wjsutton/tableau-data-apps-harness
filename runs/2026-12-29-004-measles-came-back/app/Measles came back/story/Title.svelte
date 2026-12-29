<!-- The title screen: the name, the hook, the wall of squares and the way down. Only the squares wait for data. -->
<script>
  import { cellColour, PAGE } from './colours.js';
  import { paint, toNumbers } from './canvas.js';
  import { model } from './data.js';
  let { answer } = $props();
  let box;
  let canvas;
  let size = $state({ w: 0, h: 0 });
  let data = $state.raw(null);
  // Narrow, the wall is turned: states across and years down.
  const turned = $derived(size.w > 0 && size.w < 560);
  $effect(() => {
    answer.then((rows) => (data = model(rows)), () => {});
  });
  $effect(() => {
    const watch = new ResizeObserver(() => (size = { w: box.clientWidth, h: box.clientHeight }));
    watch.observe(box);
    return () => watch.disconnect();
  });
  $effect(() => {
    const { w, h } = size;
    if (!data || !w || !h) return;
    const across = turned ? data.states.length : data.years.length;
    const down = turned ? data.years.length : data.states.length;
    const [cw, ch] = [w / across, h / down];
    const boxes = [];
    data.states.forEach((state, s) => {
      data.years.forEach((year, t) => {
        const cell = data.get(state, year);
        const [col, row] = turned ? [s, t] : [t, s];
        boxes.push({ x: col * cw, y: row * ch, w: cw - 0.7, h: ch - 0.7, colour: cell ? cellColour(cell) : PAGE, alpha: 1, hatched: !cell });
      });
    });
    paint(canvas, w, h, toNumbers(boxes));
  });
</script>

<header class="kit-title">
  <div>
    <h1>Measles came back</h1>
    <p class="kit-hook" id="promise">You’ve heard it’s back.<br />Back from what?</p>
  </div>
  <div class="kit-title-picture" bind:this={box} role="img" aria-label="A wall of squares, one for each US state in each year from 1928 to 2022" aria-describedby="wall-said">
    <p class="kit-sr" id="wall-said">Measles rates fell far after the vaccine.</p>
    <canvas bind:this={canvas} aria-hidden="true" style:width="{size.w}px" style:height="{size.h}px"></canvas>
    {#if !data}<p class="waiting">Loading the measles figures</p>{/if}
  </div>
  <a class="kit-cue" href="#story">One square, one US state, one year. Years run {turned ? 'top to bottom' : 'left to right'}, 1928 to 2022. Darker means more measles. Hatched: no figure.</a>
</header>

<style>
  .kit-title-picture {
    position: relative;
  }
  canvas {
    display: block;
    position: absolute;
  }
  .waiting {
    position: absolute;
    inset: 40% 0 auto;
    text-align: center;
    color: var(--soft);
    font-family: var(--label);
  }
</style>
