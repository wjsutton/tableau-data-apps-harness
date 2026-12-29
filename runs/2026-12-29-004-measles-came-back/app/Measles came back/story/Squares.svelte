<!-- The squares: one state in one year each, the same ones all story long. -->
<script>
  import { move, paint, toNumbers } from './canvas.js';
  import { place } from './layout.js';
  let { c, data, pick, said, onSettled } = $props();
  let canvas;
  let shown = null;
  let drawn = null;
  let stop = null;
  // The first beat opens on the wall and stands it up, once the reader can see it.
  let seen = $state(false);

  $effect(() => {
    if (!c.moves) return;
    const watch = new IntersectionObserver((entries) => { if (entries[0].intersectionRatio >= 0.65) seen = true; }, { threshold: [0.65, 1] });
    watch.observe(canvas);
    return () => watch.disconnect();
  });

  $effect(() => {
    const [step, w, h] = [c.step, c.w, c.h];
    const waiting = c.moves && !seen && step === 'cliff' && !window.Kit.still();
    const target = toNumbers(place(waiting ? 'wall' : step, c, data, pick));
    stop?.();
    onSettled(false);
    const draw = (numbers, atRest) => { drawn = numbers; paint(canvas, w, h, numbers, atRest); };
    const same = shown === `${w}x${h}`;
    shown = `${w}x${h}`;
    if (!c.moves || window.Kit.still() || document.hidden || !same || !drawn) {
      draw(target, true);
      // Waiting to stand up: the columns' labels stay off the wall.
      onSettled(!waiting);
      return;
    }
    stop = move(Float32Array.from(drawn), target, draw, () => onSettled(true));
  });

  $effect(() => () => stop?.());
</script>

<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
<canvas bind:this={canvas} role="img" aria-label={c.step === 'wall' ? 'A wall of squares, one for each state and year' : c.step === 'yours' ? `Columns of ${pick}'s rate by year` : 'The squares stacked into yearly columns'} aria-describedby={said} style:width="{c.w}px" style:height="{c.h}px"></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    display: block;
  }
</style>
