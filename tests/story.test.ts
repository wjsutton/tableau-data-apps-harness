import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { install as installData, STUB } from '../tools/data-layer.ts';
import { installApp, installKit } from '../tools/kit.ts';
import { buildStory, freshStory, hardToFollow, installStory, storyStale } from '../tools/story.ts';
import { appWords } from '../tools/lib/app-words.ts';
import { MAX_LITERAL_ROWS, rowsInData } from '../tools/lib/gate/static.ts';
import { scriptsOf } from '../tools/lib/story-source.ts';
import { useBrowser } from './helpers.ts';

const browser = useBrowser();
// Inside the repo, as a run is, so that the build finds node_modules.
fs.mkdirSync('tmp', { recursive: true });
const root = fs.mkdtempSync(path.join('tmp', 'story-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const content = path.join(root, 'App', 'Packages', 'id', 'content');
fs.mkdirSync(path.join(content, 'src'), { recursive: true });
fs.writeFileSync(path.join(content, 'index.html'), '<!doctype html><html lang="en"><head><title>t</title></head><body>\n<script src="src/dataLayer.js"></script>\n</body></html>');
fs.writeFileSync(path.join(content, 'src', 'dataLayer.js'), "window.getData = async () => Array.from({ length: 12 }, (_, i) => ({ name: 'Ferry ' + i, year: 1960 + i, value: 30 + i * 5 }));");
installKit(content);
installStory(content);
const story = path.join(root, 'App', 'story');

test('the template builds without a warning, into one plain script', async () => {
  assert.equal(storyStale(content), true);
  const said = await buildStory(content);
  assert.equal(said.split('\n').length, 1, said);
  assert.equal(storyStale(content), false);
  assert.doesNotMatch(fs.readFileSync(path.join(content, 'src', 'story.js'), 'utf8'), /^\s*(import|export)\b|\bimport\(/m);
});

for (const still of [false, true])
  test(`it runs in a sandbox with no origin, ${still ? 'still' : 'moving'}: same marks, tooltip, names and words for a screen reader`, async () => {
    const page = await browser().newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: still ? 'reduce' : 'no-preference' });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('http://app.test/**', (r) => {
      const file = path.join(content, new URL(r.request().url()).pathname);
      return r.fulfill({ contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)], body: fs.readFileSync(file) });
    });
    await page.route('http://host.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<iframe sandbox="allow-scripts" style="width:1100px;height:760px" src="http://app.test/index.html"></iframe>' }));
    await page.goto('http://host.test/');
    const frame = page.frames()[1];
    await frame.waitForSelector('[data-app-state="ready"]');
    if (still) {
      assert.deepEqual(await frame.evaluate(() => [...document.querySelectorAll('.kit-still')].map((s) => [s.querySelectorAll('.kit-mark').length, s.querySelectorAll('.kit-label').length])), [[12, 0], [12, 1]]);
    } else {
      const marks = '.kit-stage .kit-mark';
      await frame.evaluate((m) => document.querySelectorAll<HTMLElement>(m).forEach((n) => { n.dataset.born = 'first'; }), marks);
      const at = () => frame.evaluate((m) => document.querySelector(m)!.getBoundingClientRect().y - document.querySelector('.kit-stage')!.getBoundingClientRect().y, marks);
      const before = await at();
      await frame.locator('.kit-step').nth(1).evaluate((n) => n.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(1300);
      assert.equal(await frame.locator('.kit-stage .kit-mark[data-born]').count(), 12, 'the marks were made again');
      assert.ok(Math.abs((await at()) - before) > 40, 'the marks did not move');
      assert.equal(await frame.locator('.kit-stage .kit-label').textContent(), 'Ferry 11');
      assert.equal(await frame.locator('.kit-stage-body .kit-sr').textContent(), 'the highest value picked out');
      assert.equal(await frame.evaluate(() => document.querySelector('.kit-stage-body')!.firstElementChild!.className), 'kit-sr', 'the finding comes after the marks');
      assert.equal(await frame.evaluate(() => [...document.querySelectorAll('.kit-stage-body text')].filter((t) => !t.closest('[aria-hidden]')).length), 0);
      const placed = await frame.evaluate(async () => {
        const kit = (window as any).Kit, labels = kit.labels;
        let n = 0;
        kit.labels = (...a: unknown[]) => { n++; return labels(...a); };
        document.fonts.dispatchEvent(new Event('loadingdone'));
        await new Promise((r) => setTimeout(r, 100));
        kit.labels = labels;
        return n;
      });
      assert.ok(placed > 0, 'names are not placed again when a font arrives');
      assert.match(await frame.evaluate(() => getComputedStyle(document.querySelector('.kit-stage')!, '::after').content), /an item/);
      await frame.locator(marks).first().focus();
      assert.match(await frame.locator('.kit-tip').innerText(), /Ferry 0\s+1960/);
      await page.keyboard.press('ArrowRight');
      assert.match(await frame.locator('.kit-tip').innerText(), /Ferry 1\s+1961/);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });

test('the title screen is up while Tableau is still answering, and an error leaves it there', async () => {
  const page = await browser().newPage({ viewport: { width: 1200, height: 800 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('http://app.test/**', (r) => {
    const name = new URL(r.request().url()).pathname, file = path.join(content, name);
    const body = name.endsWith('dataLayer.js') ? 'window.getData = () => new Promise((yes, no) => { window.answer = yes; window.fail = no; });' : fs.readFileSync(file);
    return r.fulfill({ contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)], body });
  });
  const state = () => page.evaluate(() => ({ ready: document.documentElement.dataset.appState ?? null, hook: !!document.querySelector('.kit-hook')?.checkVisibility(), story: !!document.querySelector('.kit-story'), below: !!document.getElementById('story') }));
  await page.goto('http://app.test/index.html');
  assert.deepEqual(await state(), { ready: 'loading', hook: true, story: false, below: true });
  await page.evaluate("window.answer(Array.from({ length: 12 }, (_, i) => ({ name: 'Ferry ' + i, year: 1960 + i, value: 30 + i * 5 })))");
  await page.waitForSelector('[data-app-state="ready"]');
  assert.deepEqual(await state(), { ready: 'ready', hook: true, story: true, below: true });
  assert.equal(await page.locator('.kit-stage .kit-mark').count(), 12);
  await page.goto('http://app.test/index.html');
  await page.evaluate("window.fail(new Error('no'))");
  await page.waitForTimeout(100);
  assert.deepEqual(await state(), { ready: 'loading', hook: true, story: false, below: false });
  await page.goto('http://app.test/index.html');
  await page.evaluate('window.answer([])');
  await page.waitForSelector('[data-app-state="ready"]');
  assert.deepEqual(await state(), { ready: 'ready', hook: true, story: false, below: true });
  assert.match(await page.locator('#story').innerText(), /no rows/);
  assert.doesNotMatch(await page.content(), /NaN|Infinity/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('a beat can draw a different chart on a phone, with the same marks', async () => {
  const chart = path.join(story, 'Chart.svelte');
  const good = fs.readFileSync(chart, 'utf8');
  const line = 'best: { Picture: Values, place: placeValues },';
  assert.ok(good.includes(line));
  const column = '(rows, c) => ({ at: (item) => ({ x: 77, y: 20 + rows.indexOf(item) * 20 }) })';
  fs.writeFileSync(chart, good.replace(line, `best: { Picture: Values, place: placeValues, phone: { Picture: Timeline, place: (rows, c) => ({ ...placeTimeline(rows, c), ...(${column})(rows, c) }) } },`));
  await buildStory(content);
  const across = async (width: number) => {
    const page = await browser().newPage({ viewport: { width, height: 844 } });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('http://app.test/**', (r) => {
      const file = path.join(content, new URL(r.request().url()).pathname);
      return r.fulfill({ contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(file)], body: fs.readFileSync(file) });
    });
    await page.goto('http://app.test/index.html');
    await page.waitForSelector('[data-app-state="ready"]');
    const marks = page.locator('.kit-stage .kit-mark');
    await marks.evaluateAll((all) => all.forEach((n) => { (n as HTMLElement).dataset.born = 'first'; }));
    await page.locator('.kit-step').nth(1).evaluate((n) => n.scrollIntoView({ block: 'end' }));
    await page.locator('.kit-stage-body .kit-sr', { hasText: 'the highest value picked out' }).waitFor({ state: 'attached' });
    await page.waitForTimeout(1300);
    const seen = await marks.evaluateAll((all) => ({ kept: all.filter((n) => (n as HTMLElement).dataset.born).length, columns: new Set(all.map((n) => { const b = n.getBoundingClientRect(); return Math.round(b.x + b.width / 2); })).size }));
    await page.close();
    assert.deepEqual(errors, []);
    return seen;
  };
  try {
    const [phone, desktop] = await Promise.all([across(390), across(1200)]);
    assert.deepEqual(phone, { kept: 12, columns: 1 });
    assert.equal(desktop.kept, 12);
    assert.ok(desktop.columns > 1, 'the desktop drew the phone chart');
  } finally {
    fs.writeFileSync(chart, good);
    await buildStory(content);
  }
});

test('the key draws a hollow and a faint swatch as the marks are drawn', async () => {
  const app = path.join(story, 'App.svelte');
  const good = fs.readFileSync(app, 'utf8');
  const changed = good.replace("colour: 'var(--accent)' }]", "colour: 'rgb(1, 2, 3)', outline: true, faded: 0.4 }]");
  assert.notEqual(changed, good);
  fs.writeFileSync(app, changed);
  await buildStory(content);
  const page = await browser().newPage({ reducedMotion: 'reduce' });
  await page.route('http://app.test/**', (r) => r.fulfill({ path: path.join(content, new URL(r.request().url()).pathname) }));
  try {
    await page.goto('http://app.test/index.html');
    await page.waitForSelector('[data-app-state="ready"]');
    const look = await page.locator('.kit-legend i').first().evaluate((n) => { const s = getComputedStyle(n); return [s.borderTopColor, s.borderTopStyle, s.backgroundColor, s.opacity]; });
    assert.deepEqual(look, ['rgb(1, 2, 3)', 'solid', 'rgba(0, 0, 0, 0)', '0.4']);
  } finally {
    await page.close();
    fs.writeFileSync(app, good);
    await buildStory(content);
  }
});

test('the words are read from story/, not from the bundle', () => {
  const words = appWords(content);
  assert.ok(words.includes('Scroll to begin'));
  assert.ok(words.includes('the highest value picked out'));
  assert.ok(!words.some((w) => /svelte|https:/i.test(w)), words.join('|'));
});

test('a change is built by the next check, and a broken one is named', () => {
  const app = path.join(story, 'App.svelte');
  const good = fs.readFileSync(app, 'utf8');
  fs.writeFileSync(app, good.replace('Method, caveats, source.', 'Where the numbers come from.'));
  assert.equal(storyStale(content), true);
  freshStory(content);
  assert.match(fs.readFileSync(path.join(content, 'src', 'story.js'), 'utf8'), /Where the numbers come from/);
  fs.writeFileSync(app, good.replace('</footer>', ''));
  assert.throws(() => freshStory(content), /does not build[^]*(footer|App\.svelte)/);
  fs.writeFileSync(app, good);
});

test('a data file or a picture that changes makes the story stale too, and README.md does not', async () => {
  const extra = ['map.json', 'boat.png'].map((f) => path.join(story, f));
  for (const f of extra) {
    await buildStory(content);
    fs.writeFileSync(f, Buffer.from([1, 0, 200]));
    assert.equal(storyStale(content), true, `${f} was added`);
    await buildStory(content);
    fs.writeFileSync(f, Buffer.from([1, 0, 201]));
    assert.equal(storyStale(content), true, `${f} was changed`);
  }
  for (const f of extra) fs.rmSync(f);
  await buildStory(content);
  fs.appendFileSync(path.join(story, 'README.md'), '\n');
  assert.equal(storyStale(content), false);
});

test('a file that is too long, or that README.md leaves out, is named', () => {
  assert.deepEqual(hardToFollow(story), []);
  const extra = path.join(story, 'pictures', 'Genres.svelte');
  fs.writeFileSync(extra, '<p>a</p>\n'.repeat(151));
  assert.deepEqual(hardToFollow(story), ['README.md does not say what pictures/Genres.svelte is for', 'pictures/Genres.svelte is 151 lines, over 150: split it by job']);
  fs.rmSync(extra);
});

const page = (own: string) => `<!doctype html><html lang="en"><head><title>t</title></head><body>\n<script src="src/tableau.extensions.1.latest.min.js"></script>\n${own}</body></html>`;
function scaffold(name: string, appJs: string): string {
  const dir = path.join(root, name, 'Packages', 'id', 'content');
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page('<script src="src/app.js"></script>\n'));
  fs.writeFileSync(path.join(dir, 'src', 'app.js'), appJs);
  installData(dir, path.join(root, name, 'starter'));
  return dir;
}

test('a new app starts in Svelte, in place of the stub, and it builds', async () => {
  const dir = scaffold('New', 'worksheet.queryAsync();');
  assert.equal(fs.readFileSync(path.join(dir, 'src', 'app.js'), 'utf8'), STUB);
  installApp(dir);
  assert.ok(fs.existsSync(path.join(root, 'New', 'story', 'README.md')));
  assert.ok(!fs.existsSync(path.join(dir, 'src', 'app.js')));
  assert.match(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), /<html data-app-state="loading" lang="en">/);
  assert.deepEqual([...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/src="src\/([^"]+\.js)"/g)].map((m) => m[1]),
    ['tableau.extensions.1.latest.min.js', 'queries.js', 'dataLayer.js', 'kit.js', 'story.js']);
  assert.match(await buildStory(dir), /^built src\/story\.js, \d+ KB$/);
});

test('an app already written in plain JavaScript stays so, and --plain asks for one', () => {
  for (const [name, js, plain] of [['Old', 'draw();', false], ['Plain', 'worksheet.queryAsync();', true]] as const) {
    const dir = scaffold(name, js);
    const before = fs.readFileSync(path.join(dir, 'src', 'app.js'), 'utf8');
    installApp(dir, plain);
    installApp(dir, plain);
    assert.ok(!fs.existsSync(path.join(root, name, 'story')));
    assert.equal(fs.readFileSync(path.join(dir, 'src', 'app.js'), 'utf8'), before);
    assert.match(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), /src\/kit\.js[^]*src\/app\.js/);
  }
});

test('installing again leaves the app alone', () => {
  const app = path.join(story, 'App.svelte'), html = path.join(content, 'index.html');
  fs.appendFileSync(app, '<!-- mine -->');
  const before = fs.readFileSync(html, 'utf8');
  installStory(content);
  assert.match(fs.readFileSync(app, 'utf8'), /mine/);
  assert.equal(fs.readFileSync(html, 'utf8'), before);
});

test('scripts keep their line numbers', () => {
  assert.equal(scriptsOf('A.svelte', '<p>a</p>\n<script>\nlet x;\n</script>\n').split('\n')[2], 'let x;');
});

test('rows in a data file of the story are found; the outlines of a map may stay', () => {
  const many = <T>(one: (i: number) => T) => Array.from({ length: MAX_LITERAL_ROWS + 1 }, (_, i) => one(i));
  const said = (value: unknown) => rowsInData('a.json', JSON.stringify(value)).map((f) => f.problem).join();
  assert.match(said(many((i) => ({ name: `Ferry ${i}`, value: i }))), /list of 21 rows/);
  assert.match(said({ deep: { rows: many((i) => [i, i]) } }), /list of 21 rows/);
  assert.equal(said(many((i) => i)), '');
  const map = (properties: object) => ({ type: 'FeatureCollection', features: many(() => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [many((i) => [i, i])] } })) });
  assert.equal(said(map({ name: 'Fife' })), '');
  assert.match(said(map({ name: 'Fife', sales: 4 })), /21 map shapes carry numbers/);
  assert.equal(said({ type: 'Topology', arcs: many(() => many((i) => [i, i])), objects: { all: { type: 'GeometryCollection', geometries: many(() => ({ type: 'Polygon', arcs: [[1]], properties: { name: 'Fife' } })) } } }), '');
  const csv = (n: number) => rowsInData('a.csv', `name,value\n${'a,1\n'.repeat(n)}`).length;
  assert.deepEqual([csv(MAX_LITERAL_ROWS), csv(MAX_LITERAL_ROWS + 1)], [0, 1]);
});
