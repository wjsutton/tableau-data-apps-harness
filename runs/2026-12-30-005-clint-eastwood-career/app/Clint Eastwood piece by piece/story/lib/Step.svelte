<!-- One beat. `says`: the same finding for someone who can't see the chart. -->
<script>
  let { id, title, colour = null, says, children } = $props();
</script>

<div class="kit-step" data-step={id} data-colour={colour}>
  <div class="kit-step-words"><h2>{title}</h2>{@render children?.()}<p class="kit-sr">Chart: {says}</p></div>
</div>
