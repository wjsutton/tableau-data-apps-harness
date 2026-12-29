<!-- The kit's story (harness/kit.md) with a Svelte chart in it. Reference: skill svelte-story. -->
<script>
  import { mount, onMount, unmount } from 'svelte';
  import { Chart } from './chart.svelte.js';
  import Stage from './Stage.svelte';
  let { form = 'scroll', label = 'The story', name, says, thing = null, key = null, height = null, chart, children } = $props();
  let root;
  onMount(() => {
    let live = [];
    const sweep = (gone) => { live = live.filter((l) => !gone(l) || (unmount(l.view), false)); };
    window.Kit.story(root, {
      setup: (host) => {
        sweep((l) => l.host === host || !l.host.isConnected);
        const c = new Chart(host, { height, keyed: !!key });
        live.push({ host, view: mount(Stage, { target: host, props: { c, name, says, key, chart } }) });
        return c;
      },
      draw: (c, step, i) => { c.index = i; c.step = step; },
    });
    return () => sweep(() => true);
  });
</script>

<section class="kit-story" id="story" data-form={form} data-thing={thing} aria-label={label} bind:this={root}>
  <div class="kit-steps">{@render children()}</div>
  <div class="kit-stage"><p class="kit-stage-head" aria-hidden="true"></p><div class="kit-stage-body"></div></div>
</section>
