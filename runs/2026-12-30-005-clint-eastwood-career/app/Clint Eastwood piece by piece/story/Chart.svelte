<!-- The 77 pieces that travel through the story: which picture each beat shows and what each piece looks like in it. -->
<script>
  import Things from './lib/Things.svelte';
  import Mark from './Mark.svelte';
  import Back, { placeBack } from './pictures/Back.svelte';
  import Calendar, { placeCalendar } from './pictures/Calendar.svelte';
  import Critics, { placeCritics } from './pictures/Critics.svelte';
  import Direct, { placeDirect } from './pictures/Direct.svelte';
  import Harry, { placeHarry } from './pictures/Harry.svelte';
  import West, { placeWest } from './pictures/West.svelte';
  import { oscars, when, COLOUR } from './data.js';
  import rawhide from './media/rawhide.jpg';
  import pendleton from './media/camp-pendleton-2019.jpg';
  let { c, titles, age, onAge } = $props();

  // One line a beat: its picture, where it puts each piece, and the line its tooltip ends on.
  const BEATS = {
    prizes: { Picture: Calendar, place: placeCalendar, says: oscars },
    west: { Picture: West, place: placeWest, says: (d) => (d.western ? 'Western' : 'Not a western') },
    harry: { Picture: Harry, place: placeHarry, says: (d) => (d.score === null ? 'No critic score' : `Critic score ${d.score}%`) },
    direct: { Picture: Direct, place: placeDirect, says: (d) => d.role },
    critics: { Picture: Critics, place: placeCritics, says: (d) => (d.score === null ? 'No critic score' : `Critic score ${d.score}%`) },
    back: { Picture: Back, place: placeBack, says: (d) => faceSays(d) },
    whole: { Picture: Back, place: placeBack, says: (d) => faceSays(d) },
  };
  const beat = $derived(BEATS[c.step]);
  // The first face beat is fixed at 60; the second takes the reader's age, and shows the whole face until there is one.
  const faceAge = $derived(c.step === 'back' ? 60 : age);
  function faceSays(d) {
    if (faceAge === null) return d.nominations ? oscars(d) : d.age > 60 ? 'Came after 60' : 'Came by 60';
    const when = d.age > faceAge ? 'still to come' : 'already made';
    if (d.nominations) return `${oscars(d)}, ${when}`;
    return `${when === 'still to come' ? 'Still to come' : 'Already made'} at that age`;
  }
  // Escape closes a tooltip opened by pointing too, not only one opened from the keyboard.
  const escape = (event) => {
    if (event.key === 'Escape') document.querySelectorAll('.kit-tip').forEach((tip) => { tip.hidden = true; });
  };

  // Before the chart has reached the top of the screen the pieces are still his face, as on the title screen.
  let arrived = $state(false);
  $effect(() => {
    if (!c.moves) { arrived = true; return; }
    const look = () => { arrived = c.host.getBoundingClientRect().top < innerHeight * 0.45; };
    look();
    addEventListener('scroll', look, { passive: true });
    return () => removeEventListener('scroll', look);
  });
  const whole = $derived(c.step === 'prizes' && !arrived);

  const place = $derived(beat.place(titles, c, faceAge));
  const face = $derived.by(() => {
    const side = Math.floor(Math.min((c.h - 8) / 11, (c.w - 8) / 7));
    const x0 = (c.w - 7 * side) / 2;
    return {
      at: (d) => ({ x: x0 + d.col * side, y: 4 + d.row * side }),
      look: () => ({ w: side - 3, h: side - 3, fill: COLOUR.grey, photo: 'young' }),
    };
  });
  const shown = $derived(whole ? face : place);
  const uid = $props.id();
</script>

<svelte:window onkeydown={escape} />

<svg class="kit-svg" width={c.w} height={c.h}>
  <defs>
    <image id="{uid}-young" width="560" height="880" preserveAspectRatio="none" href={rawhide} />
    <image id="{uid}-old" width="560" height="880" preserveAspectRatio="none" href={pendleton} />
    <!-- One 80 x 80 slice of each photo for each square of the face. -->
    {#each ['young', 'old'] as photo (photo)}
      {#each titles as d (d.i)}
        <pattern id="{uid}-{photo}-{d.col}-{d.row}" patternUnits="userSpaceOnUse" width="100" height="100">
          <use href="#{uid}-{photo}" transform="translate({-100 * d.col} {-100 * d.row}) scale(1.25)" />
        </pattern>
      {/each}
    {/each}
  </defs>
  {#if !whole}<beat.Picture {c} {titles} {place} age={faceAge} {onAge} part="behind" />{/if}
  <Things {c} items={titles} tip={!whole} key={(d) => d.title} at={(d) => shown.at(d)} text={(d) => [d.title, when(d), beat.says(d)]} order={(d) => d.i}>
    {#snippet mark(d)}<Mark piece={shown.look(d)} col={d.col} row={d.row} face={uid} moves={c.moves} phone={c.phone} />{/snippet}
  </Things>
  <!-- Words and numbers wait for the squares to land. -->
  {#if !whole}
    {#key c.step}
      <g class:arrive={c.moves && c.step !== 'whole'}><beat.Picture {c} {titles} {place} age={faceAge} {onAge} part="front" /></g>
    {/key}
  {/if}
</svg>

<style>
  .arrive { animation: arrive 0.25s 0.85s both; }
  @keyframes arrive { from { opacity: 0; } }
</style>
