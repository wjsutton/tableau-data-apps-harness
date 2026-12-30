<script>
  let { c, name, says, key, chart } = $props();
  const id = $props.id();
</script>

{#if c.step}<p class="kit-sr" {id}>{says(c.step)}</p>{/if}
{#if key}
  <ul class="kit-legend" aria-hidden="true">
    {#each c.step ? key(c.step, c) : [] as k (k.label ?? k.scale)}
      {#if k.ramp}<li class="kit-ramp" data-scale={k.scale}>{k.from}<i style:background="linear-gradient(to right,{k.ramp})"></i>{k.to}</li>
      {:else}<li>{#if k.mark}<svg width="16" height="16" viewBox="-8 -8 16 16">{@render k.mark()}</svg>{:else}<i style={window.Kit.swatch(k)}></i>{/if}{k.label}</li>{/if}
    {/each}
  </ul>
{/if}
{#if c.step}
  <div role="group" aria-label={name} aria-describedby={id}>{@render chart(c)}</div>
{/if}
