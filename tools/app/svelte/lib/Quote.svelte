<!-- Somebody's own words. `id`, `words` and `credit` are copied from the run's quotes.json, letter for letter: style-check.ts compares them. -->
<script>
  let { id, words, credit } = $props();
</script>

<figure class="kit-quote" data-quote={id}><blockquote>{words}</blockquote><figcaption>{credit}</figcaption></figure>
