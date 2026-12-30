<!-- The story: its words, the order of its beats and the reader's age. The pictures are in Chart.svelte. -->
<script>
  import { tick } from 'svelte';
  import Chart from './Chart.svelte';
  import End from './End.svelte';
  import Step from './lib/Step.svelte';
  import Story from './lib/Story.svelte';
  import Quote from './lib/Quote.svelte';
  import Title from './Title.svelte';
  import { prepare, heading, aheadOf, madeBy, COLOUR } from './data.js';
  let { answer } = $props(); // a promise of the rows: the title doesn't wait for it

  let age = $state(null); // the reader's own, for the last beat; null shows the whole face
  const titlesAsk = $derived(answer.then((rows) => prepare(rows)));
  let titles = $state.raw([]);
  $effect(() => { titlesAsk.then((list) => { titles = list; }, () => {}); });

  async function setAge(next) {
    age = next;
    await tick();
    const head = document.querySelector('.kit-stage-head');
    if (head) head.textContent = wholeTitle;
    window.Kit.announce(`${wholeTitle}.`);
  }

  const backTitle = $derived(titles.length ? heading(titles, 60) : 'At 60, he still had 27 titles and all 11 nominations ahead');
  const wholeTitle = $derived(age === null || !titles.length ? 'He made more than a third of these titles after 60' : heading(titles, age));

  // His face in words, for someone who can't see it.
  function faceSaid(at) {
    const late = aheadOf(titles, at ?? 60);
    const gold = late.filter((d) => d.nominations);
    const noms = gold.reduce((total, d) => total + d.nominations, 0);
    if (at === null) return `${late.length} of these ${titles.length} titles came after 60, and ${gold.length} of those carry his ${noms} Oscar nominations. They sit above a line across his face, shown whole at 89.`;
    const gilt = gold.length ? ` ${gold.length} empty pieces are gold, for ${noms} Oscar nominations.` : '';
    return `At ${at}, ${late.length} of these ${titles.length} titles were still to come.${gilt} His face shows the photo on ${madeBy(titles, at).length} pieces.`;
  }

  // What each colour means on each beat.
  function key(step, c) {
    const nominated = { label: c.phone ? 'Oscar nomination' : 'Brought him Oscar nominations', colour: COLOUR.gold };
    const rest = { label: c.phone ? 'None' : 'No nomination', colour: COLOUR.grey };
    return {
      prizes: [nominated, { label: c.phone ? 'Dot: a win' : 'White dot: a win', mark: swatchWin }, rest],
      // West and direct name their colours in their column heads.
      west: [],
      harry: [{ label: c.phone ? 'Dirty Harry: score' : 'Dirty Harry film, critic score', colour: COLOUR.blue }, { label: 'The other titles', colour: COLOUR.grey }],
      // One entry: the hollow square is the one mark a head can't show.
      direct: [{ label: c.phone ? 'Outline: directed only' : 'Outlined: directed, did not act', colour: COLOUR.teal, outline: true }],
      critics: [nominated, rest],
      back: faceKey(60, c),
      whole: age === null
        ? [{ label: c.phone ? `Above line: ${aheadOf(titles, 60).length} after 60` : `Above the line: ${aheadOf(titles, 60).length} titles after 60`, mark: swatchLine }, { label: c.phone ? 'Gold: nominations' : 'Gold number: Oscar nominations', colour: COLOUR.gold }]
        : faceKey(age, c),
    }[step];
  }

  function faceKey(at, c) {
    return [
      { label: c.phone ? 'Made' : 'Photo: already made', mark: swatchPhoto },
      aheadOf(titles, at).length && { label: c.phone ? 'To come' : 'Empty: still to come', colour: COLOUR.ink, outline: true },
      aheadOf(titles, at).some((d) => d.nominations) && { label: c.phone ? 'Number: nominations; dot: a win' : 'Still to come: number is nominations, dot a win', mark: swatchWin },
    ].filter(Boolean);
  }

  // Each beat's finding, for someone who can't see the chart.
  const says = $derived({
    prizes: 'No nomination for the 50 titles before he was 62, then 11 for five films: Unforgiven 3 nominations and 2 wins, Mystic River 2, Million Dollar Baby 3 and 2 wins, Letters from Iwo Jima 2, American Sniper 1. None of the wins was for acting. He had directed 15 titles before Unforgiven without one. Shown as 77 squares, one for each title, a row for each decade of his age, from 25 in 1955 to 94 in 2024.',
    west: 'Before 40, 9 of 20 titles were westerns. From 40, 7 of 57. The squares keep their rows, westerns left of a line and the rest right.',
    harry: 'Bars of critic score for the five Dirty Harry films: Dirty Harry 89%, Magnum Force 67%, The Enforcer 69%, Sudden Impact 51%, The Dead Pool 53%.',
    direct: 'From 60, he acted for another director in two of these titles: In the Line of Fire and Trouble with the Curve. Three columns: acted while another directed, acted and directed, directed only.',
    critics: 'The middle critic score was 79% before he turned 62 and 76% from 62. Squares are placed by score, with the five nominated films in gold. The Rookie scored 29% and Unforgiven 96%. 11 titles have no score.',
    back: faceSaid(60),
    whole: faceSaid(age),
  });
</script>

<Title />

{#await titlesAsk}
  <p class="kit-col kit-wait" id="story">Loading the films</p>
{:then rows}
  {#if rows.length}
    <Story name="Clint Eastwood's titles as squares" thing="a square" says={(step) => says[step]} {key}>
      <Step id="prizes" title="No Oscar nomination until he was 62. Then 11" says={says.prizes}>
        <p>Each square is a title, by the age he turned that year: 25 in 1955 to 94 in 2024.</p>
        <p>A gold square brought him Oscar nominations: the number counts them. Dots are wins, none for acting.</p>
        <p>He directed all five gold films. He had directed 15 before Unforgiven without one.</p>
      </Step>

      <Step id="west" title="From 40, the cowboy was the exception: 7 westerns in 57 titles" says={says.west}>
        <p>His first bit parts reached cinemas when he was 25. The TV western Rawhide began when he was 29, and A Fistful of Dollars followed at 34. Before 40, <span class="kit-key rust">westerns</span> were 9 of his 20 titles.</p>
      </Step>

      <Step id="harry" title="The first Dirty Harry scored 89% with critics. No sequel passed 69%" says={says.harry}>
        <p>He played Harry four more times, from 43 to 58, and directed one of those films, Sudden Impact.</p>
        <p>A critic score is the percentage of critics' reviews that were positive.</p>
      </Step>

      <Step id="direct" title="From 60, he acted for another director in only two of these titles" says={says.direct}>
        <p>He was 41 when the first title he directed, Play Misty for Me, came out, and he went on acting. In 2003 he said he branched out so as not to keep repeating one part:</p>
        <Quote id="V2" words="So instead of them moving on from me, I just moved on from them." credit="Clint Eastwood at 73, to the Associated Press, 2003" />
      </Step>

      <Step id="critics" title="Critics did not score his later work any higher" says={says.critics}>
        <p>Line up each period's scores from lowest to highest: the middle one was 79% before he was 62 and 76% from then on. 11 titles scored under 50%, from his 20s to his 80s, and the releases kept coming.</p>
        <p>The record does not say why the prizes came when they did.</p>
      </Step>

      <Step id="back" title={backTitle} says={says.back}>
        <p>The same squares build a later photo of him, from the bottom left. Stop at 60 and his eyes, and all 4 of his Oscar wins, are still to come.</p>
      </Step>

      <Step id="whole" title={wholeTitle} says={says.whole}>
        {#if age === null}
          <p>Here he is at 89. Try your own age under the face.</p>
        {:else}
          <p>The photo shows him at 89.{aheadOf(titles, age).length ? ' Empty squares are titles that came after the age you typed.' : ''}</p>
        {/if}
        <p>At 78 he told Cal Fussman of Esquire: “I'm still working because I learn something new all the time.”</p>
      </Step>

      {#snippet chart(c)}<Chart {c} titles={rows} {age} onAge={setAge} />{/snippet}
    </Story>

    <End titles={rows} {age} />
  {:else}
    <p class="kit-col kit-wait" id="story">No titles came back from the data source.</p>
  {/if}
{:catch}<!-- getData has told the reader -->
{/await}

<style>
  /* Room between a quote and the line that leads into it. */
  :global(.kit-step-words > .kit-quote) { margin-top: 18px; }
</style>

{#snippet swatchPhoto()}<rect x="-7" y="-7" width="14" height="14" fill="#6b655d" stroke="#1d1915" stroke-width="0" />{/snippet}
{#snippet swatchLine()}<line x1="-8" x2="8" y1="0" y2="0" stroke={COLOUR.ink} stroke-width="2.5" />{/snippet}
{#snippet swatchWin()}<rect x="-7" y="-7" width="14" height="14" fill={COLOUR.gold} /><circle r="3" fill="#fff" />{/snippet}
