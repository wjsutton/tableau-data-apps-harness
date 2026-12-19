// Draws the app. Only dataLayer.js may call queryAsync, and saying so here is fine.
const PALETTE = ['#1b6ca8', '#d1495b', '#66717e'];
const TICKS = [0, 5, 10, 15, 20, 25];
const COLUMNS = [{ key: 'name', label: 'Runner' }, { key: 'gender', label: 'Race' }, { key: 'place', label: 'Place' }];

Promise.all([getData('runners'), getData('splits'), getData('men')]).then(([runners, splits, men]) => {
  document.getElementById('runners').innerHTML = runners.map((r, i) => `<li style="color: ${PALETTE[i % PALETTE.length]}"></li>`).join('');
  document.querySelectorAll('#runners li').forEach((li, i) => { li.textContent = COLUMNS.map((c) => `${c.label}: ${runners[i][c.key]}`).join(', '); });
  document.getElementById('total').textContent = `${splits.length} splits, ${men.length} men, ticks at ${TICKS.join(', ')}`;
  document.documentElement.dataset.appState = 'ready';
});
