<!-- After the story: three questions for the reader, every title in a folded list, sources, caveats and photo credits. -->
<script>
  import { heading, oscars } from './data.js';
  let { titles, age = null } = $props();
  // The first question follows the reader's age, once they have given one.
  const ahead = $derived(heading(titles, age ?? 60).replace('nominations', 'Oscar nominations'));
  // Said only when every win was still to come.
  const wins = (list) => list.reduce((n, d) => n + d.wins, 0);
  const all = $derived(wins(titles.filter((d) => d.age > (age ?? 60))) === wins(titles) && (age ?? 60) >= titles[0].age ? wins(titles) : 0);
  let open = $state(false);
</script>

<footer class="kit-wide kit-end end">
  <h2>Three questions to take with you</h2>
  <ol class="questions">
    <li><p>{ahead}.{all ? ` So were all ${all} of his Oscar wins.` : ''}</p><h3>What might still be ahead of you?</h3></li>
    <li><p>He said he moved on before others could move on from him.</p><h3>Would you move on before others move on from you?</h3></li>
    <li><p>He said he was still working because he was still learning.</p><h3>What are you still learning?</h3></li>
  </ol>
  <p class="close">One life is no rule for yours.</p>

  <details ontoggle={(e) => { open = e.currentTarget.open; }}>
    <summary>All {titles.length} titles, oldest first</summary>
    {#if open}
      <div class="wide" role="region" aria-label="All titles" tabindex="0">
        <table>
          <thead><tr><th>Year</th><th>Age</th><th>Title</th><th>His part</th><th>Critic score</th><th>His Oscars</th></tr></thead>
          <tbody>
            {#each titles as d (d.title)}
              <tr><td>{d.title === 'Rawhide' ? '1959 to 1965' : d.year}</td><td>{d.age}</td><td>{d.title}</td><td>{d.role}</td><td>{d.score === null ? 'no score' : `${d.score}%`}</td><td>{oscars(d)}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </details>

  <div class="kit-note sources">
    <p>Titles: Wikidata (CC0). Oscars: DLu/oscar_data (BSD-2-Clause).</p>
    <p>Ages are the age he turned in the year of release. Oscar counts are his own competitive nominations, as actor, director or producer; honorary awards are not counted. The line at 62 is drawn where the first nomination fell. For the titles we checked, critic scores match Rotten Tomatoes' Tomatometer. No date is given for them. 11 titles have no score. The list may leave out cameos, shorts and TV guest parts; Breezy and American Sniper are shown as directed only, as the file records them. Rawhide counts as one title.</p>
    <p>Photos: Rawhide publicity still, CBS Television (public domain). Camp Pendleton, December 2019, U.S. Marine Corps photo by Lance Cpl. Melissa I. Ugalde (public domain). Both cropped, shown in grey and cut into pieces; the Camp Pendleton sky is darkened.</p>
  </div>
</footer>

<style>
  .end { padding-inline: 20px; }
  .end h2 { font-size: clamp(26px, 3vw, 38px); }
  .questions { list-style: none; margin: 24px 0 0; padding: 0; display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
  .questions li { border-top: 3px solid var(--ink); padding-top: 14px; }
  .questions p { font-size: 16px; line-height: 1.4; color: var(--soft); }
  .questions h3 { margin-top: 8px; font-size: 28px; }
  .close { margin: 28px 0; font: 600 22px var(--head); }
  summary { min-height: 44px; display: flex; align-items: center; }
  .wide { max-height: 60svh; overflow: auto; }
  table { border-collapse: collapse; width: 100%; font: 400 15px var(--label); }
  th, td { text-align: left; padding: 6px 10px 6px 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
  th { position: sticky; top: 0; background: var(--bg); }
  .sources { margin-top: 32px; max-width: 60em; }
  .sources p + p { margin-top: .7em; }
</style>
