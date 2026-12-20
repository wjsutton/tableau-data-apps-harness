// The Accessibility Gate's checks, run in chromium on small pages: what each reports, and what it lets pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { Audit, auditState, formatA11y, judgeChart } from '../tools/lib/gate/a11y.ts';
import type { ChartFacts, MarkGroup } from '../tools/lib/gate/a11y-page.ts';
import { colourBlindDistance, isScale } from '../tools/lib/gate/colours.ts';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';
import { useBrowser } from './helpers.ts';

const browser = useBrowser();

async function open(html: string) {
  const context = await browser().newContext({ viewport: { width: 1200, height: 900 } });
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
const fixture = (name: string) => audit(fs.readFileSync(`tests/fixtures/a11y/${name}.html`, 'utf8'));
const lines = (a: Audit) => formatA11y(a.blocking, a.feedback);

/** Audits every page at once. Each must give exactly the issues its row names, in order: none, if it names none. */
async function finds(...rows: [what: string, html: string, ...issues: RegExp[]][]) {
  await Promise.all(rows.map(async ([what, html, ...want]) => {
    const found = (await audit(html)).issues.map((i) => `${i.blocks ? '' : 'feedback: '}${i.element}: ${i.rule}: ${i.measured}`);
    assert.equal(found.length, want.length, `${what}: found ${JSON.stringify(found)}`);
    want.forEach((w, i) => assert.match(found[i], w, what));
  }));
}

test('the clean app passes, with only its declared context marks and its heat map mentioned', async () => {
  const a = await fixture('clean');
  assert.deepEqual(a.blocking, [], lines(a));
  assert.deepEqual(a.feedback.map((i) => i.measured.split(':')[0]).sort(), ['mark under 3', 'the pale end of a colour scale'], lines(a));
});

test('each planted bug is caught, and nothing else is', async () => { // PRD A14
  const bugs: [name: string, passes: boolean, says: RegExp, unread?: string][] = [
    ['low-contrast-marks', false, /^- rect\.bar in svg: 1\.4\.11 contrast of marks: 4 x mark: #cfe3f5 on #ffffff is 1\.3\d:1, needs 3:1\. .*\[full, full at 390px\]$/m],
    ['unlabelled-svg', false, /^- svg: 1\.1\.1 chart name: the chart has no name\. .*\n- svg: 1\.1\.1 text alternative: /m],
    ['small-checkbox', false, /^- input#zero: 2\.5\.8 target size: [\d.]+ x 16 px, needs 24 x 24\. /m],
    ['canvas', false, /^- canvas: 1\.1\.1 chart name: the chart has no name \(a canvas shows a screen reader nothing\)/m, 'canvas: contrast and colours inside a canvas'],
    ['colour-only-legend', true, /1\.4\.1 use of colour: nothing but colour says what #\w+, #\w+, #\w+ mean\. /],
  ];
  await Promise.all(bugs.map(async ([name, passes, says, unread]) => {
    const a = await fixture(name);
    assert.match(lines(a), says, name);
    assert.equal(new Set(a.issues.map((i) => i.rule.split(' ')[0])).size, 1, `${name}: ${lines(a)}`);
    assert.equal(a.passed, passes, name);
    if (unread) assert.deepEqual([...a.unread], [unread], `${name}: what it could not check`);
  }));
});

const PAGE = (body: string) => `<!doctype html><html lang="en"><head><title>t</title><meta name="viewport" content="width=device-width"><style>body,figure{margin:0}body{background:#fff;color:#222}</style></head><body><main>${body}</main></body></html>`;
const CHART = (inner: string, attrs = '') => PAGE(`<figure aria-label="Pace"><svg width="300" height="150" viewBox="0 0 300 150" ${attrs}>${inner}</svg><table>${'<tr><td>1</td><td>2</td></tr>'.repeat(3)}</table></figure>`);
const THREE = [10, 60, 110].map((x) => `<path d="M${x} 10h40v100h-40z" fill="#1f4e79"/>`).join(''); // not <rect>, which would count as bars

test('bars must be as long as their numbers say: from zero, upright, sideways, or both ways from an average', async () => {
  const bar = (x: number, y: number, w: number, h: number, v?: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1f4e79" ${v === undefined ? '' : `data-bar-value="${v}"`}/>`;
  const upright = (floor: number) => [283, 300, 350].map((v, i) => ({ v, x: 10 + i * 40, h: ((v - floor) / (350 - floor)) * 100 })).map(({ v, x, h }) => bar(x, 120 - h, 30, h, v)).join('');
  await finds(
    ['from zero', CHART(upright(0))],
    ['cut off at 275', CHART(upright(275)), /^rect in svg: bars from zero: 350 is 100 px long and 283 is 11 px long, but should be 81 px$/], // loop 01 of the v1.1.0 test run, scored 59 for it
    ['sideways, and a sliver for zero', CHART(bar(10, 10, 100, 20, 10) + bar(10, 40, 50, 20, 5) + bar(10, 70, 2, 20, 0))],
    ['above and below an average', CHART(bar(10, 20, 20, 50, 10) + bar(40, 70, 20, 25, -5) + bar(70, 45, 20, 25, 5))],
    ['no numbers to compare', CHART(bar(10, 20, 20, 100) + bar(40, 70, 20, 50) + bar(70, 90, 20, 30)), /^feedback: rect in svg: bars from zero: 3 x bar with no data-bar-value/],
    ['cells of a heat map', CHART(bar(10, 20, 30, 30, 1) + bar(40, 20, 30, 30, 9) + bar(70, 20, 30, 30, 4))],
    ['stacked', CHART(bar(10, 60, 30, 60, 60) + bar(10, 20, 30, 40, 40) + bar(50, 90, 30, 30, 30))],
  );
});

test("axe's own rules block, and say what was measured", async () => {
  const a = await audit(PAGE('<p style="color:#999">Faint words</p><button style="width:30px;height:30px"></button>'));
  assert.match(lines(a), /p "Faint words": color-contrast \(1\.4\.3\): #999999 on #ffffff is 2\.84:1, needs 4\.5:1\. Use a darker text colour\./);
  assert.match(lines(a), /button: button-name \(4\.1\.2\): /);
});

test('text in a chart is judged by its fill, its size on screen and the mark behind it', async () => {
  const text = (fill: string, x: number, size = 14, more = '') => `${THREE}<text x="${x}" y="60" font-size="${size}" fill="${fill}" ${more}>ab</text>`; // x 20 is on a bar, 200 on the page
  await finds(
    ['white on a dark bar', CHART(text('#ffffff', 20))],
    ['dark on the page', CHART(text('#222', 200))],
    ['white on the page', CHART(text('#ffffff', 200)), /label: #ffffff on #ffffff is 1:1, needs 4\.5:1/],
    ['dark on a dark bar', CHART(text('#222', 20)), /label: #222222 on #1f4e79 is 1\.\d+:1/],
    ['grey', CHART(text('#888', 200)), /#888888 on #ffffff is 3\.54:1, needs 4\.5:1/],
    ['large grey text needs 3:1', CHART(text('#888', 200, 26))],
    ['the chart is drawn at half size, so the text is small', CHART(text('#888', 200, 26), 'style="width:150px;height:75px"'), /#888888 on #ffffff is 3\.54:1, needs 4\.5:1/],
    ['a halo', CHART(text('#ffffff', 200, 14, 'stroke="#222" stroke-width="3" paint-order="stroke"'))],
  );
});

test('a mark passes on its fill or its outline, against what is behind it; gridlines, axes and declared context are left out', async () => {
  const dot = (attrs: string) => CHART(`${THREE}<circle cx="200" cy="60" r="8" ${attrs}/>`);
  const faded = (why: string) => CHART(`${THREE}<path data-a11y-context="${why}" d="M10 20L290 90" stroke="#ddd" fill="none"/>`);
  const DARK = '<rect width="300" height="150" fill="#111"/>';
  await finds(
    ['pale', dot('fill="#eee"'), /contrast of marks: mark: #eeeeee on #ffffff is 1\.1\d:1, needs 3:1/],
    ['pale with a dark outline', dot('fill="#eee" stroke="#333"')],
    ['see-through', dot('fill="#333" opacity="0.2"'), /contrast of marks/],
    ['a white dot on a dark bar', CHART(`${THREE}<circle cx="30" cy="60" r="5" fill="#fff"/>`)],
    ['pale on a dark plot area', CHART(DARK + THREE.replaceAll('#1f4e79', '#eee'))],
    ['dark on a dark plot area', CHART(DARK + THREE), /contrast of marks: 3 x mark: #1f4e79 on #111111/],
    ['a gridline and an axis', CHART(`${THREE}<line x1="0" x2="300" y1="50" y2="50" stroke="#eee"/><g class="x axis"><path d="M0 140H120" stroke="#ddd"/></g>`)],
    ['context with no reason', faded(''), /contrast of marks: mark: #dddddd on #ffffff/, /^feedback: .*use of colour/],
    ['context with a reason, which is reported', faded('all other runners'), /^feedback: .*marked as context: "all other runners"/],
  );
});

test('a chart needs a name and a text alternative, in any of the usual ways', async () => {
  const summary = '<p id="s">Men slowed by 21 seconds a mile after halfway, women by 22.</p>';
  const table = '<table><tr><th>a</th></tr><tr><td>1</td></tr></table>';
  const svg = (attrs: string, inner = '') => `<svg width="300" height="150" ${attrs}>${inner}${THREE}</svg>`;
  const named = 'role="img" aria-label="Pace"';
  const bars = (colour: string, value: (i: number) => string) => `<div style="width:300px">${[1, 2, 3, 4, 5, 6].map((i) => `<div>${value(i)}<div class="b" style="height:12px;width:${i * 40}px;background:${colour}"></div></div>`).join('')}</div>`;
  await finds(
    ['described by a summary', PAGE(svg(`${named} aria-describedby="s"`) + summary)],
    ['title and desc', PAGE(svg('', '<title>Pace</title><desc>Men slowed by 21 seconds a mile after halfway, women by 22.</desc>'))],
    ['named and described on the box around it', PAGE(`<div ${named} aria-describedby="s">${svg('')}</div>${summary}`)],
    ['a data table in the same section', PAGE(`<section>${svg(named)}<details><summary style="min-height:30px">Data</summary>${table}</details></section>`)],
    ['hidden, next to its table', PAGE(`<section>${svg('aria-hidden="true"')}${table}</section>`)],
    ['inside a table', PAGE(`<table><tr><td>Meb</td><td>${svg('').replace('300', '200')}</td></tr></table>`)],
    ['an icon', PAGE(`<svg width="24" height="24">${THREE}</svg>`)],
    ['only a name', PAGE(svg(named)), /1\.1\.1 text alternative/],
    ['described by an id that does not exist', PAGE(svg(`${named} aria-describedby="gone"`) + summary), /1\.1\.1 text alternative/],
    ['bars made of HTML boxes', PAGE(bars('#eee', () => '')), /1\.1\.1 chart name/, /1\.1\.1 text alternative/, /1\.4\.11 contrast of marks/],
    ['HTML bars with their numbers in words', PAGE(bars('#1f4e79', (i) => `Group ${i}: ${i * 40}`)), /1\.1\.1 chart name/],
  );
});

test('at 320 px the page may not scroll sideways, and a box that does needs a name; a small tappable mark is only feedback', async () => {
  const wide = '<div style="width:700px">wide</div>';
  await finds(
    ['the page', PAGE(wide), /^the page: 1\.4\.10 reflow: scrolls sideways at 320 px: it is 70\dpx wide, out to div/],
    ['a box', PAGE(`<div class="box" tabindex="0" style="overflow-x:auto">${wide}</div>`), /^div\.box: 1\.4\.10 reflow: scrolls sideways at 320 px with no name/],
    ['a box with a name', PAGE(`<div role="region" aria-label="Splits" tabindex="0" style="overflow-x:auto">${wide}</div>`)],
    ['a small tappable mark, whose place is the data', CHART(`${THREE}<circle role="button" aria-label="Meb" tabindex="0" cx="200" cy="60" r="5" fill="#333"/>`), /^feedback: .*2\.5\.8 target size/],
  );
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
