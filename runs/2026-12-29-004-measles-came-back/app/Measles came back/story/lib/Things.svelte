<!-- One mark per real thing. The same key keeps the same mark for the whole story and it travels to its new place. -->
<script>
  let { c, items, key, at, mark, text, onPick = null, order = null, tip = true } = $props();
  let g;
  const placed = $derived(items.map((d) => ({ d, ...at(d) })));
  $effect(() => {
    placed.forEach((p) => text(p.d)); // read again when what the tooltip says changes
    window.Kit.readable({ layers: { marks: g } }, { text, onPick, order, tip });
  });
</script>

<g bind:this={g}>
  {#each placed as p (key(p.d))}
    <g class={['kit-mark', { moves: c.moves }]} style:transform="translate({p.x}px, {p.y}px)" {@attach (n) => { n.__d = p.d; }}>{@render mark(p.d)}</g>
  {/each}
</g>

<style>
  .moves { transition: transform 0.8s ease-in-out; }
</style>
