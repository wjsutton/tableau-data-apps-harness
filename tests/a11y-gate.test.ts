import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { Audit, auditState, formatA11y, judgeChart } from '../tools/lib/gate/a11y.ts';
import type { ChartFacts, MarkGroup } from '../tools/lib/gate/a11y-page.ts';
import { colourBlindDistance, isScale } from '../tools/lib/gate/colours.ts';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

const FIXTURES = 'tests/fixtures/a11y';
const fixture = (name: string) => fs.readFileSync(path.join(FIXTURES, `${name}.html`), 'utf8');

async function open(html: string) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(NAME_SHIM);
  await page.route('http://app.local/**', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('http://app.local/');
  return page;
}
async function audit(html: string): Promise<Audit> {
  const page = await open(html);
  const a = new Audit();
  await a.check(page, 'full', { reflow: true, settleMs: 0 });
  await page.context().close();
  return a;
}
const lines = (a: Audit) => formatA11y(a.blocking, a.feedback);

test('the clean app passes, with only its declared context marks and its heat map mentioned', async () => {
  const a = await audit(fixture('clean'));
  assert.deepEqual(a.blocking, [], lines(a));
  assert.deepEqual(a.feedback.map((i) => i.measured.split(':')[0]).sort(), ['mark under 3', 'the pale end of a colour scale'], lines(a));
});

// PRD A14: each planted bug is caught, and nothing else is.
const BUGS: [string, 'blocking' | 'feedback', RegExp][] = [
  ['low-contrast-marks', 'blocking', /^- rect\.bar in svg: 1\.4\.11 contrast of marks: 4 x mark: #cfe3f5 on #ffffff is 1\.3\d:1, needs 3:1\. .*\[full, full at 390px\]$/m],
  ['unlabelled-svg', 'blocking', /^- svg: 1\.1\.1 chart name: the chart has no name\. .*\n- svg: 1\.1\.1 text alternative: /m],
  ['small-checkbox', 'blocking', /^- input#zero: 2\.5\.8 target size: [\d.]+ x 16 px, needs 24 x 24\. /m],
  ['canvas', 'blocking', /^- canvas: 1\.1\.1 chart name: the chart has no name \(a canvas shows a screen reader nothing\)/m],
  ['colour-only-legend', 'feedback', /1\.4\.1 use of colour: nothing but colour says what #\w+, #\w+, #\w+ mean\. /],
];
for (const [name, where, want] of BUGS) {
  test(`planted bug: ${name}`, async () => {
    const a = await audit(fixture(name));
    assert.match(lines(a), want);
    const rules = new Set(a.issues.map((i) => i.rule.split(' ')[0]));
    assert.equal(rules.size, 1, lines(a));
    assert.equal(a.passed, where === 'feedback');
  });
}
test('bars must be as long as their numbers say: from zero, upright, sideways, or both ways from an average', async () => {
  const bar = (x: number, y: number, w: number, h: number, v?: number | string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1f4e79" ${v === undefined ? '' : `data-bar-value="${v}"`}/>`;
  const judged = async (inner: string) => (await audit(CHART(inner))).issues.filter((i) => i.rule === 'bars from zero');
  const upright = (floor: number, ...paces: number[]) => paces.map((p, i) => bar(10 + i * 40, 120 - ((p - floor) / (350 - floor)) * 100, 30, ((p - floor) / (350 - floor)) * 100, p)).join('');
  assert.deepEqual(await judged(upright(0, 283, 300, 350)), []);
  const [cut] = await judged(upright(275, 283, 300, 350)); // loop 01 of the v1.1.0 test run, scored 59 for it
  assert.ok(cut.blocks);
  assert.match(cut.measured, /^350 is 100 px long and 283 is 11 px long, but should be 81 px$/);
  assert.deepEqual(await judged(bar(10, 10, 100, 20, 10) + bar(10, 40, 50, 20, 5) + bar(10, 70, 2, 20, 0)), [], 'sideways, and a sliver for zero');
  assert.deepEqual(await judged(bar(10, 20, 20, 50, 10) + bar(40, 70, 20, 25, -5) + bar(70, 45, 20, 25, 5)), [], 'above and below an average');
  const [bare] = await judged(bar(10, 20, 20, 100) + bar(40, 70, 20, 50) + bar(70, 90, 20, 30));
  assert.equal(bare.blocks, false);
  assert.match(bare.measured, /^3 x bar with no data-bar-value/);
  assert.deepEqual(await judged(bar(10, 20, 30, 30, 1) + bar(40, 20, 30, 30, 9) + bar(70, 20, 30, 30, 4)), [], 'cells of a heat map');
  assert.deepEqual(await judged(bar(10, 60, 30, 60, 60) + bar(10, 20, 30, 40, 40) + bar(50, 90, 30, 30, 30)), [], 'stacked');
});

test('a canvas chart says what it could not check', async () => {
  assert.deepEqual([...(await audit(fixture('canvas'))).unread], ['canvas: contrast and colours inside a canvas']);
});

const PAGE = (body: string) => `<!doctype html><html lang="en"><head><title>t</title><meta name="viewport" content="width=device-width"><style>body,figure{margin:0}body{background:#fff;color:#222}</style></head><body><main>${body}</main></body></html>`;
const CHART = (inner: string, attrs = '') => PAGE(`<figure aria-label="Pace"><svg width="300" height="150" viewBox="0 0 300 150" ${attrs}>${inner}</svg><table>${'<tr><td>1</td><td>2</td></tr>'.repeat(3)}</table></figure>`);
const THREE = '<rect x="10" y="10" width="40" height="100" fill="#1f4e79"/><rect x="60" y="10" width="40" height="100" fill="#1f4e79"/><rect x="110" y="10" width="40" height="100" fill="#1f4e79"/>';
const issues = async (html: string) => (await audit(html)).blocking.map((i) => `${i.element}: ${i.measured}`);

test("axe's own rules block, and say what was measured", async () => {
  const a = await audit(PAGE('<p style="color:#999">Faint words</p><button style="width:30px;height:30px"></button>'));
  assert.match(lines(a), /p "Faint words": color-contrast \(1\.4\.3\): #999999 on #ffffff is 2\.84:1, needs 4\.5:1\. Use a darker text colour\./);
  assert.match(lines(a), /button: button-name \(4\.1\.2\): /);
});

test('text in a chart is judged by its fill, its size on screen and the mark behind it', async () => {
  const text = (fill: string, x: number, size = 14, more = '') => `<text x="${x}" y="60" font-size="${size}" fill="${fill}" ${more}>ab</text>`;
  assert.deepEqual(await issues(CHART(THREE + text('#ffffff', 20) + text('#222', 200))), []);
  assert.match((await issues(CHART(THREE + text('#ffffff', 200))))[0], /^text in svg in|^text in svg: label: #ffffff on #ffffff is 1:1, needs 4\.5:1/);
  assert.match((await issues(CHART(THREE + text('#222', 20))))[0], /label: #222222 on #1f4e79 is 1\.\d+:1/);
  assert.match((await issues(CHART(THREE + text('#888', 200))))[0], /#888888 on #ffffff is 3\.54:1, needs 4\.5:1/);
  assert.deepEqual(await issues(CHART(THREE + text('#888', 200, 26))), [], 'large text needs 3:1');
  assert.equal((await issues(CHART(THREE + text('#888', 200, 26), 'style="width:150px;height:75px"'))).length, 1, 'the chart is drawn at half size, so the text is small');
  assert.deepEqual(await issues(CHART(THREE + text('#ffffff', 200, 14, 'stroke="#222" stroke-width="3" paint-order="stroke"'))), [], 'a halo');
});

test('a mark passes on its fill or its outline, against the page behind it; gridlines and axes are left out', async () => {
  const dot = (attrs: string) => CHART(`${THREE}<circle cx="200" cy="60" r="8" ${attrs}/>`);
  assert.equal((await issues(dot('fill="#eee"'))).length, 1);
  assert.deepEqual(await issues(dot('fill="#eee" stroke="#333"')), []);
  assert.equal((await issues(dot('fill="#333" opacity="0.2"'))).length, 1, 'faded');
  assert.deepEqual(await issues(CHART(`${THREE}<circle cx="30" cy="60" r="5" fill="#fff"/>`)), [], 'a white dot on a dark bar');
  assert.deepEqual(await issues(CHART(`<rect width="300" height="150" fill="#111"/>${THREE.replaceAll('#1f4e79', '#eee')}`)), [], 'a dark plot area');
  assert.equal((await issues(CHART(`<rect width="300" height="150" fill="#111"/>${THREE}`))).length, 1);
  assert.deepEqual(await issues(CHART(`${THREE}<line x1="0" x2="300" y1="50" y2="50" stroke="#eee"/><g class="x axis"><path d="M0 140H120" stroke="#ddd"/></g>`)), []);
});

test('faded marks need a reason to count as context, and the reason is reported', async () => {
  const faded = (attr: string) => audit(CHART(`${THREE}<path ${attr} d="M10 20L290 90" stroke="#ddd" fill="none"/>`));
  assert.equal((await faded('data-a11y-context=""')).passed, false);
  const told = await faded('data-a11y-context="all other runners"');
  assert.equal(told.passed, true);
  assert.match(told.feedback[0].measured, /marked as context: "all other runners"/);
});

test('a chart needs a name and a text alternative, in any of the usual ways', async () => {
  const summary = '<p id="s">Men slowed by 21 seconds a mile after halfway, women by 22.</p>';
  const svg = (attrs: string, inner = '') => `<svg width="300" height="150" ${attrs}>${inner}${THREE}</svg>`;
  const named = 'role="img" aria-label="Pace"';
  const rules = async (body: string) => (await audit(PAGE(body))).blocking.map((i) => i.rule);
  for (const ok of [
    svg(`${named} aria-describedby="s"`) + summary,
    svg('', '<title>Pace</title><desc>Men slowed by 21 seconds a mile after halfway, women by 22.</desc>'),
    `<div ${named} aria-describedby="s">${svg('')}</div>${summary}`,
    `<section>${svg(named)}<details><summary style="min-height:30px">Data</summary><table><tr><th>a</th></tr><tr><td>1</td></tr></table></details></section>`,
    `<section>${svg('aria-hidden="true"')}<table><tr><th>a</th></tr><tr><td>1</td></tr></table></section>`,
    `<table><tr><td>Meb</td><td>${svg('').replace('300', '200')}</td></tr></table>`,
  ]) assert.deepEqual(await rules(ok), [], ok);
  assert.deepEqual(await rules(svg(named)), ['1.1.1 text alternative']);
  assert.deepEqual(await rules(svg(`${named} aria-describedby="gone"`) + summary), ['1.1.1 text alternative'], 'the id does not exist');
  assert.deepEqual(await rules(`<svg width="24" height="24">${THREE}</svg>`), [], 'an icon');
});

test('bars made of HTML boxes count as a chart', async () => {
  const bars = (colour: string, value: (i: number) => string) => PAGE(`<div style="width:300px">${[1, 2, 3, 4, 5, 6].map((i) => `<div>${value(i)}<div class="b" style="height:12px;width:${i * 40}px;background:${colour}"></div></div>`).join('')}</div>`);
  const bare = await audit(bars('#eee', () => ''));
  assert.deepEqual(bare.blocking.map((i) => i.rule).sort(), ['1.1.1 chart name', '1.1.1 text alternative', '1.4.11 contrast of marks']);
  assert.deepEqual((await audit(bars('#1f4e79', (i) => `Group ${i}: ${i * 40}`))).blocking.map((i) => i.rule), ['1.1.1 chart name']);
});

test('at 320 px the page may not scroll sideways, and a box that does needs a name', async () => {
  const wide = '<div style="width:700px">wide</div>';
  assert.match((await issues(PAGE(wide)))[0], /^the page: scrolls sideways at 320 px: it is 70\dpx wide, out to div/);
  assert.match((await issues(PAGE(`<div class="box" tabindex="0" style="overflow-x:auto">${wide}</div>`)))[0], /^div\.box: scrolls sideways at 320 px with no name/);
  assert.deepEqual(await issues(PAGE(`<div role="region" aria-label="Splits" tabindex="0" style="overflow-x:auto">${wide}</div>`)), []);
});

test('a small tappable mark is feedback, as its place is the data; other small targets block', async () => {
  const a = await audit(CHART(`${THREE}<circle role="button" aria-label="Meb" tabindex="0" cx="200" cy="60" r="5" fill="#333"/>`));
  assert.deepEqual([a.passed, a.feedback.map((i) => i.rule)], [true, ['2.5.8 target size']], lines(a));
});

test('an issue is listed once, with the states it was seen in', async () => {
  const page = await open(PAGE('<p style="color:#999">1 runner</p>'));
  const a = new Audit();
  await a.check(page, 'full', { settleMs: 0 });
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.evaluate(() => { document.querySelector('p')!.textContent = '2 runners'; });
  await a.check(page, 'filter-men', { phone: true });
  await page.context().close();
  assert.deepEqual(a.issues.map((i) => i.states), [['full', 'full at 390px', 'filter-men']]);
  assert.match(lines(a), /\[full, full at 390px and 1 more\]/);
});

test('a long table is sampled for axe, and left as it was', async () => {
  const rows = Array.from({ length: 400 }, (_, i) => `<tr><td style="color:#999">${i}</td></tr>`).join('');
  const page = await open(PAGE(`<table>${rows}</table>`));
  const found = await auditState(page, page.mainFrame());
  assert.deepEqual(found.map((f) => f.rule), ['color-contrast (1.4.3)']);
  assert.equal(await page.locator('[data-a11y-gate-skip]').count(), 0);
  await page.context().close();
});

test("inside Tableau, only the app's own frame is judged, through the web component and both iframes", async () => {
  const page = await open('');
  const bad = PAGE('<p style="color:#999">Faint</p>');
  await page.route('http://app.local/app', (r) => r.fulfill({ contentType: 'text/html', body: bad }));
  await page.route('http://app.local/viz', (r) => r.fulfill({ contentType: 'text/html', body: `<button></button><iframe src="http://app.local/app" width="600" height="400"></iframe>` }));
  await page.route('http://app.local/host', (r) => r.fulfill({ contentType: 'text/html', body: `<img src="x"><tableau-viz></tableau-viz><script>
    document.querySelector('tableau-viz').attachShadow({ mode: 'open' }).innerHTML = '<iframe src="http://app.local/viz" width="800" height="600"></iframe>';</script>` }));
  await page.goto('http://app.local/host');
  await page.waitForFunction(() => document.querySelector('tableau-viz')?.shadowRoot?.querySelector('iframe')?.contentDocument?.querySelector('iframe')?.contentDocument?.querySelector('p'));
  const app = page.frames().find((f) => f.url().endsWith('/app'))!;
  assert.deepEqual((await auditState(page, app)).map((f) => [f.element, f.rule]), [['p "Faint"', 'color-contrast (1.4.3)']]);
  await page.context().close();
});

test('a scale is a run of one or two hues from light to dark; categories are not', () => {
  assert.ok(isScale(['#f7fbff', '#c6dbef', '#6baed6', '#2171b5', '#08306b']));
  assert.ok(isScale(['#b2182b', '#ef8a62', '#fddbc7', '#d1e5f0', '#67a9cf', '#2166ac']));
  assert.ok(isScale(['#111111', '#555555', '#999999', '#dddddd']));
  assert.ok(!isScale(['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728']));
  assert.ok(!isScale(['#eeeeee', '#0c2338', '#b5252d']));
});

test('colours that look alike to red-green colour-blind people are named; a safe palette is not', () => {
  const near = (a: string, b: string) => colourBlindDistance(a, b).distance;
  assert.ok(near('#b2912f', '#8c9a2b') < 7);
  assert.ok(near('#c0392b', '#4a7a1e') < near('#c0392b', '#1f4e79'));
  const okabeIto = ['#E69F00', '#56B4E9', '#009E73', '#0072B2', '#D55E00', '#CC79A7', '#000000'];
  for (const [i, a] of okabeIto.entries()) for (const b of okabeIto.slice(i + 1)) assert.ok(near(a, b) > 7, `${a} ${b} ${near(a, b)}`);
  const mark = (colour: string): MarkGroup => ({ family: 'path', colour, ratio: 5, background: '#ffffff', count: 1, context: null });
  const chart: ChartFacts = { element: 'svg', kind: 'svg', named: true, alternative: true, marks: ['#b2912f', '#8c9a2b'].map(mark), text: [], unlabelled: [], unread: [] };
  assert.match(judgeChart(chart)[0].measured, /^#b2912f and #8c9a2b look alike with (deuter|prot)anopia \(\d apart, want 7\)$/);
});
