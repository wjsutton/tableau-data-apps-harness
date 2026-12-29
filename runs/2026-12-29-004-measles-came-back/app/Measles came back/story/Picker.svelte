<!-- The one control: choose a state, and go back to California once another is picked. -->
<script>
  let { states, pick, onPick } = $props();
  let select;
  // The button goes once it has done its job, so the focus moves to the list.
  function back() {
    select.focus({ preventScroll: true });
    onPick('California');
  }
</script>

<div class="picker">
  <label>Your state
    <select bind:this={select} value={pick} onchange={(event) => onPick(event.currentTarget.value)}>
      {#each states as name (name)}<option>{name}</option>{/each}
    </select>
  </label>
  {#if pick !== 'California'}
    <button type="button" onclick={back}>Back to California</button>
  {/if}
</div>

<style>
  .picker {
    position: absolute;
    left: 0;
    top: 8px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
    align-items: center;
    font: 600 16px/1.3 var(--label);
  }
  label {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  select {
    padding: 6px 8px;
    border: 1.5px solid #5d5358;
    border-radius: 6px;
    background: #fff;
    color: #211a1d;
    max-width: 190px;
  }
  button {
    font-size: 15px;
    padding: 6px 12px;
  }
  @media (max-width: 859px) {
    .picker { font-size: 14px; }
    button { font-size: 13px; }
    select { max-width: 130px; font-size: 14px; }
  }
</style>
