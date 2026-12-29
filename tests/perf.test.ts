import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clsOf, firstViewQueries, METRICS, percentile, rate, spread, summarise, tbtOf, worst, type Sample } from '../tools/lib/perf-metrics.ts';
import { isQuery, main, measure, parseSelect, table } from '../tools/perf.ts';
import { useBrowser } from './helpers.ts';

const browser = useBrowser();

const sample = (metrics: Sample['metrics'], phases: Sample['phases'] = {}): Sample => ({ metrics, phases, queries: 1, query_kb: null });

test('percentiles interpolate, ignore order and leave the input alone', () => {
  const v = [5, 1, 4, 2, 3];
  assert.equal(percentile(v, 0.5), 3);
  assert.equal(percentile(v, 0.75), 4);
  assert.equal(percentile([1, 2, 3, 4], 0.75), 3.25);
  assert.equal(percentile([7], 0.75), 7);
  assert.deepEqual(v, [5, 1, 4, 2, 3]);
  assert.throws(() => percentile([], 0.5));
});

test('a value on the boundary gets the better rating, and overall is the worst one', () => {
  for (const [lcp, rating] of [[2.5, 'good'], [2.501, 'needs improvement'], [4, 'needs improvement'], [4.001, 'poor']] as const) assert.equal(rate(lcp, METRICS.page_lcp), rating, `${lcp}`);
  assert.equal(worst(['good', 'poor', 'needs improvement']), 'poor');
  assert.equal(worst(['good', 'good']), 'good');
  assert.equal(worst([]), null);
});

test('every threshold is ordered, sourced and, if it is ours, explained', () => {
  for (const [id, m] of Object.entries(METRICS)) {
    assert.ok(m.good < m.poor, id);
    assert.match(m.source, /^https:\/\//, id);
    if (m.basis === 'own') assert.ok(m.why, id);
  }
});

test('CLS is the largest burst, not the total', () => {
  assert.equal(clsOf([]), 0);
  assert.equal(clsOf([{ t: 0, value: 0.1 }, { t: 500, value: 0.2 }, { t: 3000, value: 0.25 }]).toFixed(2), '0.30');
  const everyHalfSecond = Array.from({ length: 12 }, (_, i) => ({ t: i * 500, value: 0.01 }));
  assert.equal(clsOf(everyHalfSecond).toFixed(2), '0.10', 'a burst is capped at 5 s');
});

test('TBT counts only time over 50 ms, inside the window', () => {
  assert.equal(tbtOf([{ t: 100, duration: 250 }, { t: 500, duration: 50 }], 0, 1000), 200);
  assert.equal(tbtOf([{ t: 0, duration: 300 }], 200, 1000), 50, 'the part before FCP is dropped');
  assert.equal(tbtOf([{ t: 2000, duration: 300 }], 0, 1000), 0);
});

test('spread rounds seconds to 2 decimals and unitless values to 3', () => {
  assert.deepEqual(spread([1.234, 1.236, 1.238]), { median: 1.24, p75: 1.24, min: 1.23, max: 1.24, n: 3 });
  assert.equal(spread([0.1234], '').median, 0.123);
});

test('summary rates p75, names the cause and the owner, and skips what was not measured', () => {
  const r = summarise([1, 1, 1, 5, 5].map((query_time) => sample({ query_time, app_ttfb: 0.3 }, { query: query_time })));
  const query = r.metrics.find((m) => m.id === 'query_time')!;
  assert.equal(query.median, 1);
  assert.equal(query.p75, 5);
  assert.equal(query.rating, 'poor');
  assert.deepEqual(r.overall, { rating: 'poor', because: ['query_time'], by_owner: { tableau: 'good', app: null, both: 'poor' } });
  assert.deepEqual(r.metrics.map((m) => m.id), ['app_ttfb', 'query_time']);
  assert.match(table(r), /Query time +1\.00 +5\.00 +1\.00 +5\.00 +poor/);
  assert.equal(summarise([sample({ interaction_inp: 0.204 })]).metrics[0].rating, 'needs improvement', 'rated before it is rounded to 0.20');
});

test('query time covers the first view, not queries sent or finished after it', () => {
  assert.deepEqual(firstViewQueries([{ sent: 10, answered: 40 }, { sent: 45, answered: 90 }, { sent: 48 }], 50), { count: 1, sent: 10, answered: 40 });
  assert.deepEqual(firstViewQueries([{ sent: 12, answered: 45 }, { sent: 10, answered: 40 }], 50), { count: 2, sent: 10, answered: 45 });
  assert.equal(firstViewQueries([{ sent: 10, answered: 60 }], 50), null);
  assert.equal(firstViewQueries([], 50), null);
});

test('only calls that return rows count as queries', () => {
  for (const v of ['query-datasource', 'get-summary-data', 'get-summary-data-reader', 'get-underlying-table-data-reader', 'get-data-table-reader-page']) assert.ok(isQuery(v), v);
  for (const v of ['initialize', 'initialize-extension', 'get-all-data-sources', 'get-fonts']) assert.ok(!isQuery(v), v);
});

test('bad arguments are refused before anything is opened', async () => {
  const VIEW = ['--run', 'x', '--view-url', 'https://x.test/views/a/b'];
  for (const [args, reason] of [
    [[], /--run/],
    [['--run', 'x'], /--view-url/],
    [[...VIEW, '--samples', '0'], /--samples/],
    [[...VIEW, '--loop', '1'], /--loop/],
    [[...VIEW, '--click', 'a', '--select', 'b=c'], /not both/],
    [[...VIEW, '--select', 'Gender'], /--select needs/],
    [VIEW, /no run folder/],
  ] as [string[], RegExp][]) await assert.rejects(main(args), reason, args.join(' '));
  assert.deepEqual(parseSelect(' Pace = 4:43 = fastest'), { select: 'Pace', value: '4:43 = fastest' });
});

test('a click or a choice that changes nothing is told apart from one that changes the view', async () => {
  // A stand-in for the embed page and the app in it: one query, then two buttons, of which only Women does anything, a dropdown and a box to type in.
  const embed = `<iframe src="/hosted_external_content/app"></iframe><script>
    window.__vizReady = true;
    addEventListener('message', (e) => e.data.verbId && e.source.postMessage({ msgType: 'command-response', commandGuid: e.data.msgGuid }, '*'));</script>`;
  const app = `<html data-app-state="loading"><body><button>Men</button><button onclick="document.querySelector('p').textContent = '186 women'">Women</button><label>Runner <select onchange="if (this.value === 'Meb') document.querySelector('p').textContent = 'Meb, 2:09:08'"><option>All<option>None<option>Meb</select></label><input aria-label="Search"><p></p><script>
    addEventListener('message', () => { document.querySelector('p').textContent = '111 men'; document.documentElement.dataset.appState = 'ready'; });
    onload = () => parent.postMessage({ msgType: 'command', verbId: 'query-datasource', msgGuid: 'q1' }, '*');</script></body></html>`;
  const run = (action: Parameters<typeof measure>[1]['action']) => measure({ browser: browser(), close: async () => {} }, {
    width: 800, height: 600, timeoutMs: 20_000, action,
    prepare: (page) => page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes('hosted_external_content') ? app : embed })).then(() => {}),
  });
  await Promise.all([
    ...[{ click: 'Men' }, { select: 'Runner', value: 'None' }].map(async (action) => {
      const { idleClick, sample } = await run(action);
      assert.deepEqual([idleClick, sample.metrics.interaction_update], [true, undefined], JSON.stringify(action));
    }),
    ...[{ click: 'Women' }, { select: 'Runner', value: 'Meb' }].map(async (action) => {
      const { idleClick, sample } = await run(action);
      assert.ok(!idleClick && sample.metrics.interaction_update! > 0, JSON.stringify([action, sample]));
    }),
    // Not a dropdown, so it fails at once. An option that isn't there fails the same way, after 10 s.
    assert.rejects(run({ select: 'Search', value: 'Ryan' }), (err: any) => err.noControl && /choosing "Ryan" in "Search" failed/.test(err.message)),
  ]);
});

test('time to title: seen before the data when the page draws it first, and not mistaken for ready', async () => {
  // The stand-in for Tableau answers a query after 1.5 s.
  const embed = `<iframe src="/hosted_external_content/app"></iframe><script>
    window.__vizReady = true;
    addEventListener('message', (e) => e.data.verbId && setTimeout(() => e.source.postMessage({ msgType: 'command-response', commandGuid: e.data.msgGuid }, '*'), 1500));</script>`;
  const app = (first: string) => `<html data-app-state="loading"><body><main></main><script>
    const main = document.querySelector('main');
    addEventListener('message', () => { main.innerHTML = '<h1>Late boats</h1><p>40 ferries</p>'; document.documentElement.dataset.appState = 'ready'; });
    onload = () => { main.innerHTML = '${first}'; parent.postMessage({ msgType: 'command', verbId: 'query-datasource', msgGuid: 'q1' }, '*'); };</script></body></html>`;
  const load = async (first: string) => {
    const { sample: { metrics: m } } = await measure({ browser: browser(), close: async () => {} }, {
      width: 800, height: 600, timeoutMs: 20_000,
      prepare: (page) => page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes('hosted_external_content') ? app(first) : embed })).then(() => {}),
    });
    return { title: m.app_title!, drawn: m.data_ready! - m.tableau_load! };
  };
  const [blank, titled, hidden] = await Promise.all([load(''), load('<h1>Late boats</h1><p>Fetching the ferries</p>'), load('<h1 hidden>Late boats</h1>')]);
  assert.ok(titled.drawn - titled.title > 1, JSON.stringify(titled));
  for (const late of [blank, hidden]) assert.ok(late.title > 1.4 && Math.abs(late.drawn - late.title) < 0.5, JSON.stringify(late));
});
