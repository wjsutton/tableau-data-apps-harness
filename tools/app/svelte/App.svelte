<!-- The story: its words and the order of its beats. The chart is in Chart.svelte. -->
<script>
  import Chart from './Chart.svelte';
  import Step from './lib/Step.svelte';
  import Story from './lib/Story.svelte';
  import Title from './Title.svelte';
  let { answer } = $props(); // a promise of the rows: the title doesn't wait for it

  // The finding of each beat, for someone who can't see the chart.
  const says = {
    all: 'every item as one dot, by year',
    best: 'the highest value picked out',
  };
  const key = (step) => (step === 'best' ? [{ label: 'highest value', colour: 'var(--accent)' }] : []);
</script>

<Title {answer} />

{#await answer}
<p class="kit-col kit-wait" id="story">Loading</p>
{:then rows}
{#if rows.length}
<Story name="Items by year" thing="an item" says={(step) => says[step]} {key}>
  <Step id="all" title="What one dot means" says={says.all}>
    <p>20 to 35 words.</p>
  </Step>

  <Step id="best" title="One finding, one colour" says={says.best}>
    <p>25 to 35 words.</p>
  </Step>

  {#snippet chart(c)}<Chart {c} {rows} />{/snippet}
</Story>

<footer class="kit-col kit-end kit-note"><p>Method, caveats, source.</p></footer>
{:else}<p class="kit-col kit-wait" id="story">There is nothing to show: the data has no rows today.</p>{/if}
{:catch}<!-- getData has told the reader -->
{/await}
