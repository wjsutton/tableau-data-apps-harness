<!-- The ages down the left of every calendar picture. -->
<script>
  import { DECADES } from '../grid.js';
  let { g } = $props();
</script>

<g class="kit-axis" aria-hidden="true">
  <text x="0" y={g.top - (g.phone ? 8 : 16)} class="age-head">Age</text>
  {#each DECADES as decade, i (decade)}
    <text x="0" y={g.rowY(i) + g.side * 0.75}>{decade}</text>
  {/each}
</g>

<style>
  text { font: 500 14px var(--label); fill: var(--soft); }
  .age-head { font-size: 13px; }
</style>
