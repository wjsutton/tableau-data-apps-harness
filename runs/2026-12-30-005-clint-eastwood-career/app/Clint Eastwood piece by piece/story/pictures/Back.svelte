<!-- Beats 6 and 7: the pieces build his face again, first up to 60, then whole, then up to the reader's age. -->
<script module>
  import { COLOUR, madeBy } from '../data.js';

  // age null: nothing entered, so the whole face, with one line where 60 falls.
  export function placeBack(titles, c, age) {
    const phone = c.phone;
    const control = phone ? 58 : 76;
    const side = Math.floor(Math.min((c.h - control - 8) / 11, (c.w * (phone ? 0.6 : 0.58)) / 7));
    const x0 = phone ? 0 : Math.max(0, Math.min(24, c.w - 7 * side - 360));
    const y0 = 4;
    const gap = phone ? 2 : 3;
    const filled = age === null ? titles.length : madeBy(titles, age).length;
    const first = titles.length - titles.filter((d) => d.age > 60).length;
    return {
      x0, y0, side, filled, phone, gap,
      at: (d) => ({ x: x0 + d.col * side, y: y0 + d.row * side }),
      look: (d) => {
        const piece = { w: side - gap, h: side - gap };
        if (age === null) {
          const late = d.age > 60;
          return { ...piece, photo: 'old', fill: '#6b655d', delay: late ? (d.i - first) * 35 : 0,
            chip: d.nominations };
        }
        if (d.i < filled) return { ...piece, photo: 'old', fill: '#6b655d' };
        if (d.nominations) return { ...piece, fill: COLOUR.gold, count: d.nominations, wins: d.wins };
        return { ...piece, fill: COLOUR.page, outline: COLOUR.ink };
      },
    };
  }
</script>

<script>
  import { aheadOf, thatYear } from '../data.js';
  let { c, titles, place, part, age, onAge } = $props();
  // Only the second face beat takes the reader's own age.
  const open = $derived(c.step === 'whole');
  const whole = $derived(age === null);
  const ahead = $derived(aheadOf(titles, age ?? 60).length);
  const right = $derived(place.x0 + 7 * place.side + (place.phone ? 8 : 34));
  // The line between the titles up to 60 and those after: the face fills from the bottom left, so it has one step.
  const sixty = $derived.by(() => {
    const early = titles.filter((d) => d.age <= 60).length;
    const { x0, y0, side, gap } = place;
    const y = (row) => y0 + row * side - gap / 2;
    const top = 10 - Math.floor(early / 7); // the row the two groups share
    const across = early % 7;
    const start = across ? `M${x0} ${y(top)}H${x0 + across * side - gap / 2}V${y(top + 1)}` : `M${x0} ${y(top + 1)}`;
    return `${start}H${x0 + 7 * side - gap}`;
  });
  let wrong = $state(false);
  const ok = (value) => value >= 16 && value <= 96;

  function set(next) {
    wrong = false;
    onAge(Math.min(96, Math.max(16, next)));
  }
  // Two digits in range apply as they are typed.
  function typing(event) {
    const text = event.currentTarget.value.trim();
    // An emptied box goes back to the whole face.
    if (!text) { wrong = false; onAge(null); }
    else if (/^\d{2}$/.test(text) && ok(Number(text))) set(Number(text));
  }
  function typed(event) {
    const text = event.currentTarget.value.trim();
    if (!text) { wrong = false; onAge(null); return; }
    if (/^\d+$/.test(text) && ok(Number(text))) set(Number(text));
    else {
      wrong = true;
      window.Kit.announce('Try an age from 16 to 96');
      event.currentTarget.value = age ?? '';
    }
  }
</script>

{#if part === 'front'}
  <g class="no-hint"></g>
  {#if open && whole}
    <path class="under" d={sixty} aria-hidden="true" data-a11y-context="paper edge under the ink line, so it shows against dark parts of the photo" />
    <path class="sixty" d={sixty} aria-hidden="true" />
  {/if}
  <foreignObject x={right} y={place.y0} width={Math.max(120, c.w - right)} height={place.side * 11} style="pointer-events: none">
    <div class="ahead" class:phone={place.phone}>
      <!-- The finished face carries no large number: its line and key say it. -->
      {#if !(open && whole)}
        <p class="number" data-big>{ahead}</p>
        <p class="after">of {titles.length} titles still to come</p>
      {/if}
      <!-- On the face with no control, nothing can be wrong; the message sits beside the control. -->
      {#if !whole}<p class="sentence">{thatYear(titles, age)}</p>{/if}
    </div>
  </foreignObject>
  {#if open}
    <foreignObject x="0" y={place.y0 + place.side * 11 + 4} width={c.w} height={place.phone ? 54 : 70}>
      <div class="control" class:phone={place.phone} style:padding-left="{place.x0}px">
        <label for="age-{c.index}">Try your age</label>
        <button type="button" aria-label="One year younger" onclick={() => set((age ?? 60) - 1)}>&minus;</button>
        <input id="age-{c.index}" type="text" inputmode="numeric" maxlength="3" placeholder="your age" value={age ?? ''} oninput={typing} onchange={typed} aria-describedby="age-help-{c.index}" />
        <button type="button" aria-label="One year older" onclick={() => set((age ?? 60) + 1)}>+</button>
        {#if !whole && !wrong}<button type="button" class="home" onclick={() => { wrong = false; onAge(null); }}>Whole face</button>{/if}
        <p class="wrong" id="age-help-{c.index}">{wrong ? 'Try an age from 16 to 96' : ''}</p>
      </div>
    </foreignObject>
  {/if}
{/if}

<style>
  .under, .sixty { fill: none; pointer-events: none; }
  .under { stroke: var(--bg); stroke-width: 5; }
  .sixty { stroke: var(--ink); stroke-width: 2.5; }
  .ahead { font-family: var(--read); color: var(--ink); }
  .ahead p { margin: 0; }
  .number { font: 700 150px/1 var(--head); font-variant-numeric: lining-nums tabular-nums; }
  .after { font: 600 24px/1.25 var(--head); }
  .ahead .sentence { margin-top: 16px; font-size: 17px; line-height: 1.45; }
  .ahead .sentence:empty { margin: 0; }
  .control .wrong { flex: 1 1 90px; margin: 0; font-weight: 600; line-height: 1.25; }
  .phone .number { font-size: 64px; }
  .phone .after { font-size: 17px; }
  .phone .sentence { margin-top: 8px; font-size: 13px; line-height: 1.4; }
  .control { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 4px; font: 600 16px var(--label); color: var(--ink); }
  .control button { min-width: 44px; min-height: 44px; padding: 4px 12px; font-size: 20px; line-height: 1; }
  .control input { width: 86px; min-height: 44px; text-align: center; font: 600 20px var(--label); color: var(--ink); border: 1.5px solid var(--ink); border-radius: 6px; background: #fdfaf3; }
  .control input::placeholder { font: 400 15px var(--label); color: var(--soft); opacity: 1; }
  .control .home { font-size: 15px; }
  .control.phone { gap: 6px; font-size: 14px; }
  .control.phone input { width: 78px; }
  /* No invitation to read a square under the finished face: the age control is the thing to do there. */
  :global(.kit-stage[data-thing]:has(svg [role][tabindex="0"]):has(svg .no-hint)::after),
  :global(.kit-still[data-thing]:has(svg [role][tabindex="0"]):has(svg .no-hint)::after) { content: ''; }
</style>
