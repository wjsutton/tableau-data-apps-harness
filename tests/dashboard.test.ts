// The dashboard form: the plain kit's Kit.dash, the Svelte template, and what style-check.ts says of one.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Page } from 'playwright';
import { installKit } from '../tools/kit.ts';
import { buildStory, installStory } from '../tools/story.ts';
import { judge } from '../tools/style-check.ts';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';
import { storyShots } from '../tools/lib/story-shots.ts';
import { readStyle } from '../tools/lib/style-page.ts';
import { appWords } from '../tools/lib/app-words.ts';
import { useBrowser } from './helpers.ts';

const browser = useBrowser();
fs.mkdirSync('tmp', { recursive: true });
const root = fs.mkdtempSync(path.join('tmp', 'dash-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const content = path.join(root, 'App', 'Packages', 'id', 'content');
fs.mkdirSync(path.join(content, 'src'), { recursive: true });
fs.writeFileSync(path.join(content, 'index.html'), '<!doctype html><html lang="en"><head><title>t</title></head><body>\n<script src="src/dataLayer.js"></script>\n</body></html>');
fs.writeFileSync(path.join(content, 'src', 'dataLayer.js'), "window.getData = async () => Array.from({ length: 12 }, (_, i) => ({ name: 'Ferry ' + i, year: 1960 + i, value: 30 + i * 5 }));");
installKit(content);
installStory(content, true);
const built = buildStory(content);

const kit = (f: string) => fs.readFileSync(new URL(`../tools/app/kit/${f}`, import.meta.url), 'utf8');
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 382, height: 836 } };
type Device = keyof typeof SIZES;
const style = async (page: Page, device: Device) => { await page.evaluate(NAME_SHIM); return judge(await page.evaluate(readStyle), device).filter((b) => !b.advice); };

async function svelte(device: Device): Promise<{ page: Page; errors: string[] }> {
  await built;
  const page = await browser().newPage({ viewport: SIZES[device] });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('http://app.test/**', (r) => {
    const file = path.join(content, new URL(r.request().url()).pathname);
    return r.fulfill({ contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)], body: fs.readFileSync(file) });
  });
  await page.goto('http://app.test/index.html');
  await page.waitForSelector('.kit-panel .kit-mark');
  return { page, errors };
}

test('the Svelte template builds without a warning', async () => {
  assert.equal((await built).split('\n').length, 1, await built);
});

for (const device of ['desktop', 'phone'] as const)
  test(`Svelte, ${device}: a pick changes the sentence, tile, control and every panel; Show all undoes it; no style rule breaks`, async () => {
    const { page, errors } = await svelte(device);
    const text = (s: string) => page.locator(s).first().innerText();
    const before = await text('.kit-dash');
    assert.deepEqual(await style(page, device), []);
    await page.locator('.kit-panel').nth(1).locator('.kit-mark').nth(3).click();
    assert.match(await text('.stand'), /^Ferry 3 has 45, 7% of the total/);
    assert.match(await text('.kit-tile'), /45\s+7% of everything/);
    assert.equal(await page.locator('select').inputValue(), 'Ferry 3');
    assert.equal(await page.locator('[fill="var(--accent)"]').count(), 2, 'one lit mark in each panel');
    await page.mouse.move(0, 0);
    assert.deepEqual(await style(page, device), []);
    await page.locator('.kit-reset').click();
    assert.equal(await text('.kit-dash'), before);
    assert.deepEqual(errors, []);
    await page.close();
  });

/** The plain starter, with a bar a region in the lead panel. */
async function plain(change = (html: string) => html): Promise<Page> {
  const page = await browser().newPage({ viewport: SIZES.desktop });
  await page.setContent(`<!doctype html><html lang="en"><head><title>t</title><style>${kit('kit.css')}</style></head><body>${change(kit('starter-dashboard.html'))}</body></html>`);
  await page.addScriptTag({ content: kit('kit.js') });
  await page.evaluate(`(() => {
    const data = ['North', 'South', 'East'].map((name, i) => ({ name, sales: 90 - 20 * i }));
    const bars = (c, s) => {
      Kit.marks(c, data, { key: (d) => d.name, tag: 'rect', attrs: (d) => ({ x: 60, y: 10 + 40 * data.indexOf(d), width: d.sales, height: 30, class: 'kit-mark' + (s.region === d.name ? ' hot' : '') }) });
      Kit.readable(c, { text: (d) => [d.name, d.sales + ' sold'], onPick: (d) => window.app.set({ region: s.region === d.name ? null : d.name }) });
      c.key(s.region ? [{ label: s.region, colour: 'var(--accent)' }] : []);
      c.describe((s.region ?? 'All regions') + ', 3 bars');
    };
    const panel = (name) => ({ name, keyed: true, draw: bars });
    window.app = Kit.dash(document.querySelector('.kit-dash'), { state: { region: null }, say: (s) => s.region ?? 'All regions',
      panels: { lead: panel('Sales'), second: panel('Costs'), third: panel('Orders') },
      render: (s) => { document.querySelector('.stand').textContent = (s.region ?? 'North') + ' sells the most of the three regions.'; } });
  })()`);
  return page;
}

test('Kit.dash: every panel is drawn from one state, by mouse and by key, and Show all keeps the focus', async () => {
  const page = await plain();
  const lit = () => page.evaluate("[...document.querySelectorAll('.kit-mark.hot')].map((n) => n.__d.name)");
  assert.deepEqual(await style(page, 'desktop'), []);
  await page.locator('[data-panel=second] .kit-mark').nth(1).click();
  assert.deepEqual(await lit(), ['South', 'South', 'South']);
  await page.waitForFunction(() => document.querySelector('[aria-live]')?.textContent === 'South');
  await page.locator('.kit-reset').click();
  assert.deepEqual(await lit(), []);
  assert.equal(await page.evaluate('document.activeElement.className'), 'kit-reset');
  await page.locator('[data-panel=lead] .kit-mark[tabindex="0"]').focus();
  await page.keyboard.press('Enter');
  assert.equal((await lit() as string[]).length, 3);
  await page.close();
});

test('Kit.dash: charts follow the size of their panel', async () => {
  const page = await plain();
  const wide = () => page.locator('[data-panel=lead] svg').first().evaluate((n) => Number(n.getAttribute('width')));
  const before = await wide();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.waitForFunction((w) => Number(document.querySelector('[data-panel=lead] svg')!.getAttribute('width')) < w, before, { timeout: 3000 });
  assert.equal(await page.evaluate('document.documentElement.scrollHeight - innerHeight'), 0);
  await page.close();
});

test('style rules: a page past the screen, a cut-off panel, too many panels and no way back are each named', async () => {
  const wrong = async (change: (html: string) => string) => { const page = await plain(change); const b = await style(page, 'desktop'); await page.close(); return b.map((x) => `${x.rule}: ${x.found}`).join('\n'); };
  assert.match(await wrong((h) => h.replace('</main>', '</main><div style="height:300px"></div>')), /one-screen: the page runs 300px/);
  assert.match(await wrong((h) => h.replace(/(data-panel="third"[^]*?<div class="kit-panel-body">)/, '$1<div style="height:900px"></div>')), /one-screen: the panel "And the one/);
  const extra = '<section class="kit-panel"><h2>One more panel here</h2></section>';
  assert.match(await wrong((h) => h.replace('</section>\n    </div>', `</section>${extra}${extra}</div>`)), /dash-parts: 5 panels/);
  assert.match(await wrong((h) => h.replace('class="kit-reset"', 'class="other"')), /no \.kit-reset/);
});

test('pictures: a dashboard is taken as it opens and with something picked, then put back', async () => {
  const page = await plain();
  const shots = await storyShots(page, page.mainFrame(), path.join(root, 'shots'), 'desktop');
  assert.deepEqual(shots.map((s) => s.what), ['first screen, untouched', 'after picking "North. 90 sold"']);
  assert.equal(await page.locator('.kit-mark.hot').count(), 0);
  await page.close();
});

test("the words of a panel's title are read, though it is a template with braces in it", () => {
  assert.ok(appWords(content).includes('# leads the # items'));
});
