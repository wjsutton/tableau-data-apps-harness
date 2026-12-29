<!-- What shows while the data is on its way, when it has no rows, and when it is here. -->
<script>
  import Dashboard from './Dashboard.svelte';
  let { answer } = $props(); // a promise of the rows: the name doesn't wait for it
</script>

{#await answer}
<div class="kit-dash"><header class="kit-dash-head"><div><h1>Name</h1><p class="stand">Loading</p></div></header></div>
{:then rows}
{#if rows.length}<Dashboard {rows} />
{:else}<p class="kit-col">There is nothing to show: the data has no rows today.</p>{/if}
{:catch}<!-- getData has told the reader -->
{/await}
