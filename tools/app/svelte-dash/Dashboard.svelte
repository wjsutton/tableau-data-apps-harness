<!-- One choice, `picked`, and everything on the screen worked out from it. -->
<script>
  import { biggestFirst, short, total } from './data.js';
  import ByName from './panels/ByName.svelte';
  import ByYear from './panels/ByYear.svelte';
  let { rows } = $props();

  let picked = $state(''); // a name, or '' for everything
  const shown = $derived(picked ? rows.filter((item) => item.name === picked) : rows);
  const first = $derived(biggestFirst(rows)[0]);
  const share = $derived(Math.round((100 * total(shown)) / total(rows)));
  const finding = $derived(picked ? `${picked} has ${short(total(shown))}, ${share}% of the total.` : `${first.name} is the biggest of ${rows.length}, with ${short(first.value)}.`);

  function pick(name) {
    picked = name === picked ? '' : name; // the same one again undoes it
    window.Kit.announce(finding);
  }
</script>

<div class="kit-dash">
  <header class="kit-dash-head">
    <div><h1>Name</h1><p class="stand">{finding}</p></div>
    <div class="kit-controls">
      <label>Item <select value={picked} onchange={(event) => pick(event.target.value)}>
        <option value="">All items</option>
        {#each rows as item (item.name)}<option>{item.name}</option>{/each}
      </select></label>
      <button type="button" class="kit-reset" aria-disabled={!picked} onclick={() => picked && pick('')}>Show all</button>
    </div>
  </header>

  <dl class="kit-tiles">
    <div class="kit-tile"><dt>Total</dt><dd><strong>{short(total(shown))}</strong> {picked ? `${share}% of everything` : `across ${rows.length} items`}</dd></div>
    <div class="kit-tile"><dt>Average item</dt><dd><strong>{short(total(rows) / rows.length)}</strong> all {rows.length} items</dd></div>
  </dl>

  <div class="kit-panels">
    <ByName {rows} {picked} {pick} />
    <ByYear {rows} {picked} {pick} />
  </div>

  <footer class="kit-dash-foot">Source, date of the data, any caveat that changes a reading.</footer>
</div>
