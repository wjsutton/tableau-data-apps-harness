import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clsOf, firstViewQueries, METRICS, percentile, rate, spread, summarise, tbtOf, worst, type Sample } from '../tools/lib/perf-metrics.ts';
import { chromium } from 'playwright';
import { isQuery, main, measure, parseSelect, table } from '../tools/perf.ts';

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

test('a value on the boundary gets the better rating', () => {
  const lcp = METRICS.page_lcp;
  assert.equal(rate(2.5, lcp), 'good');
  assert.equal(rate(2.501, lcp), 'needs improvement');
  assert.equal(rate(4, lcp), 'needs improvement');
  assert.equal(rate(4.001, lcp), 'poor');
});

test('every threshold is ordered, sourced and, if it is ours, explained', () => {
  for (const [id, m] of Object.entries(METRICS)) {
    assert.ok(m.good < m.poor, id);
    assert.match(m.source, /^https:\/\//, id);
    if (m.basis === 'own') assert.ok(m.why, id);
  }
});

test('overall is the worst rating', () => {
  assert.equal(worst(['good', 'poor', 'needs improvement']), 'poor');
  assert.equal(worst(['good', 'good']), 'good');
  assert.equal(worst([]), null);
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
});

test('rating uses the unrounded p75', () => {
  assert.equal(summarise([sample({ interaction_inp: 0.204 })]).metrics[0].rating, 'needs improvement'); // shows as 0.20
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
  await assert.rejects(main([]), /--run/);
  await assert.rejects(main(['--run', 'x']), /--view-url/);
  await assert.rejects(main(['--run', 'x', '--view-url', 'https://x.test/views/a/b', '--samples', '0']), /--samples/);
  await assert.rejects(main(['--run', 'x', '--view-url', 'https://x.test/views/a/b', '--loop', '1']), /--loop/);
  await assert.rejects(main(['--run', 'x', '--view-url', 'https://x.test/views/a/b', '--click', 'a', '--select', 'b=c']), /not both/);
  await assert.rejects(main(['--run', 'x', '--view-url', 'https://x.test/views/a/b', '--select', 'Gender']), /--select needs/);
  await assert.rejects(main(['--run', 'no-such-run', '--view-url', 'https://x.test/views/a/b']), /no run folder/);
});

test('a dropdown is named as label=option', () => {
  assert.deepEqual(parseSelect(' Pace = 4:43 = fastest'), { select: 'Pace', value: '4:43 = fastest' });
});

test('a click or a choice that changes nothing is told apart from one that changes the view', async () => {
  // A stand-in for the embed page and the app in it: one query, then two buttons, of which only Women does anything, and a dropdown.
  const embed = `<iframe src="/hosted_external_content/app"></iframe><script>
    window.__vizReady = true;
    addEventListener('message', (e) => e.data.verbId && e.source.postMessage({ msgType: 'command-response', commandGuid: e.data.msgGuid }, '*'));</script>`;
  const app = `<html data-app-state="loading"><body><button>Men</button><button onclick="document.querySelector('p').textContent = '186 women'">Women</button><label>Runner <select onchange="if (this.value === 'Meb') document.querySelector('p').textContent = 'Meb, 2:09:08'"><option>All<option>None<option>Meb</select></label><p></p><script>
    addEventListener('message', () => { document.querySelector('p').textContent = '111 men'; document.documentElement.dataset.appState = 'ready'; });
    onload = () => parent.postMessage({ msgType: 'command', verbId: 'query-datasource', msgGuid: 'q1' }, '*');</script></body></html>`;
  const browser = await chromium.launch();
  try {
    const run = (action: Parameters<typeof measure>[1]['action']) => measure({ browser, close: async () => {} }, {
      width: 800, height: 600, timeoutMs: 20_000, action,
      prepare: (page) => page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes('hosted_external_content') ? app : embed })).then(() => {}),
    });
    const men = await run({ click: 'Men' });
    assert.deepEqual([men.idleClick, men.sample.metrics.interaction_update], [true, undefined]);
    const women = await run({ click: 'Women' });
    assert.equal(women.idleClick, false);
    assert.ok(women.sample.metrics.interaction_update! > 0, JSON.stringify(women));
    const none = await run({ select: 'Runner', value: 'None' });
    assert.deepEqual([none.idleClick, none.sample.metrics.interaction_update], [true, undefined]);
    const meb = await run({ select: 'Runner', value: 'Meb' });
    assert.equal(meb.idleClick, false);
    assert.ok(meb.sample.metrics.interaction_update! > 0, JSON.stringify(meb));
    await assert.rejects(run({ select: 'Runner', value: 'Ryan' }), (err: any) => err.noControl && /choosing "Ryan" in "Runner" failed/.test(err.message));
  } finally {
    await browser.close();
  }
});
