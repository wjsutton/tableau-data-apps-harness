// The in-page parts of the screenshot tool, run in chromium on small local pages. Nothing here talks to Tableau.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, Frame, Page } from 'playwright';
import { PNG } from 'pngjs';
import { beatsNotShown } from '../tools/lib/story-shots.ts';
import { numbersAreFacts, recordErrors, runCheck, type Check } from '../tools/lib/checks.ts';
import { APP_PATH, runStep, type EmbedSession } from '../tools/lib/embed-session.ts';
import type { Fact } from '../tools/lib/facts.ts';
import { ariaTree, capturePhone, DESKTOP, fitHeight, layoutWarnings, PHONE, trimTree } from '../tools/lib/phone.ts';
import { criticSet, main, readFiltersFile, reloadsApp, runSteps, settle, sharesLoad, shotHeight } from '../tools/screenshot.ts';
import { tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

async function open(html: string, options = {}): Promise<{ page: Page; app: Frame; errors: () => Promise<string[]> }> {
  const page = await (await browser().newContext(options)).newPage();
  const errorsIn = await recordErrors(page, APP_PATH);
  await page.route('http://app.test/**', (r) => r.request().url().endsWith('.js') ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'text/html', body: `<!doctype html><html data-app-state="ready"><body>${html}` }));
  await page.goto('http://app.test/');
  return { page, app: page.mainFrame(), errors: () => errorsIn(page.mainFrame()) };
}

/** Looks once at each check: whether it should hold, and what it should say it found. */
async function look(app: Frame, ...rows: [check: Check, holds: boolean, found?: RegExp][]) {
  for (const [check, holds, found = /./] of rows) {
    const r = await runCheck(app, check, 0);
    assert.equal(r.ok, holds, `${JSON.stringify(check)}: ${r.found}`);
    assert.match(r.found, found, JSON.stringify(check));
  }
}

const expect = [{ text: 'a' }];
const tap = { tap: 'Heatmap', at: [0.5, 0.2] };
const readFilters = (json: unknown) => {
  const file = path.join(tmpDir(), 'filters.json');
  fs.writeFileSync(file, JSON.stringify(json));
  return readFiltersFile(file);
};

test('filters.json: every kind of step and check is read, and each entry gets a name of its own', () => {
  const steps = [{ click: 'x' }, { hover: 'x' }, { select: 'Gender', value: 'Male' }, { key: 'Enter' }, { expect }];
  const checks = [{ focused: 'x' }, { in_view: 'x' }, { number: 7748, unit: 'seconds' }, { number: 0 }, { number: 1, unit: null }, { value: 'Gender', is: 'Men' }];
  assert.deepEqual(readFilters([{ name: 'Men', steps, expect: checks }, { name: 'Men', device: 'phone', steps: [tap], expect }, { name: 'p', device: 'phone' }]), [
    { name: 'filter-men', steps, expect: checks },
    { name: 'filter-men-x', steps: [tap], device: 'phone', expect },
    { name: 'filter-p', steps: [], device: 'phone' },
  ]);
  assert.equal(readFilters([{ name: 'p', steps }]).length, 1, 'a check among the steps is enough');
  assert.deepEqual(readFilters([{ name: 'a', live: true, expect }, { name: 'b', live: false, expect }]), [
    { name: 'filter-a', steps: [], expect, live: true },
    { name: 'filter-b', steps: [], expect },
  ]);
});

test('filters.json: a wrong entry is refused, with the reason', () => {
  const wrong: [entry: object, reason: RegExp][] = [
    [{ steps: [{ click: 'x' }] }, /entry 0 \(d\) has steps but no check.*"expect"/],
    [{ device: 'phone', steps: [tap] }, /entry 0 \(d\) has steps but no check.*"expect"/],
    [{ steps: [tap] }, /needs a touch screen/],
    [{ device: 'tablet' }, /can only be "phone"/],
    [{ device: 'phone', steps: [{ tap: 'x', at: [50, 20] }] }, /from 0 to 1/],
    [{ steps: [{ select: 'x', value: 'y', at: [0, 0] }] }, /steps/],
    [{ steps: [{ select: 'Gender' }] }, /steps/],
    [{ steps: [{ expect: [{ text: 'a', pressed: 'b' }] }] }, /steps/],
    [{ filters: { Gender: 'Male' } }, /steps/], // the old format
    [{}, /steps/],
    [{ expect: [{ txt: 'a' }] }, /expect.*in_view/],
    [{ expect: [] }, /expect/],
    [{ expect, live: 'yes' }, /"live" must be true or false/],
    ...[{ value: 'Gender' }, { is: 'Men' }, { value: 'Gender', is: '' }, { value: 'Gender', is: 'Men', text: 'a' }]
      .map((bad): [object, RegExp] => [{ expect: [bad] }, /"value": <dropdown>, "is": <option>/]),
    ...[{ number: '7748' }, { number: 1, unit: 2 }, { unit: 'seconds' }, { number: 1, text: 'a' }]
      .map((bad): [object, RegExp] => [{ expect: [bad] }, /"number": 7748, "unit": "seconds"/]),
  ];
  for (const [entry, reason] of wrong) assert.throws(() => readFilters([{ name: 'd', ...entry }]), reason, JSON.stringify(entry));
  assert.throws(() => readFilters({ not: 'array' }));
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
  for (const text of ['held pace, mostly', 'One Two Three', 'Bib 12', 'Mile 20', 'Below  the\nfold']) await look(app, [{ text }, true]);
  for (const text of ['Row 4 selected', 'Nested secret', 'Gone', 'Unseen', 'Faded', 'Offscreen', 'Collapsed', 'Svg title']) await look(app, [{ text }, false], [{ no_text: text }, true]);
  await look(app, [{ announced: 'row 4' }, true], [{ announced: 'One' }, false], [{ text: 'Mile 26' }, false, /closest text: "Mile 20/]);
});

test('number checks take any usual form, and say what was closest', async () => {
  const { app } = await open(`<p>Won in <b>2:09</b>:08, <b>12</b><small>%</small> faster</p><p><span>Men</span><span style="margin-left:6px">111</span></p>
    <svg width="200" height="40"><text x="5" y="20">4:56</text></svg><div hidden>186 women</div>`);
  await look(app,
    [{ number: 7748, unit: 'seconds' }, true], [{ number: 0.12, unit: '%' }, true], [{ number: 111, unit: 'runners' }, true], [{ number: 296, unit: 'seconds' }, true],
    [{ number: 7749, unit: 'seconds' }, false, /^closest number: 2:09:08 in "Won in 2:09:08, 12% faster Men 111"$/],
    [{ number: 186 }, false]); // hidden
  await look((await open('<p>None</p>')).app, [{ number: 1 }, false, /no numbers on screen/]);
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
  await look(app, [{ text: '111 men' }, true]); // the check that missed it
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
    <label><input type="checkbox" checked>Elite</label><canvas aria-label="Heatmap of runners" tabindex="0"></canvas>
    <label><input type="radio" checked style="position:absolute;width:1px;height:1px;clip:rect(0 0 0 0)">Clipped radio</label>
    <input id="e" type="checkbox" checked style="display:none"><label for="e">Hidden box (120)</label><table><tr><td>Hidden box</td></tr></table>`);
  for (const pressed of ['Men', 'Elite', 'Clipped radio', 'Hidden box']) await look(app, [{ pressed }, true], [{ not_pressed: pressed }, false]);
  await look(app, [{ not_pressed: 'Splits' }, true]);
  for (const name of ['Plain', 'Missing']) await look(app, [{ pressed: name }, false], [{ not_pressed: name }, false]);
  await runStep(app, { key: 'Tab' });
  await look(app, [{ focused: 'Men' }, true], [{ focused: 'Heatmap' }, false, /^focus is on button "Men"$/]);
});

test('value reads what a dropdown has selected, which text cannot', async () => {
  const { app } = await open(`<label hidden>Gender<select><option>Unseen</option></select></label>
    <label>Gender <select id="g"><option>All runners</option><option>Men  only</option></select></label>
    <select aria-label="Bib"></select><input aria-label="Search" value="Men only">`);
  await look(app, [{ text: 'All runners' }, false], [{ value: 'Gender', is: 'all runners' }, true]);
  await runStep(app, { select: 'Gender', value: 'Men only' });
  await look(app,
    [{ value: 'gender', is: 'Men only' }, true],
    [{ value: 'Gender', is: 'Men' }, false, /^"Men only" is selected$/], // the whole option, or "Men" would match "Women"
    [{ value: 'Bib', is: '12' }, false, /^nothing is selected$/],
    [{ value: 'Search', is: 'Men only' }, false, /^no dropdown on show with that label$/],
    [{ value: 'Nowhere', is: 'Men only' }, false, /^no dropdown on show with that label$/]);
});

test('a hidden duplicate is passed over for the visible control', async () => {
  const { app } = await open(`<ul hidden><li>Ryan Hall</li><li role="option" aria-selected="false">Men</li></ul>
    <label hidden>Runner<input id="no"></label><label hidden>Sex<select><option>Male</option></select></label>
    <div style="height:3000px"></div><button onclick="out.textContent = 'hit'">Ryan Hall</button><button aria-pressed="true">Men</button>
    <label>Runner<input id="yes"></label><label>Sex<select id="sex"><option>All</option><option>Male</option></select></label><p id="out">-</p>`);
  await runStep(app, { click: 'Ryan Hall' });
  await runStep(app, { fill: 'Runner', value: 'Meb' });
  await runStep(app, { select: 'Sex', value: 'Male' });
  assert.deepEqual([await app.locator('#yes').inputValue(), await app.locator('#sex').inputValue()], ['Meb', 'Male']);
  await app.getByRole('button', { name: 'Men' }).focus();
  await look(app, [{ text: 'hit' }, true], [{ pressed: 'Men' }, true], [{ not_pressed: 'Men' }, false], [{ focused: 'Men' }, true]);
});

test('in_view: the target is on the screen, not just on the page', async () => {
  const { app } = await open(`<style>body{margin:0}nav{position:sticky;top:0;height:60px;background:#fff;z-index:1}h2{margin:0;height:30px}section{height:2000px}</style>
    <nav><a href="#dnf">DNF</a><button>Menu</button></nav><section id="all"><h2>All finishers</h2><table><tr><td>DNF</td></tr></table></section>
    <section id="dnf"><h2>DNF <span>(12)</span></h2><p style="pointer-events:none">Note</p></section>
    <div style="height:100px;overflow:auto"><div style="height:500px"></div><p>In a box</p></div>`);
  const at = (y: number) => app.evaluate((top) => scrollTo(0, top), y);
  await look(app,
    [{ in_view: 'All finishers' }, true], [{ in_view: 'Menu' }, true],
    [{ in_view: 'DNF' }, false, /h2 "DNF \(12\)" is below the screen/]); // its link and a table cell are in view, the section is not
  await at(2060);
  await look(app, [{ in_view: 'DNF' }, false, /covered by nav/]); // at the top, under the sticky bar
  await at(1960);
  await look(app, [{ in_view: 'DNF' }, true], [{ in_view: 'Note' }, true], [{ in_view: 'All finishers' }, false, /above the screen/]);
  await at(9999);
  await look(app, [{ in_view: 'In a box' }, false], [{ in_view: 'Nowhere' }, false, /nothing/]); // the first is scrolled out of sight inside a box
});

test('in_view does not pass while the page is still scrolling past', async () => {
  const { app } = await open('<div style="height:3000px"></div><h2>DNF</h2><div style="height:90000px"></div>');
  await app.evaluate(() => { scrollTo(0, 2500); setInterval(() => scrollBy(0, 2), 20); });
  await look(app, [{ in_view: 'DNF' }, false, /still moving/]);
});

test('an entry with in_view keeps a normal screen height when --height fits the whole app', () => {
  const inView = [{ in_view: 'DNF' }];
  for (const [shot, height, want] of [
    [{ steps: [], expect: inView }, 4200, 900],
    [{ steps: [{ expect: inView }] }, 4200, 900],
    [{ steps: [], expect: inView }, 800, 800],
    [{ steps: [{ click: 'x' }], expect }, 4200, 4200],
  ] as const) assert.equal(shotHeight({ name: 'a', ...shot } as any, height), want, JSON.stringify(shot));
});

const PAD = `<canvas aria-label="Heatmap" width="200" height="1000"></canvas><p id="out">-</p><script>
  const c = document.querySelector('canvas');
  for (const t of ['pointerdown', 'pointermove']) c.addEventListener(t, (e) => { out.textContent = t + ' ' + e.pointerType + ' ' + Math.round(e.offsetX) + ',' + Math.round(e.offsetY); });
</script>`;

test('focus puts the keys on a mark, however many Tab stops come first', async () => {
  const { app } = await open('<button>Skip</button><svg><g tabindex="0" role="img" aria-label="Ferry 5"><circle r="9"/></g></svg>');
  const r = await runSteps(app, { name: 'keys', steps: [{ focus: 'Ferry 5' }] }, 500, 0);
  assert.deepEqual([r, await app.evaluate(() => document.activeElement!.getAttribute('aria-label'))], [[], 'Ferry 5']);
});

test('tap sends touch and hover moves the mouse, at a point in the canvas', async () => {
  const [phone, desktop] = [await open(PAD, PHONE), await open(PAD)];
  for (const [{ app }, step, text] of [
    [phone, { tap: 'Heatmap', at: [0.5, 0.9] }, 'pointerdown touch 100,900'],
    [desktop, { hover: 'Heatmap', at: [0.25, 0.1] }, 'pointermove mouse 50,100'],
    [desktop, { click: 'Heatmap', at: [0.5, 0.2] }, 'pointerdown mouse 100,200'],
    [desktop, { hover: 'Heatmap', at: [1, 1] }, 'pointermove mouse 199,999'],
  ] as [typeof phone, Parameters<typeof runStep>[1], string][]) {
    await runStep(app, step);
    await look(app, [{ text }, true]);
  }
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
    <style>@font-face{font-family:Lora;src:url(/hosted_external_content/lora.js)} b{font-family:Lora}</style><b>Ferry</b>
    <script src="/hosted_external_content/model.js"></script>`);
  await page.waitForTimeout(200);
  const all = (await errors()).join('\n');
  assert.match(all, /console error: bad query/);
  assert.match(all, /unhandled rejection: later/);
  assert.match(all, /uncaught: .*boom/);
  assert.match(all, /Failed to load resource.* model\.js/);
  assert.match(all, /font did not load: Lora/);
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
  await look(app,
    [{ text: 'close runner detail' }, true, /^the accessible name of button "Close runner detail"$/],
    [{ no_text: 'Close runner' }, false],
    [{ text: 'dismiss panel' }, true, /^the accessible name of button "Dismiss panel"$/],
    [{ text: 'Close window' }, false, /^closest text: "Close up/]); // a miss quotes what is on screen
  for (const text of ['Hidden name', 'Clipped name', 'Silent name', 'Not named']) await look(app, [{ text }, false], [{ no_text: text }, true]);
});

test('only entries that do nothing share the plain load', () => {
  const entry = { name: 'a', steps: [], expect };
  for (const [change, shares] of [
    [{}, true], [{ expect: undefined, steps: [{ expect }] }, true],
    [{ name: 'full' }, false], [{ device: 'phone' }, false], [{ steps: [{ click: 'x' }] }, false], [{ expect: [{ in_view: 'x' }] }, false],
  ] as const) assert.equal(sharesLoad({ ...entry, ...change } as any), shares, JSON.stringify(change));
});

test('the critic set: no-step entries, the first of each kind of step, and those marked live, in file order', () => {
  const e = (name: string, steps: object[] = [], more = {}) => ({ name, steps, expect, ...more }) as any;
  const shots = [
    e('facts'), e('jump', [{ key: 'Tab' }, { key: 'Enter' }]), e('click', [{ click: 'x' }]), e('men', [{ select: 'G', value: 'M' }]),
    e('women', [{ select: 'G', value: 'W' }]), e('keys', [{ click: 'x' }, { key: 'Home' }]), e('tip', [{ expect }, { hover: 'x' }]),
    e('tip 2', [{ hover: 'y' }]), e('phone', [], { device: 'phone' }), e('tap', [tap], { device: 'phone' }), e('tap 2', [tap], { device: 'phone' }),
    e('table', [{ click: 'Table' }], { live: true }),
  ];
  assert.deepEqual(criticSet(shots).map((s) => s.name), ['facts', 'jump', 'men', 'tip', 'phone', 'tap', 'table']);
  assert.deepEqual(criticSet([]), []);
  assert.deepEqual(criticSet([e('a', [{ click: 'x' }])]), [], 'a click alone is not a kind the Critic needs');
});

test('other desktop entries reuse full\'s page after reloading the app; phone, in_view and a first key get a fresh load', () => {
  const entry = { name: 'a', steps: [{ click: 'x' }], expect };
  for (const [change, reloads] of [
    [{}, true], [{ steps: [{ expect }, { hover: 'x' }, { key: 'Escape' }] }, true],
    [{ steps: [] }, false], // shares the load, no reload needed
    [{ name: 'full' }, false], [{ device: 'phone' }, false], [{ expect: [{ in_view: 'x' }] }, false],
    [{ steps: [{ key: 'Tab' }, { click: 'x' }] }, false], [{ steps: [{ expect }, { key: 'Tab' }] }, false],
  ] as const) assert.equal(reloadsApp({ ...entry, ...change } as any), reloads, JSON.stringify(change));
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

describe('tests that mostly wait run side by side', { concurrency: true }, () => {
  test('a phone shot is the whole app unless a taller screen changes the layout', async () => {
    const shots = async (css: string) => {
      const { page, app } = await open(`<meta name="viewport" content="width=device-width"><style>body{margin:0}tableau-viz{display:block}${css}</style><tableau-viz>viz</tableau-viz>`, PHONE);
      const now = await page.screenshot();
      return (await capturePhone(page, app, now)).map((b) => b.readUInt32BE(20)); // PNG height
    };
    const [fixed, taller] = await Promise.all([shots('tableau-viz{height:2000px}'), shots('tableau-viz{height:250vh}')]);
    assert.deepEqual(fixed, [4000]);
    assert.equal(taller.length, 3);
  });

  test('the capture grows to fit the app, and gives up on one that grows with it', async () => {
    const fit = async (css: string) => {
      const { page, app } = await open(`<style>body{margin:0}tableau-viz{display:block;${css}}</style><tableau-viz>viz</tableau-viz>`, { viewport: { width: 1600, height: 1000 } });
      const fitted = await fitHeight(page, app, 1600, 1000);
      return { ...fitted, screen: page.viewportSize()!.height };
    };
    const [short, tall, part, growing] = await Promise.all(['400px', '2600px', 'calc(70vh + 900px)', '200vh'].map((height) => fit(`height:${height}`)));
    assert.deepEqual(short, { height: 1000, hidden: 0, screen: 1000 });
    assert.deepEqual(tall, { height: 2600, hidden: 0, screen: 2600 });
    assert.ok(part.hidden === 0 && part.height >= 3000 && part.height < 3010, JSON.stringify(part)); // the marathon app's grid
    assert.deepEqual(growing, { height: 1000, hidden: 1000, screen: 1000 });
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
        const context = await browser().newContext(options);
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

  test('a loop runs the critic set, --all and --loop final run every entry, and the manifest says which', async () => {
    const root = tmpDir();
    fs.mkdirSync(path.join(root, 'runs', 'r1'), { recursive: true });
    const filters = path.join(root, 'filters.json');
    fs.writeFileSync(filters, JSON.stringify([
      { name: 'facts', expect: [{ text: 'Splits' }] },
      { name: 'pin', steps: [{ click: 'Pin' }], expect: [{ text: 'Pinned' }] },
      { name: 'tip', steps: [{ hover: 'Pin' }], expect: [{ text: 'Hovered' }] },
      { name: 'tip 2', steps: [{ hover: 'Pin' }], expect: [{ text: 'Hovered' }] },
      { name: 'other', steps: [{ click: 'Other' }], expect: [{ text: 'Other' }], live: true },
    ]));
    const open = async () => ({
      close: async () => {},
      browser: { newContext: async (options: object) => {
        const context = await browser().newContext(options);
        await context.route('http://localhost:8765/**', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes(APP_PATH)
          ? `<!doctype html><html data-app-state="ready"><body><h1>Splits</h1><p id="out">-</p><button onclick="out.textContent = 'Pinned'" onmouseenter="out.textContent = 'Hovered'">Pin</button><button onclick="out.textContent = 'Other'">Other</button>`
          : `<!doctype html><tableau-viz style="display:block"><iframe src="${APP_PATH}index.html"></iframe></tableau-viz><script>window.__vizReady = true</script>` }));
        return context;
      } } as unknown as Browser,
    });
    const shoot = async (loop: string, ...more: string[]) => {
      await main(['--run', 'r1', '--loop', loop, '--view-url', 'https://x.test/views/a/b', '--filters', filters, '--settle-ms', '0', '--timeout-ms', '5000', ...more], { root, open });
      const manifest = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'r1', 'screenshots', loop === 'final' ? 'final' : `loop-${loop}`, 'manifest.json'), 'utf8'));
      return { files: manifest.map((m: any) => m.file.replace(/\.png$/, '')), suites: [...new Set(manifest.map((m: any) => m.suite))] };
    };
    const every = ['full', 'filter-facts', 'filter-pin', 'filter-tip', 'filter-tip-2', 'filter-other'];
    assert.deepEqual(await shoot('01'), { files: ['full', 'filter-facts', 'filter-tip', 'filter-other'], suites: ['critic'] });
    assert.deepEqual(await shoot('02', '--all'), { files: every, suites: ['all'] });
    assert.deepEqual(await shoot('final'), { files: every, suites: ['all'] });
  });

  test('a story is pictured beat by beat, on desktop and phone, and a beat with no picture is named', async () => {
    const root = tmpDir();
    fs.mkdirSync(path.join(root, 'runs', 'r1'), { recursive: true });
    const step = (name: string) => `<div class="kit-step" data-step="${name}" style="height:1200px"><p class="kit-step-words">${name}</p></div>`;
    const open = async () => ({
      close: async () => {},
      browser: { newContext: async (options: { viewport: { width: number; height: number } }) => {
        const context = await browser().newContext(options);
        await context.route('http://localhost:8765/**', (r) => r.fulfill({ contentType: 'text/html', body: r.request().url().includes(APP_PATH)
          ? `<!doctype html><html data-app-state="ready"><body style="margin:0"><h1>Splits</h1><div class="kit-story"><div class="kit-stage" style="position:sticky;top:0;width:50%;height:80px">chart</div>${step('early')}${step('late')}</div>`
          : `<!doctype html><tableau-viz style="display:block"><iframe style="width:100%;height:${options.viewport.height - 20}px" src="${APP_PATH}index.html"></iframe></tableau-viz><script>window.__vizReady = true</script>` }));
        return context;
      } } as unknown as Browser,
    });
    await main(['--run', 'r1', '--loop', '01', '--view-url', 'https://x.test/views/a/b', '--settle-ms', '0', '--timeout-ms', '5000'], { root, open });
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'r1', 'screenshots', 'loop-01', 'manifest.json'), 'utf8'));
    const files = manifest.map((m: any) => m.file);
    assert.equal(files[0], 'full.png');
    for (const f of ['sheet-desktop.png', 'sheet-phone.png']) assert.deepEqual([files.includes(f), fs.existsSync(path.join(root, 'runs', 'r1', 'screenshots', 'loop-01', f))], [false, true], 'the sheet is there, and the Critics are not sent it');
    const width = (f: string) => PNG.sync.read(fs.readFileSync(path.join(root, 'runs', 'r1', 'screenshots', 'loop-01', f))).width;
    assert.deepEqual([width('desktop-02-early.png'), width('phone-02-early.png')], [DESKTOP.width, PHONE.viewport.width * 2], 'live pictures are the size of the local ones and of the checks');
    for (const f of ['desktop-01-opening.png', 'desktop-02-early.png', 'desktop-03-late.png', 'phone-02-early.png', 'phone-03-late.png']) assert.ok(files.includes(f), f);
    assert.deepEqual(beatsNotShown(manifest), []);
    assert.deepEqual(beatsNotShown(manifest.filter((m: any) => m.file !== 'phone-03-late.png')), ['phone step 2']);
    assert.deepEqual(beatsNotShown([{ file: 'full.png' }]), [], 'an app with no story needs none');
  });

  test('settle stops once the embed stops changing, and waits its longest for one that never does', async () => {
    const time = async (body: string) => {
      const page = await (await browser().newContext({ viewport: { width: 300, height: 200 } })).newPage();
      await page.setContent(`<tableau-viz style="display:block;width:200px;height:100px">${body}</tableau-viz>`);
      const t = Date.now();
      await settle(page, 300, 4_000);
      return Date.now() - t;
    };
    const [still, moving] = await Promise.all([time('still'), time('<b id="n">0</b><script>setInterval(() => n.textContent++, 50)</script>')]);
    assert.ok(still >= 300 && still < 2_500, `still: ${still} ms`);
    assert.ok(moving >= 4_000, `moving: ${moving} ms`);
  });

  test("entries reuse full's page with a new app frame, and load the page again if a revert doesn't give one", async () => {
    const run = async (stallOn: number) => {
      const root = tmpDir();
      fs.mkdirSync(path.join(root, 'runs', 'r1'), { recursive: true });
      const filters = path.join(root, 'filters.json');
      fs.writeFileSync(filters, JSON.stringify([
        { name: 'pin', steps: [{ click: 'Pin' }], expect: [{ text: 'Pinned' }] },
        { name: 'hover', steps: [{ hover: 'Pin' }], expect: [{ no_text: 'Pinned' }, { text: 'Hovered' }] },
        { name: 'other', steps: [{ click: 'Other' }], expect: [{ no_text: 'Pinned' }, { no_text: 'Hovered' }, { text: 'Other' }] },
        { name: 'key', steps: [{ key: 'Tab' }], expect: [{ focused: 'Pin' }] },
      ]));
      let embeds = 0, apps = 0;
      const app = `<p id="out">-</p><button onclick="out.textContent = 'Pinned'" onmouseenter="out.textContent += ' Hovered'">Pin</button>
        <button onclick="out.textContent += ' Other'">Other</button><script>console.error('load ' + Math.random())</script>`;
      const open = async () => ({
        close: async () => {},
        browser: { newContext: async (options: object) => {
          const context = await browser().newContext(options);
          await context.route('http://localhost:8765/**', (r) => {
            // Like Tableau, a revert builds the app a new frame; a reload of the frame alone would hang in initializeAsync.
            if (!r.request().url().includes(APP_PATH)) return embeds++, r.fulfill({ contentType: 'text/html', body: `<!doctype html><tableau-viz style="display:block"><iframe src="${APP_PATH}index.html"></iframe></tableau-viz><script>window.__vizReady = true;
              document.querySelector('tableau-viz').revertAllAsync = async () => { document.querySelector('tableau-viz').innerHTML = '<iframe src="${APP_PATH}index.html"></iframe>'; };</script>` });
            return r.fulfill({ contentType: 'text/html', body: `<!doctype html><html data-app-state="${++apps === stallOn ? 'loading' : 'ready'}"><body>${app}` });
          });
          return context;
        } } as unknown as Browser,
      });
      const code = await main(['--run', 'r1', '--loop', 'final', '--view-url', 'https://x.test/views/a/b', '--filters', filters, '--settle-ms', '0', '--timeout-ms', '3000'], { root, open });
      const manifest = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'r1', 'screenshots', 'final', 'manifest.json'), 'utf8'));
      return { code, embeds, apps, manifest };
    };
    const [reused, fallback] = await Promise.all([run(0), run(2)]);
    for (const { code, manifest } of [reused, fallback]) {
      assert.deepEqual(manifest.map((m: any) => m.file), ['full.png', 'filter-pin.png', 'filter-hover.png', 'filter-other.png', 'filter-key.png']);
      for (const m of manifest) {
        const failed = m.checks.filter((c: any) => !c.ok);
        assert.deepEqual(failed.map((c: any) => Object.keys(c.check)[0]), ['no_errors'], `${m.file}: ${JSON.stringify(failed)}`);
        assert.equal(failed[0].found.match(/console error: load/g).length, 1, `${m.file}: each load's own error, once`);
      }
      assert.equal(code, 2); // a page this bare looks blank, which wins over the failed no_errors checks
    }
    assert.deepEqual([reused.embeds, reused.apps], [2, 5], 'one Tableau load for full, pin, hover and other; one for key');
    assert.deepEqual([fallback.embeds, fallback.apps], [5, 6], 'the first revert stalls, so pin, hover and other load the page again, and key gets a fresh load');
  });

  test('a step waits for a visible match, and says if there are only hidden ones', async () => {
    const { app } = await open(`<li hidden>Ryan Hall</li><li hidden aria-selected="true" role="option">Elite</li><p id="out">-</p><script>
      setTimeout(() => { const b = document.createElement('button'); b.textContent = 'Ryan Hall'; b.onclick = () => { out.textContent = 'hit'; }; document.body.append(b); }, 600);</script>`);
    await runStep(app, { click: 'Ryan Hall' });
    await look(app, [{ text: 'hit' }, true], [{ pressed: 'Elite' }, false, /only hidden elements match/]);
    await assert.rejects(runStep(app, { click: 'Elite' }, 300), /only hidden elements match "Elite" \(1\)/);
    await assert.rejects(runStep(app, { click: 'Nobody' }, 300), /Timeout/);
  });
});
