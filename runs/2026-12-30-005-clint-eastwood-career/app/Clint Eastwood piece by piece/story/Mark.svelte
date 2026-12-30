<!-- One piece: a square (a bar for Dirty Harry) that shows colour, an empty outline or its slice of his face. -->
<script>
  import { fade } from 'svelte/transition';
  let { piece, col, row, face, moves = true, phone = false } = $props();
  const { w, h, fill, outline = null, photo = null, count = 0, wins = 0, bar = null, chip = 0, delay = 0 } = $derived(piece);
  const size = $derived((phone ? 12 : 15) / Math.max(w, 1) * 100);
  // The chip is a third of the square's width, and never too small to read.
  const chipSide = $derived(Math.max(phone ? 15 : 20, w / 3) / Math.max(w, 1) * 100);
</script>

<g class:moves style:transform="scale({w / 100}, {h / 100})">
  <rect width="100" height="100" {fill} stroke={outline ?? 'none'} stroke-width={phone ? 1.25 : 1.75} vector-effect="non-scaling-stroke" style:transition-delay={delay && moves ? `${delay}ms` : null} data-bar-value={bar} />
  {#if photo}
    <!-- A pattern, not a clipped picture: the mark's box is then the square, so the tooltip and focus ring sit on it. -->
    <rect width="100" height="100" fill="url(#{face}-{photo}-{col}-{row})" aria-hidden="true"
      in:fade={{ delay: moves ? delay : 0, duration: moves ? 250 : 0 }} out:fade={{ duration: moves ? 400 : 0 }} />
  {/if}
  {#if chip}
    <g class="count" aria-hidden="true">
      <rect x={100 - chipSide} y={100 - chipSide} width={chipSide} height={chipSide} fill="#956409" />
      <text x={100 - chipSide / 2} y={100 - chipSide / 2 + size * 0.36} style:font-size="{size}px" text-anchor="middle">{chip}</text>
    </g>
  {/if}
  {#if count}
    <g class="count" aria-hidden="true">
      <text x="50" y={wins ? 62 : 50 + size * 0.36} style:font-size="{size}px" text-anchor="middle">{count}</text>
      {#each { length: wins } as _, i (i)}
        <circle cx={50 + (i - (wins - 1) / 2) * 32} cy="82" r={phone ? 11.5 : 9.5} />
      {/each}
    </g>
  {/if}
</g>

<style>
  .moves { transition: transform 0.9s ease-in-out; }
  .moves rect { transition: fill 0.25s; }
  .count text { font-family: var(--label); font-weight: 700; fill: #fff; stroke: none; }
  .count circle { fill: #fff; }
</style>
