<!-- The title screen: the name, the hook, one picture and the way down. All but the picture's marks show before the data arrives. -->
<script>
  import { yearsOf } from './data.js';
  let { answer } = $props();

  // The story's own marks, before anything is explained: one line an item.
  const across = (item, years) => 1 + (98 * (item.year - years[0])) / (years[1] - years[0] || 1);
</script>

<header class="kit-title">
  <div>
    <h1>Title</h1>
    <p class="kit-hook" id="promise">The line that sells the story</p>
  </div>
  <div class="kit-title-picture">
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Every item, by year" aria-describedby="promise">
      {#await answer then rows}
        {const years = $derived(yearsOf(rows))}
        {#each rows as item, i (i)}<line x1={across(item, years)} x2={across(item, years)} y1="4" y2="36" stroke="var(--quiet)" stroke-width="0.3" />{/each}
      {:catch}<!-- getData has told the reader -->
      {/await}
    </svg>
  </div>
  <a class="kit-cue" href="#story">Scroll to begin</a>
</header>
