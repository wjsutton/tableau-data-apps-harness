<!-- The story: its words and the order of its beats. The chart is in Chart.svelte. -->
<script>
  import Chart from './Chart.svelte';
  import Step from './lib/Step.svelte';
  import Story from './lib/Story.svelte';
  import Method from './Method.svelte';
  import Title from './Title.svelte';
  import { model, stateHeading, stateSentence, stateSentences } from './data.js';
  import { key, says } from './beats.js';
  let { answer } = $props(); // a promise of the rows: the title doesn't wait for it

  let pick = $state('California');
  let data = $state.raw(null);
  // Turned, the wall's columns are too narrow to pick a state by.
  let turned = $state(false);
  $effect(() => {
    answer.then((rows) => (data = rows.length ? model(rows) : null), () => {});
  });
  function choose(name) {
    if (!name || name === pick) return;
    pick = name;
    window.Kit.announce(stateSentence(data, name));
  }
</script>

<Title {answer} />

{#snippet dashed()}<rect x="-5" y="-7" width="10" height="14" fill="#f7f3ec" /><path d="M-5,-2L0,-7M-5,3L5,-7M-4,7L5,-2M1,7L5,3" stroke="#99213f" stroke-width="1.5" /><rect x="-5" y="-7" width="10" height="14" fill="none" stroke="#211a1d" stroke-width="1.8" stroke-dasharray="3 2" />{/snippet}
{#snippet hatched()}<rect x="-7" y="-7" width="14" height="14" fill="#f7f3ec" stroke="#8f858a" /><path d="M-7,3L3,-7M-3,7L7,-3" stroke="#8f858a" />{/snippet}

{#await answer}
  <p class="kit-col kit-wait" id="story">Loading the measles figures</p>
{:then rows}
  {#if !rows.length}
    <p class="kit-col kit-wait" id="story">There is nothing to show: no measles figures came back.</p>
  {:else if data}
    <Story name="Reported measles cases by US state and year" says={(step) => says(step, data, pick)} key={(step, c) => key(step, c, pick, { dashed, hatched }, data)}>
      <Step id="cliff" title="Before the vaccine, America reported half a million measles cases a year" says={says('cliff', data, pick)}>
        <p>Measles also meant about 50,000 hospital stays and hundreds of deaths a year (Our World in Data).</p>
        <p>Rates were lower in 1953–62 than in the 1930s, but the steep fall followed the 1963 vaccine: down more than 9 in 10 by 1968–77.</p>
      </Step>

      <Step id="wall" title="All 50 states fell to under a fifth of their old rate" says={says('wall', data, pick)}>
        <p>Now each state has its own line of squares. In all 50, the rate in 1968 to 1977 was under a fifth of the rate in 1953 to 1962.</p>
        <p>{pick} is outlined in <span class="kit-key" style="--c:#1f5fa8">blue</span>. {turned ? 'You can choose your state at the end.' : 'Select another state’s row to make it yours.'}</p>
      </Step>

      <Step id="back" title="Measles has come back before: 27,808 US cases in 1990" says={says('back', data, pick)}>
        <p>This data undercounts 1989 to 1991: it has 17,619 cases for 1990. Dashed tops reach Our World in Data’s national counts.</p>
      </Step>

      <Step id="clumps" title="Rare isn’t gone: in 2019, 71% of US cases were in New York" says={says('clumps', data, pick)}>
        <p>Measles was declared eliminated in 2000, a year with 65 cases in this data. Eliminated meant it was no longer spreading non-stop within the country, not that there were no cases.</p>
        <p>This data can’t say why outbreaks happen where they do.</p>
      </Step>

      <Step id="now" title="In 2026 measles hit its highest count since 1991" says={says('now', data, pick)}>
        <p>By 17 December it had reached 9,210 cases. The US has lost its measles elimination status, announced on 17 November 2026.</p>
        <p>Kindergarten MMR vaccine coverage fell from 95.2% in 2019–20 to 92.4% in 2025–26, below the 95% or so generally considered needed to stop measles spreading (CDC and CNBC, not this data).</p>
      </Step>

      <Step id="answer" title="It’s back, but at under 2% of an average year before the vaccine" says={says('answer', data, pick)}>
        <p>Back on the first chart’s scale, up to a million cases, 2026 is a sliver. Its 9,210 cases are 1.8% of the 520,154 reported in an average year from 1953 to 1962.</p>
        <p>The count stops at 17 December, so the year isn’t over.</p>
      </Step>

      <Step id="yours" title={stateHeading(data, pick)} says={says('yours', data, pick)}>
        {const sentences = $derived(stateSentences(data, pick))}
        <p>{sentences[0]}</p>
        <!-- The heading already gives 2013 to 2022, unless some of those years have no figure. -->
        <p>{sentences[1]}{sentences[2].includes('have a figure') ? ` ${sentences[2]}` : ''}</p>
        {#if sentences[3]}<p>{sentences[3]}</p>{/if}
      </Step>

      {#snippet chart(c)}<Chart {c} {data} {pick} onPick={choose} onTurned={(v) => (turned = v)} />{/snippet}
    </Story>

    <Method />
  {/if}
{:catch}<!-- getData has told the reader -->
{/await}

<style>
  /* Phone: the last beat's words are the longest, and the keyboard button sits at the foot of the screen. Both are
     set small enough that the button covers none of them. */
  @media (max-width: 859px) {
    :global([data-step='yours'] .kit-step-words p) {
      font-size: 16px;
      line-height: 1.35;
      margin-block: 0 8px;
    }
    :global([data-step='yours'] .kit-go:focus) {
      bottom: 2px;
      min-height: 28px;
      padding: 3px 10px;
      font-size: 13px;
    }
  }
</style>
