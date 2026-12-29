<!-- One panel of a dashboard: its heading, key and chart. `says`: the finding for someone who can't see the chart, true for what is picked. -->
<script>
  import { onMount } from 'svelte';
  import { Chart } from './chart.svelte.js';
  let { name, title, says, key = null, cols = 6, rows = 1, phone = '320px', chart } = $props();
  const id = $props.id();
  let host;
  let c = $state.raw(null);
  onMount(() => {
    c = new Chart(host, { keyed: !!key });
    const size = () => c.size();
    const watch = new ResizeObserver(size);
    watch.observe(host);
    document.fonts.addEventListener('loadingdone', size); // names were measured in the fallback face
    return () => { watch.disconnect(); document.fonts.removeEventListener('loadingdone', size); };
  });
</script>

<section class="kit-panel" style:--cols={cols} style:--rows={rows} style:--phone={phone}>
  <h2>{title}</h2>
  <div class="kit-panel-body" bind:this={host}>
    <p class="kit-sr" {id}>{says}</p>
    {#if key}
      <ul class="kit-legend" aria-hidden="true">
        {#each key as k (k.label ?? k.scale)}
          {#if k.ramp}<li class="kit-ramp" data-scale={k.scale}>{k.from}<i style:background="linear-gradient(to right,{k.ramp})"></i>{k.to}</li>
          {:else}<li><i style={window.Kit.swatch(k)}></i>{k.label}</li>{/if}
        {/each}
      </ul>
    {/if}
    {#if c}<div role="group" aria-label={name} aria-describedby={id}><svg class="kit-svg" width={c.w} height={c.h}>{@render chart(c)}</svg></div>{/if}
  </div>
</section>
