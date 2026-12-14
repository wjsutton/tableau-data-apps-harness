// The in-page parts of the screenshot tool, run in chromium on small local pages. Nothing here talks to Tableau.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Browser, type Frame, type Page } from 'playwright';
import { recordErrors, runCheck, type Check } from '../tools/lib/checks.ts';
import { runStep } from '../tools/lib/embed-session.ts';
import { ariaTree, capturePhone, layoutWarnings, PHONE } from '../tools/lib/phone.ts';
import { readFiltersFile, runSteps } from '../tools/screenshot.ts';
import { tmpDir } from './helpers.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

async function open(html: string, options = {}): Promise<{ page: Page; app: Frame; errors: () => Promise<string[]> }> {
  const page = await (await browser.newContext(options)).newPage();
  const errorsIn = await recordErrors(page);
  await page.route('http://app.test/**', (r) => r.request().url().endsWith('.js') ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'text/html', body: `<!doctype html><html data-app-state="ready"><body>${html}` }));
  await page.goto('http://app.test/');
  return { page, app: page.mainFrame(), errors: () => errorsIn(page.mainFrame()) };
}
const ok = async (app: Frame, check: Check) => (await runCheck(app, check, 0)).ok;

test('filters.json: device, tap, hover, key and expect', () => {
  const f = path.join(tmpDir(), 'filters.json');
  const read = (...entries: object[]) => { fs.writeFileSync(f, JSON.stringify(entries)); return readFiltersFile(f); };
  const tap = { tap: 'Heatmap', at: [0.5, 0.2] };
  assert.deepEqual(read({ name: 'p', device: 'phone' }), [{ name: 'filter-p', steps: [], device: 'phone' }]);
  assert.deepEqual(read({ name: 'p', device: 'phone', steps: [tap] }), [{ name: 'filter-p', steps: [tap], device: 'phone' }]);
  assert.equal(read({ name: 'k', steps: [{ hover: 'x' }, { key: 'Enter' }, { expect: [{ text: 'a' }] }], expect: [{ focused: 'x' }] }).length, 1);
  assert.throws(() => read({ name: 'd', steps: [tap] }), /needs a touch screen/);
  assert.throws(() => read({ name: 'd', device: 'tablet' }), /can only be "phone"/);
  assert.throws(() => read({ name: 'd', device: 'phone', steps: [{ tap: 'x', at: [50, 20] }] }), /from 0 to 1/);
  assert.throws(() => read({ name: 'd', steps: [{ select: 'x', value: 'y', at: [0, 0] }] }), /steps/);
  assert.throws(() => read({ name: 'd' }), /steps/);
  assert.throws(() => read({ name: 'd', expect: [{ txt: 'a' }] }), /expect/);
  assert.throws(() => read({ name: 'd', expect: [] }), /expect/);
  assert.throws(() => read({ name: 'd', steps: [{ expect: [{ text: 'a', pressed: 'b' }] }] }), /steps/);
});

test('text checks see what a sighted user sees', async () => {
  const sr = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
  const { app } = await open(`
    <h1>Held <b>pace</b>,\n  mostly</h1><div>One</div><div>Two<br>Three</div>
    <div style="${sr}" aria-live="polite">Row 4 selected</div><div style="${sr};position:absolute"><p>Nested secret</p></div>
    <div hidden>Gone</div><div style="visibility:hidden">Unseen</div><div style="opacity:0">Faded</div>
    <div style="position:absolute;left:-9999px">Offscreen</div><div style="height:0;overflow:hidden">Collapsed</div>
    <div style="height:10px;overflow:hidden"><div role="tooltip" style="position:fixed;top:200px">Bib 12</div></div>
    <svg width="200" height="40"><title>Svg title</title><text x="5" y="20">Mile <tspan>20</tspan></text></svg>
    <div style="margin-top:3000px">Below the fold</div>`);
  for (const text of ['held pace, mostly', 'One Two Three', 'Bib 12', 'Mile 20', 'Below  the\nfold']) assert.ok(await ok(app, { text }), text);
  for (const text of ['Row 4 selected', 'Nested secret', 'Gone', 'Unseen', 'Faded', 'Offscreen', 'Collapsed', 'Svg title']) {
    assert.ok(!(await ok(app, { text })), text);
    assert.ok(await ok(app, { no_text: text }), text);
  }
  assert.ok(await ok(app, { announced: 'row 4' }));
  assert.ok(!(await ok(app, { announced: 'One' })));
  assert.match((await runCheck(app, { text: 'Mile 26' }, 0)).found, /closest text: "Mile 20/);
});

test('pressed, focused and key', async () => {
  const { app } = await open(`
    <button aria-pressed="true">Men</button><button role="tab" aria-selected="false">Splits</button><button>Plain</button>
    <label><input type="checkbox" checked>Elite</label><canvas aria-label="Heatmap of runners" tabindex="0"></canvas>`);
  assert.ok(await ok(app, { pressed: 'Men' }));
  assert.ok(!(await ok(app, { not_pressed: 'Men' })));
  assert.ok(await ok(app, { not_pressed: 'Splits' }));
  assert.ok(await ok(app, { pressed: 'Elite' }));
  for (const name of ['Plain', 'Missing']) {
    assert.ok(!(await ok(app, { pressed: name })), name);
    assert.ok(!(await ok(app, { not_pressed: name })), name);
  }
  await runStep(app, { key: 'Tab' });
  assert.ok(await ok(app, { focused: 'Men' }));
  const wrong = await runCheck(app, { focused: 'Heatmap' }, 0);
  assert.deepEqual([wrong.ok, wrong.found], [false, 'focus is on button "Men"']);
});

const PAD = `<canvas aria-label="Heatmap" width="200" height="1000"></canvas><p id="out">-</p><script>
  const c = document.querySelector('canvas');
  for (const t of ['pointerdown', 'pointermove']) c.addEventListener(t, (e) => { out.textContent = t + ' ' + e.pointerType + ' ' + Math.round(e.offsetX) + ',' + Math.round(e.offsetY); });
</script>`;

test('tap sends touch and hover moves the mouse, at a point in the canvas', async () => {
  const phone = await open(PAD, PHONE);
  await runStep(phone.app, { tap: 'Heatmap', at: [0.5, 0.9] });
  assert.ok(await ok(phone.app, { text: 'pointerdown touch 100,900' }), await phone.app.locator('#out').innerText());
  const desktop = await open(PAD);
  await runStep(desktop.app, { hover: 'Heatmap', at: [0.25, 0.1] });
  assert.ok(await ok(desktop.app, { text: 'pointermove mouse 50,100' }));
  await runStep(desktop.app, { click: 'Heatmap', at: [0.5, 0.2] });
  assert.ok(await ok(desktop.app, { text: 'pointerdown mouse 100,200' }));
  await runStep(desktop.app, { hover: 'Heatmap', at: [1, 1] });
  assert.ok(await ok(desktop.app, { text: 'pointermove mouse 199,999' }));
});

test('a step that fails is a failed check if the entry has checks, and stops the run if not', async () => {
  const { app } = await open('<button disabled>Pin</button>');
  app.page().setDefaultTimeout(500);
  const steps = [{ key: 'NoSuchKey' }, { expect: [{ text: 'Pin' }] }];
  const r = await runSteps(app, { name: 'pin', steps }, 500, 0);
  assert.deepEqual(r.map((c) => c.ok), [false, false]);
  assert.match(r[0].found, /could not do/);
  assert.match(r[1].found, /not run/);
  await assert.rejects(runSteps(app, { name: 'pin', steps: steps.slice(0, 1) }, 500, 0), /pin: could not do/);
});

test('errors in the app frame are recorded, other frames are ignored', async () => {
  const { page, errors } = await open(`<iframe srcdoc="<script>console.error('from tableau')</script>"></iframe>
    <script>console.error('bad', new Error('query')); Promise.reject(new Error('later')); setTimeout(() => { throw new Error('boom'); });</script>
    <script src="/hosted_external_content/model.js"></script>`);
  await page.waitForTimeout(200);
  const all = (await errors()).join('\n');
  assert.match(all, /console error: bad query/);
  assert.match(all, /unhandled rejection: later/);
  assert.match(all, /uncaught: .*boom/);
  assert.match(all, /Failed to load resource.* model\.js/);
  assert.doesNotMatch(all, /tableau/);
});

test('layout warnings: overflow, stuck content and small controls', async () => {
  const meta = '<meta name="viewport" content="width=device-width">';
  const bad = await open(`${meta}<style>html,body{height:100%;margin:0;overflow:hidden}</style><div class="strip" style="width:500px;height:900px">wide</div>
    <button style="width:20px;height:40px;padding:0">x</button>`, PHONE);
  const w = (await layoutWarnings(bad.app, 390)).join('\n');
  assert.match(w, /horizontal overflow: the app is 500px wide on a 390px screen \(reaches the edge: div\.strip "wide"\)/);
  assert.match(w, /cannot be scrolled to/);
  assert.match(w, /button "x" is 20 x 40/);
  const good = await open(`${meta}<button style="width:24px;height:24px;padding:0">x</button><p>See <a href="#">this</a> for more.</p>
    <label style="display:block;height:30px"><input type="checkbox">Elite</label><div style="overflow:auto"><div style="width:900px">table</div></div>`, PHONE);
  assert.deepEqual(await layoutWarnings(good.app, 390), []);
});

test('a phone shot is the whole app unless a taller screen changes the layout', async () => {
  const shots = async (css: string) => {
    const { page, app } = await open(`<meta name="viewport" content="width=device-width"><style>body{margin:0}tableau-viz{display:block}${css}</style><tableau-viz>viz</tableau-viz>`, PHONE);
    const now = await page.screenshot();
    return (await capturePhone(page, app, now)).map((b) => b.readUInt32BE(20)); // PNG height
  };
  assert.deepEqual(await shots('tableau-viz{height:2000px}'), [4000]);
  assert.equal((await shots('tableau-viz{height:250vh}')).length, 3);
});

test('the accessibility tree includes descriptions and unnamed canvas roles', async () => {
  const { app } = await open(`<p id="d" hidden>Slowest at mile 21.</p><canvas role="img" aria-label="Heatmap" aria-describedby="d"></canvas><canvas aria-label="Curve"></canvas>`);
  const tree = await ariaTree(app);
  assert.match(tree, /- img "Heatmap"/);
  assert.match(tree, /# img "Heatmap" is described by: Slowest at mile 21\./);
  assert.match(tree, /# canvas "Curve" has no role/);
});
