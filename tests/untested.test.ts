import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, type Browser } from 'playwright';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';
import { chartTooltip, dropdowns, untested } from '../tools/lib/untested.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

async function open(html: string) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
  await page.addInitScript(NAME_SHIM);
  await page.route('http://app.test/', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body>${html}` }));
  await page.goto('http://app.test/');
  return page;
}

type Entries = Parameters<typeof untested>[0];
const GENDER = 'Filter runners by gender', RUNNER = 'Choose a runner to explore';
const gaps = (entries: Entries, tooltip: string | null = null) => untested(entries, { dropdowns: [GENDER, RUNNER], tooltip });
const gender = { select: 'runners by gender', value: 'Men only' }, runner = { select: RUNNER, value: 'Ryan Hall' };
const sees = [{ text: 'Ryan Hall' }];

test('a dropdown that is worked but not checked before the next control is untested', () => {
  // The v1.1.0 test run: the checks came only after the second dropdown, so a dead gender filter would have passed.
  const run: Entries = [{ name: 'a', steps: [gender, runner], expect: sees }];
  assert.deepEqual(gaps(run), [`the dropdown "${GENDER}": no entry selects an option and then checks what changed`]);
  assert.deepEqual(gaps([{ name: 'a', steps: [gender, { expect: sees }, runner], expect: sees }]), []);
  assert.deepEqual(gaps([...run, { name: 'b', steps: [gender], expect: sees }]), []);
  assert.deepEqual(gaps([...run, { name: 'b', steps: [], expect: [{ value: 'gender', is: 'All runners' }] }]), []);
  assert.equal(gaps([{ name: 'a', steps: [gender] }, { name: 'b', steps: [], expect: sees }]).length, 2, 'an entry with no check, and a check with no step');
  assert.equal(gaps([{ name: 'a', steps: [gender, { key: 'Escape' }], expect: sees }]).length, 2, 'a key press is another control');
});

test('tooltips need a hover and then a check, and an app without them needs neither', () => {
  const both: Entries = [{ name: 'a', steps: [gender, { expect: sees }, runner], expect: sees }];
  const hover = { hover: 'Pace by mile' };
  assert.deepEqual(gaps(both), []);
  assert.deepEqual(gaps(both, 'Pace by mile'), ['chart tooltips, such as on "Pace by mile": no entry has a "hover" step and then a check']);
  assert.equal(gaps([...both, { name: 'b', steps: [hover] }], 'Pace by mile').length, 1);
  assert.deepEqual(gaps([...both, { name: 'b', steps: [hover], expect: sees }], 'Pace by mile'), []);
});

test('finds the dropdowns on show by their labels', async () => {
  const page = await open(`<label>Gender <select><option>All</option></select></label><label for="r">Runner</label><select id="r"></select>
    <span id="y">Race year</span><select aria-labelledby="y"></select><select aria-label="Mile"></select><select></select><select hidden aria-label="Gone"></select>`);
  assert.deepEqual(await dropdowns(page.mainFrame()), ['Gender', 'Runner', 'Race year', 'Mile', '']);
  assert.match(untested([], { dropdowns: [''], tooltip: null })[0], /^the dropdown with no label:/);
});

test('finds the first chart that shows text on hover', async () => {
  const icon = '<svg width="20" height="20"><circle cx="10" cy="10" r="9"/></svg>';
  const plain = '<svg aria-label="No tooltips" width="300" height="100"><rect width="300" height="90"/></svg><div style="height:2000px"></div>';
  const tip = '<p id="tip" style="opacity:0">-</p>';
  const show = "tip.style.opacity = 1; tip.textContent = '4:51'";
  const found = async (html: string) => { const page = await open(icon + plain + html + tip); return chartTooltip(page, page.mainFrame()); };
  assert.equal(await found(''), null);
  assert.equal(await found(`<svg aria-label="Fade" width="300" height="100"><rect width="9" height="90" x="280" onmouseenter="${show}"/></svg>`), 'Fade');
  assert.equal(await found(`<canvas aria-label="Heatmap" width="300" height="100" onmousemove="${show}"></canvas>`), 'Heatmap');
  assert.equal(await found(`<div aria-label="Bars">${'<div data-bar-value="4" style="width:90px;height:20px;background:#333"></div>'.repeat(3)}</div><script>document.querySelectorAll('[data-bar-value]')[2].onmouseover = () => { ${show} }</script>`), 'Bars');
  assert.equal(await found('<svg aria-label="Colour only" width="300" height="100"><rect width="300" height="90" onmouseenter="this.style.fill = \'red\'"/></svg>'), null);
});
