<!-- Names beside marks, placed so none covers a name, a mark or the edge (Kit.labels). onDropped gets those that found no room. -->
<script>
  let { c, items, avoid = [], size = 14, bottom = 0, onDropped = null } = $props();
  let g;
  $effect(() => {
    c.measured; // place them again when a font has arrived
    const left = window.Kit.labels({ w: c.w, h: c.h, m: { bottom }, svg: g.ownerSVGElement, layers: { labels: g } }, items, { avoid, size });
    onDropped?.(left);
  });
</script>

<g class="kit-labels" aria-hidden="true" bind:this={g}></g>
