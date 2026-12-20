// The in-page parts of the screenshot tool, run in chromium on small local pages. Nothing here talks to Tableau.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Browser, type Frame, type Page } from 'playwright';
import { numbersAreFacts, recordErrors, runCheck, type Check } from '../tools/lib/checks.ts';
import { APP_PATH, runStep, type EmbedSession } from '../tools/lib/embed-session.ts';
import type { Fact } from '../tools/lib/facts.ts';
import { ariaTree, capturePhone, fitHeight, layoutWarnings, PHONE, trimTree } from '../tools/lib/phone.ts';
import { main, readFiltersFile, runSteps, sharesLoad, shotHeight } from '../tools/screenshot.ts';
import { tmpDir } from './helpers.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

async function open(html: string, options = {}): Promise<{ page: Page; app: Frame; errors: () => Promise<string[]> }> {
  const page = await (await browser.newContext(options)).newPage();
  const errorsIn = await recordErrors(page, APP_PATH);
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
  const expect = [{ text: 'a' }];
  assert.deepEqual(read({ name: 'p', device: 'phone', steps: [tap], expect }), [{ name: 'filter-p', steps: [tap], device: 'phone', expect }]);
  assert.equal(read({ name: 'p', steps: [{ click: 'x' }, { expect }] }).length, 1);
  for (const unchecked of [{ name: 'p', steps: [{ click: 'x' }] }, { name: 'p', device: 'phone', steps: [tap] }])
    assert.throws(() => read(unchecked), /entry 0 \(p\) has steps but no check.*"expect"/);
  assert.equal(read({ name: 'k', steps: [{ hover: 'x' }, { key: 'Enter' }, { expect: [{ text: 'a' }] }], expect: [{ focused: 'x' }, { in_view: 'x' }] }).length, 1);
  assert.throws(() => read({ name: 'd', steps: [tap] }), /needs a touch screen/);
  assert.throws(() => read({ name: 'd', device: 'tablet' }), /can only be "phone"/);
  assert.throws(() => read({ name: 'd', device: 'phone', steps: [{ tap: 'x', at: [50, 20] }] }), /from 0 to 1/);
  assert.throws(() => read({ name: 'd', steps: [{ select: 'x', value: 'y', at: [0, 0] }] }), /steps/);
  assert.throws(() => read({ name: 'd' }), /steps/);
  assert.throws(() => read({ name: 'd', expect: [{ txt: 'a' }] }), /expect.*in_view/);
  assert.throws(() => read({ name: 'd', expect: [] }), /expect/);
  assert.equal(read({ name: 'n', expect: [{ number: 7748, unit: 'seconds' }, { number: 0 }, { number: 1, unit: null }] }).length, 1);
  assert.equal(read({ name: 'v', expect: [{ value: 'Gender', is: 'Men' }] }).length, 1);
  for (const bad of [{ value: 'Gender' }, { is: 'Men' }, { value: 'Gender', is: '' }, { value: 'Gender', is: 'Men', text: 'a' }])
    assert.throws(() => read({ name: 'd', expect: [bad] }), /"value": <dropdown>, "is": <option>/, JSON.stringify(bad));
  for (const bad of [{ number: '7748' }, { number: 1, unit: 2 }, { unit: 'seconds' }, { number: 1, text: 'a' }])
    assert.throws(() => read({ name: 'd', expect: [bad] }), /"number": 7748, "unit": "seconds"/, JSON.stringify(bad));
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

test('number checks take any usual form, and say what was closest', async () => {
  const { app } = await open(`<p>Won in <b>2:09</b>:08, <b>12</b><small>%</small> faster</p><p><span>Men</span><span style="margin-left:6px">111</span></p>
    <svg width="200" height="40"><text x="5" y="20">4:56</text></svg><div hidden>186 women</div>`);
  for (const check of [{ number: 7748, unit: 'seconds' }, { number: 0.12, unit: '%' }, { number: 111, unit: 'runners' }, { number: 296, unit: 'seconds' }]) {
    const r = await runCheck(app, check, 0);
    assert.ok(r.ok, r.found);
  }
  const wrong = await runCheck(app, { number: 7749, unit: 'seconds' }, 0);
  assert.deepEqual([wrong.ok, wrong.found], [false, 'closest number: 2:09:08 in "Won in 2:09:08, 12% faster Men 111"']);
  assert.ok(!(await ok(app, { number: 186 })), 'hidden');
  assert.match((await runCheck((await open('<p>None</p>')).app, { number: 1 }, 0)).found, /no numbers on screen/);
});

const fact = (claim: string, value: number | string, unit: string | null = null, caveat: string | null = null): Fact => ({ id: 'F1', kind: 'insight', claim, value, unit, check: null, caveat });
const FACTS = [fact('Meb Keflezighi won', 7748, 'seconds'), fact('26 of 111 men did not finish', 0.234, '%'), fact('34 of 186 women did not finish', 34, 'runners', 'The last split is 0.2 miles'), fact('The race was on', '2012-01-14')];
const PROFILE = '# Profile\n\n297 runners over 26.2 miles.\n\n1. **Of 237 finishers**, 10 ran miles 14–26 faster than miles 1–13; 227 ran slower.\n5. More\n';

test('numbers on the first screen: the marathon app\'s wrong headline is caught, though its footer is right', async () => {
  const page = (counts: string) => open(`<h1>2012 Olympic Marathon Trials</h1>
    <p>Of the 237 runners who completed all 26.2 miles, only 10 ran miles 14–26 faster than miles 1–13 — 227 slowed down. (${counts})</p>
    <p>Won in 2:09:08. 23% of men stopped. The last 0.2 miles count.</p><footer>297 runners (111 men, 186 women)</footer>`);
  const right = await numbersAreFacts((await page('111 men and 186 women started; 26 men and 34 women did not finish.')).app, FACTS, PROFILE);
  assert.deepEqual(right, { check: { numbers_are_facts: true }, ok: true, found: '19 numbers, all known' });
  const { app } = await page('2708 men and 4607 women started; 413 men and 503 women did not finish.');
  assert.ok(await ok(app, { text: '111 men' }), 'the check that missed it');
  const wrong = await numbersAreFacts(app, FACTS, PROFILE);
  assert.equal(wrong.ok, false);
  assert.deepEqual(wrong.found.match(/\d+ in "/g), ['2708 in "', '4607 in "', '413 in "', '503 in "']);
  assert.match(wrong.found, /slowed down\. \(2708 men and 4607 women/);
});

test('numbers in charts, tables, controls, axes and below the first screen are not statements', async () => {
  const { app } = await open(`<svg width="200" height="40"><text x="5" y="20">901</text></svg><table><tr><td>902</td></tr></table>
    <div role="grid">903</div><div role="img" aria-label="x">904</div><div role="listbox"><div role="option">905</div></div>
    <select><option>906</option></select><input value="907"><code>908</code><div class="x-axis"><span>909</span></div>
    <div class="chart-legend">910</div><div id="yAxis">911</div><span class="axis-label">912</span><div hidden>913</div>
    <p>Covid-19 and 3D</p><div style="height:3000px"></div><p>914 below</p>`);
  assert.deepEqual(await numbersAreFacts(app, [], ''), { check: { numbers_are_facts: true }, ok: true, found: '0 numbers, all known' });
  // screenshot.ts often sizes the capture to the whole app. The first screen must not grow with it.
  const tall = await open('<div style="height:1500px"></div><p>917 below</p>', { viewport: { width: 1600, height: 3000 } });
  assert.ok((await numbersAreFacts(tall.app, [], '')).ok);
  const note = await open('<p class="axis-note">Axis starts at 915</p><button>Show 916</button>');
  assert.deepEqual((await numbersAreFacts(note.app, [], '')).found.match(/\d+ in/g), ['915 in', '916 in']);
});

test('at most 10 unknown numbers are listed, and a numbered list in the profile proves nothing', async () => {
  const { app } = await open(`<p>${Array.from({ length: 12 }, (_, i) => `${301 + i} things`).join(', ')}</p><p>5 races</p>`);
  const r = await numbersAreFacts(app, [], PROFILE);
  assert.equal(r.found.match(/ in "/g)!.length, 10);
  assert.match(r.found, /and 3 more$/);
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

test('value reads what a dropdown has selected, which text cannot', async () => {
  const { app } = await open(`<label hidden>Gender<select><option>Unseen</option></select></label>
    <label>Gender <select id="g"><option>All runners</option><option>Men  only</option></select></label>
    <select aria-label="Bib"></select><input aria-label="Search" value="Men only">`);
  assert.ok(!(await ok(app, { text: 'All runners' })));
  assert.ok(await ok(app, { value: 'Gender', is: 'all runners' }));
  await runStep(app, { select: 'Gender', value: 'Men only' });
  assert.ok(await ok(app, { value: 'gender', is: 'Men only' }));
  const found = async (value: string, is: string) => { const r = await runCheck(app, { value, is }, 0); return [r.ok, r.found]; };
  assert.deepEqual(await found('Gender', 'Men'), [false, '"Men only" is selected'], 'the whole option, or "Men" would match "Women"');
  assert.deepEqual(await found('Bib', '12'), [false, 'nothing is selected']);
  for (const name of ['Search', 'Nowhere']) assert.deepEqual(await found(name, 'Men only'), [false, 'no dropdown on show with that label']);
});

test('a hidden duplicate is passed over for the visible control', async () => {
  const { app } = await open(`<ul hidden><li>Ryan Hall</li><li role="option" aria-selected="false">Men</li></ul>
    <label hidden>Runner<input id="no"></label><label hidden>Sex<select><option>Male</option></select></label>
    <div style="height:3000px"></div><button onclick="out.textContent = 'hit'">Ryan Hall</button><button aria-pressed="true">Men</button>
    <label>Runner<input id="yes"></label><label>Sex<select id="sex"><option>All</option><option>Male</option></select></label><p id="out">-</p>`);
  await runStep(app, { click: 'Ryan Hall' });
  assert.ok(await ok(app, { text: 'hit' }));
  await runStep(app, { fill: 'Runner', value: 'Meb' });
  await runStep(app, { select: 'Sex', value: 'Male' });
  assert.deepEqual([await app.locator('#yes').inputValue(), await app.locator('#sex').inputValue()], ['Meb', 'Male']);
  assert.ok(await ok(app, { pressed: 'Men' }));
  assert.ok(!(await ok(app, { not_pressed: 'Men' })));
  await app.getByRole('button', { name: 'Men' }).focus();
  assert.ok(await ok(app, { focused: 'Men' }));
});

test('a step waits for a visible match, and says if there are only hidden ones', async () => {
  const { app } = await open(`<li hidden>Ryan Hall</li><li hidden aria-selected="true" role="option">Elite</li><p id="out">-</p><script>
    setTimeout(() => { const b = document.createElement('button'); b.textContent = 'Ryan Hall'; b.onclick = () => { out.textContent = 'hit'; }; document.body.append(b); }, 600);</script>`);
  await runStep(app, { click: 'Ryan Hall' });
  assert.ok(await ok(app, { text: 'hit' }));
  await assert.rejects(runStep(app, { click: 'Elite' }, 300), /only hidden elements match "Elite" \(1\)/);
  await assert.rejects(runStep(app, { click: 'Nobody' }, 300), /Timeout/);
  assert.match((await runCheck(app, { pressed: 'Elite' }, 0)).found, /only hidden elements match/);
});

test('a visually hidden radio or checkbox can still be checked', async () => {
  const { app } = await open(`<label><input type="radio" checked style="position:absolute;width:1px;height:1px;clip:rect(0 0 0 0)">Men</label>
    <input id="e" type="checkbox" checked style="display:none"><label for="e">Elite (120)</label><table><tr><td>Elite</td></tr></table>`);
  assert.ok(await ok(app, { pressed: 'Men' }));
  assert.ok(await ok(app, { pressed: 'Elite' }));
});

test('in_view: the target is on the screen, not just on the page', async () => {
  const { app } = await open(`<style>body{margin:0}nav{position:sticky;top:0;height:60px;background:#fff;z-index:1}h2{margin:0;height:30px}section{height:2000px}</style>
    <nav><a href="#dnf">DNF</a><button>Menu</button></nav><section id="all"><h2>All finishers</h2><table><tr><td>DNF</td></tr></table></section>
    <section id="dnf"><h2>DNF <span>(12)</span></h2><p style="pointer-events:none">Note</p></section>
    <div style="height:100px;overflow:auto"><div style="height:500px"></div><p>In a box</p></div>`);
  const at = (y: number) => app.evaluate((top) => scrollTo(0, top), y);
  assert.ok(await ok(app, { in_view: 'All finishers' }));
  assert.ok(await ok(app, { in_view: 'Menu' }));
  const missed = await runCheck(app, { in_view: 'DNF' }, 0); // its link and a table cell are in view, the section is not
  assert.equal(missed.ok, false);
  assert.match(missed.found, /h2 "DNF \(12\)" is below the screen/);
  await at(2060); // the heading is at the top, under the sticky bar
  assert.match((await runCheck(app, { in_view: 'DNF' }, 0)).found, /covered by nav/);
  await at(1960);
  assert.ok(await ok(app, { in_view: 'DNF' }));
  assert.ok(await ok(app, { in_view: 'Note' }));
  assert.match((await runCheck(app, { in_view: 'All finishers' }, 0)).found, /above the screen/);
  await at(9999);
  assert.ok(!(await ok(app, { in_view: 'In a box' })), 'scrolled out of sight inside a box');
  assert.match((await runCheck(app, { in_view: 'Nowhere' }, 0)).found, /nothing/);
});

test('in_view does not pass while the page is still scrolling past', async () => {
  const { app } = await open('<div style="height:3000px"></div><h2>DNF</h2><div style="height:90000px"></div>');
  await app.evaluate(() => { scrollTo(0, 2500); setInterval(() => scrollBy(0, 5), 20); });
  assert.match((await runCheck(app, { in_view: 'DNF' }, 0)).found, /still moving/);
});

test('an entry with in_view keeps a normal screen height when --height fits the whole app', () => {
  const inView = [{ in_view: 'DNF' }];
  assert.equal(shotHeight({ name: 'a', steps: [], expect: inView }, 4200), 1000);
  assert.equal(shotHeight({ name: 'a', steps: [{ expect: inView }] }, 4200), 1000);
  assert.equal(shotHeight({ name: 'a', steps: [], expect: inView }, 800), 800);
  assert.equal(shotHeight({ name: 'a', steps: [{ click: 'x' }], expect: [{ text: 'DNF' }] }, 4200), 4200);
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

test('a step that fails is a failed check, and the checks after it are not run', async () => {
  const { app } = await open('<button disabled>Pin</button>');
  app.page().setDefaultTimeout(500);
  const steps = [{ key: 'NoSuchKey' }, { expect: [{ text: 'Pin' }] }];
  const r = await runSteps(app, { name: 'pin', steps }, 500, 0);
  assert.deepEqual(r.map((c) => c.ok), [false, false]);
  assert.match(r[0].found, /could not do/);
  assert.match(r[1].found, /not run/);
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

test('text and no_text also match the accessible name of something on show, and say so', async () => {
  const { app } = await open(`<button aria-label="Close runner detail">x</button><span id="n">Pace by mile</span><svg width="90" height="50" aria-labelledby="n"></svg>
    <button aria-label="Hidden name" hidden>y</button><button aria-label="Clipped name" style="position:absolute;width:1px;height:1px;padding:0;border:0;overflow:hidden"></button>
    <div aria-hidden="true"><button aria-label="Silent name">z</button></div><p>Close up</p>
    <button><i aria-hidden="true">×</i><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Dismiss panel</span><b hidden>Not named</b></button>`);
  const close = await runCheck(app, { text: 'close runner detail' }, 0);
  assert.deepEqual([close.ok, close.found], [true, 'the accessible name of button "Close runner detail"']);
  assert.equal(await ok(app, { no_text: 'Close runner' }), false);
  assert.equal((await runCheck(app, { text: 'dismiss panel' }, 0)).found, 'the accessible name of button "Dismiss panel"');
  for (const name of ['Hidden name', 'Clipped name', 'Silent name', 'Not named']) assert.deepEqual([await ok(app, { text: name }), await ok(app, { no_text: name })], [false, true], name);
  assert.match((await runCheck(app, { text: 'Close window' }, 0)).found, /^closest text: "Close up/, 'a miss quotes what is on screen');
});

test('the capture grows to fit the app, and gives up on one that grows with it', async () => {
  const fit = async (css: string) => {
    const { page, app } = await open(`<style>body{margin:0}tableau-viz{display:block;${css}}</style><tableau-viz>viz</tableau-viz>`, { viewport: { width: 1600, height: 1000 } });
    const fitted = await fitHeight(page, app, 1600, 1000);
    return { ...fitted, screen: page.viewportSize()!.height };
  };
  assert.deepEqual(await fit('height:400px'), { height: 1000, hidden: 0, screen: 1000 });
  assert.deepEqual(await fit('height:2600px'), { height: 2600, hidden: 0, screen: 2600 });
  const part = await fit('height:calc(70vh + 900px)'); // the marathon app's grid
  assert.ok(part.hidden === 0 && part.height >= 3000 && part.height < 3010, JSON.stringify(part));
  assert.deepEqual(await fit('height:200vh'), { height: 1000, hidden: 1000, screen: 1000 });
});

test("a live test replaces the loop's earlier images, but only once it has one of its own", async () => {
  const root = tmpDir();
  const dir = path.join(root, 'runs', 'r1', 'screenshots', 'loop-01');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['filter-old.png', 'manifest.json']) fs.writeFileSync(path.join(dir, f), 'old');
  const go = (open: () => Promise<EmbedSession>) => main(['--run', 'r1', '--loop', '01', '--view-url', 'https://x.test/views/a/b', '--settle-ms', '0', '--timeout-ms', '5000'], { root, open });
  // Stands in for the embed page and Tableau's frame around the app.
  const showing = (state: string) => async () => ({
    close: async () => {},
    browser: { newContext: async (options: object) => {
      const context = await browser.newContext(options);
      await context.route('http://localhost:8765/**', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes(APP_PATH)
        ? `<!doctype html><html data-app-state="${state}"><body><h1>Splits</h1>`
        : `<!doctype html><tableau-viz style="display:block"><iframe src="${APP_PATH}index.html"></iframe></tableau-viz><script>window.__vizReady = true</script>` }));
      return context;
    } } as unknown as Browser,
  });
  await assert.rejects(go(async () => { throw new Error('no sign-in'); }), /no sign-in/);
  await assert.rejects(go(showing('error')), /reports an error state/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['filter-old.png', 'manifest.json'], 'nothing new, so the old evidence stays');
  await go(showing('ready'));
  assert.deepEqual(fs.readdirSync(dir).sort(), ['full.aria.yml', 'full.png', 'manifest.json']);
});

test('only entries that do nothing share the plain load', () => {
  const look = { name: 'a', steps: [], expect: [{ text: 'x' }] };
  assert.equal(sharesLoad(look), true);
  assert.equal(sharesLoad({ name: 'b', steps: [{ expect: [{ number: 1 }] }] }), true);
  for (const other of [{ ...look, name: 'full' }, { ...look, device: 'phone' as const }, { ...look, steps: [{ click: 'x' }] }, { ...look, expect: [{ in_view: 'x' }] }])
    assert.equal(sharesLoad(other), false, JSON.stringify(other));
});

test('a long accessibility tree is cut to size: the start of each list, and how much was left out', () => {
  const rows = Array.from({ length: 300 }, (_, i) => `    - row "Runner ${i}":\n${Array.from({ length: 27 }, (_, m) => `      - gridcell "Mile ${m}: 5:0${m % 10}"`).join('\n')}`).join('\n');
  const tree = `- heading "Splits" [level=1]\n- main:\n  - grid "Pace":\n${rows}\n- contentinfo: Source`;
  assert.equal(trimTree(tree, tree.length), tree);
  const cut = trimTree(tree, 20_000);
  assert.ok(cut.length <= 20_000 && cut.length > 5_000, `${cut.length}`);
  for (const kept of ['# Shortened', '- heading "Splits"', 'row "Runner 0"', '- contentinfo: Source']) assert.ok(cut.includes(kept), kept);
  const shown = cut.match(/- row /g)!.length;
  assert.ok(cut.includes(`    # and ${300 - shown} more row\n`), 'the count adds up');
  const flat = trimTree(`- text: ${'x'.repeat(5_000)}`, 1_000);
  assert.ok(flat.length <= 1_000 && /Cut off here/.test(flat));
});
