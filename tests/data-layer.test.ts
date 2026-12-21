// tools/app/dataLayer.js, the guard that ships in every app, run in a browser on a stand-in for Tableau; and the tool that installs it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Page } from 'playwright';
import { dataLayerState, install, queriesTableau, STUB, syncQueries } from '../tools/data-layer.ts';
import { checkStatic } from '../tools/lib/gate/static.ts';
import { dryRun } from '../tools/lib/dry-run.ts';
import type { AppQuery } from '../tools/lib/queries.ts';
import { tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

type Row = Record<string, unknown>;
const NAME = { fieldCaption: 'name' };
const SECONDS = { fieldCaption: 'split_time_seconds' };
const ROWS: Row[] = [{ name: 'Meb' }, { name: 'Ryan' }];
const METADATA = [{ fieldCaption: 'name', fieldRole: 'DIMENSION' }, { fieldCaption: 'mile_number', fieldRole: 'MEASURE' }, { fieldCaption: 'split_time_seconds', fieldRole: 'MEASURE' }];
const query = (q: Partial<AppQuery> = {}): AppQuery => ({ name: 'q', fields: [NAME], ...q });

interface Fake {
  rows?: Row[];
  sources?: string[];
  dimensions?: string[];
  noWorkbook?: boolean; // only the worksheet can list the data sources
  refuses?: string; // what queryAsync throws
}

/** A page with the data layer loaded, as an app's index.html loads it. `sent` and `calls` are what it asked Tableau. */
async function open(t: { after: (f: () => Promise<void>) => void }, queries: AppQuery[], { rows = ROWS, sources = ['marathon data'], dimensions, noWorkbook, refuses }: Fake = {}) {
  const page = await browser().newPage();
  t.after(() => page.close());
  await page.setContent('<!doctype html><html data-app-state="loading"><body><h1>My app</h1></body></html>');
  await page.addScriptTag({ content: `
    window.calls = [];
    (() => {
      const fake = ${JSON.stringify({ rows, sources, noWorkbook, refuses, metadata: METADATA })};
      const all = fake.sources.map((name, i) => ({
        id: 'sqlproxy.' + i, name,
        queryAsync: async (query, options) => {
          calls.push({ query, options, from: name });
          if (fake.refuses) throw new Error(fake.refuses);
          return { data: structuredClone(fake.rows) };
        },
        readMetadataAsync: async () => { calls.push('metadata'); return { data: fake.metadata, extraData: {} }; },
      }));
      const list = (by) => async () => { calls.push(by); return all; };
      window.tableau = { extensions: {
        initializeAsync: async () => { calls.push('initialize'); },
        workbook: fake.noWorkbook ? {} : { getAllDataSourcesAsync: list('workbook') },
        worksheetContent: { worksheet: { getDataSourcesAsync: list('worksheet') } },
      } };
    })();
    window.DATA_APP_QUERIES = ${JSON.stringify({ datasource: { luid: 'f0010f3b', name: 'marathon data', dimensions }, queries })};` });
  await page.addScriptTag({ path: 'tools/app/dataLayer.js' });
  return {
    page,
    get: (name = 'q') => page.evaluate((n) => (window as any).getData(n), name) as Promise<Row[]>,
    sent: async () => ((await page.evaluate('calls')) as any[]).filter((c) => c.query),
    calls: async () => ((await page.evaluate('calls')) as any[]).filter((c) => typeof c === 'string'),
  };
}

/** getData fails for this reason, and the page says so. */
async function fails({ page, get }: { page: Page; get: (name?: string) => Promise<Row[]> }, reason: RegExp, name?: string) {
  await assert.rejects(get(name), reason);
  assert.equal(await page.evaluate('document.documentElement.dataset.appState'), 'error');
  assert.match(await page.getByRole('alert').innerText(), reason);
}

test('D3: sends only the fields and filters, with the options beside them', async (t) => {
  const filters = [{ field: NAME, filterType: 'SET', values: ['Meb'] }];
  const app = await open(t, [query({ filters, options: { rowLimit: 5 }, expect: { uniqueKey: ['name'] } })]);
  assert.deepEqual(await app.get(), ROWS);
  assert.deepEqual(await app.sent(), [{ query: { fields: [NAME], filters }, options: { rowLimit: 5 }, from: 'marathon data' }]);
  assert.equal(await app.page.evaluate('document.documentElement.dataset.appState'), 'loading', '"ready" is for the app to say');
  assert.equal(await app.page.getByRole('alert').count(), 0);
});

test('starts Tableau and reads the metadata once, however many queries run', async (t) => {
  const app = await open(t, [query(), query({ name: 'b', filters: [] })]);
  await app.page.evaluate('Promise.all([getData("q"), getData("b")])');
  assert.deepEqual(await app.calls(), ['initialize', 'workbook', 'metadata']);
});

test('asks the worksheet for its data sources when the workbook cannot list them', async (t) => {
  const app = await open(t, [query()], { noWorkbook: true });
  assert.deepEqual(await app.get(), ROWS);
  assert.ok((await app.calls()).includes('worksheet'));
});

test('D8: finds the data source by its exact name, never just the first', async (t) => {
  const app = await open(t, [query()], { sources: ['marathon data (copy)', 'marathon data'] });
  await app.get();
  assert.equal((await app.sent())[0].from, 'marathon data');
  const wrong = await open(t, [query()], { sources: ['Marathon Data', 'other'] });
  await fails(wrong, /"marathon data".*found "Marathon Data", "other"/);
  assert.deepEqual(await wrong.sent(), []);
});

test('D4: refuses disaggregate without a reason, before asking Tableau', async (t) => {
  const app = await open(t, [query({ options: { disaggregate: true } })]);
  await fails(app, /disaggregate.*allowDisaggregate/);
  assert.deepEqual(await app.sent(), []);
});

test('D5: refuses an amount with no function, unless it is declared a dimension or the rows are meant to be raw', async (t) => {
  const fields = [NAME, SECONDS];
  await fails(await open(t, [query({ fields })]), /"split_time_seconds" has no function/);
  for (const ok of [
    await open(t, [query({ fields: [NAME, { ...SECONDS, function: 'SUM' }] })]),
    await open(t, [query({ fields })], { dimensions: ['split_time_seconds'] }),
    await open(t, [query({ fields, options: { disaggregate: true }, expect: { allowDisaggregate: 'one dot per record' } })]),
  ]) assert.deepEqual(await ok.get(), ROWS);
});

test('D5: does not ask for metadata when no field needs checking', async (t) => {
  const fields = [{ fieldCaption: 'mile_number' }, { ...SECONDS, function: 'SUM' }, { fieldCaption: 'pace', calculation: 'SUM([x])/2' }];
  const app = await open(t, [query({ fields })], { dimensions: ['mile_number'] });
  await app.get();
  assert.deepEqual(await app.calls(), ['initialize', 'workbook']);
});

test('D6: fails on the same results as the dry run', async (t) => {
  const cases: [string, AppQuery, Row[], RegExp | null][] = [
    // The marathon's loop 3: one row per record, so the names repeat.
    ['a repeated key', query({ options: { disaggregate: true }, expect: { allowDisaggregate: 'faster', uniqueKey: ['name'] } }), [...ROWS, ...ROWS, ...ROWS], /6 rows.*only 2 different "name"/],
    ['a key of two columns', query({ expect: { uniqueKey: ['name', 'mile'] } }), [{ name: 'Meb', mile: 1 }, { name: 'Meb', mile: 2 }], null],
    ['a key that is not in the result', query({ expect: { uniqueKey: ['nmae'] } }), ROWS, /no column "nmae"/],
    ['too few rows', query({ expect: { minRows: 3 } }), ROWS, /2 rows.*at least 3/],
    ['too many rows', query({ expect: { maxRows: 1 } }), ROWS, /more than 1 rows/],
    ['exactly maxRows', query({ expect: { maxRows: 2 } }), ROWS, null],
    ['no rows', query(), [], /no rows/],
    ['no rows, allowed', query({ expect: { minRows: 0, uniqueKey: ['name'] } }), [], null],
    ['a full rowLimit', query({ options: { rowLimit: 2 } }), ROWS, /rowLimit/],
    ['a top 2', query({ fields: [{ ...NAME, sortPriority: 1 }], options: { rowLimit: 2 }, expect: { maxRows: 2 } }), ROWS, null],
  ];
  await Promise.all(cases.map(async ([what, q, rows, reason]) => {
    const app = await open(t, [q], { rows });
    if (reason) {
      await fails(app, reason);
      assert.doesNotMatch(await app.page.getByRole('alert').innerText(), /Meb|Ryan/, 'no data in the message');
    } else assert.deepEqual(await app.get(), rows, what);
    const issues = await dryRun([q], async () => ({ data: rows }));
    assert.equal(issues.length > 0, reason !== null, `the dry run disagrees on ${what}`);
  }));
});

test('D7: the same query is sent once, and no caller can spoil the rows for the next', async (t) => {
  const app = await open(t, [query(), query({ name: 'again' }), query({ name: 'other', filters: [] })]);
  const second = await app.page.evaluate(`(async () => {
    const [first] = await Promise.all([getData('q'), getData('q'), getData('again')]);
    first[0].name = 'spoilt';
    first.push({ name: 'extra' });
    return getData('q');
  })()`);
  assert.deepEqual(second, ROWS);
  assert.equal((await app.sent()).length, 1);
  await app.get('other');
  assert.equal((await app.sent()).length, 2);
});

test('D7: queries that share an answer are each checked against their own expect', async (t) => {
  const app = await open(t, [query(), query({ name: 'strict', expect: { minRows: 3 } })]);
  await app.get();
  await fails(app, /"strict".*at least 3/, 'strict');
  assert.equal((await app.sent()).length, 1);
});

test('D19: asks for one row more than maxRows, unless the query has its own rowLimit', async (t) => {
  const app = await open(t, [query({ expect: { maxRows: 400 } }), query({ name: 'own', options: { rowLimit: 10 }, expect: { maxRows: 400 } })]);
  await app.get();
  await app.get('own');
  assert.deepEqual((await app.sent()).map((s) => s.options), [{ rowLimit: 401 }, { rowLimit: 10 }]);
});

test('a name that is not in queries.json fails and lists the ones that are', async (t) => {
  await fails(await open(t, [query(), query({ name: 'splits' })]), /"runers".*"q", "splits"/, 'runers');
});

test('shows what Tableau said when it refuses a query, each failure once', async (t) => {
  const app = await open(t, [query(), query({ name: 'b', filters: [] })], { refuses: 'internal-error <b>' });
  await fails(app, /"q": internal-error <b>/);
  await assert.rejects(app.get());
  await assert.rejects(app.get('b'));
  assert.equal((await app.page.getByRole('alert').innerText()).match(/internal-error/g)!.length, 2);
});

test('syncQueries writes queries.json as a script, and only when it changes', () => {
  const content = tmpDir();
  assert.throws(() => syncQueries(content), /queries\.json/);
  const write = (name: string) => fs.writeFileSync(path.join(content, 'queries.json'), JSON.stringify({ datasource: { name }, queries: [] }));
  const script = path.join(content, 'src', 'queries.js');
  const loaded = () => {
    const window: any = {};
    new Function('window', fs.readFileSync(script, 'utf8'))(window);
    return window.DATA_APP_QUERIES;
  };
  write('</script>');
  syncQueries(content);
  assert.deepEqual(loaded(), { datasource: { name: '</script>' }, queries: [] });
  assert.doesNotMatch(fs.readFileSync(script, 'utf8'), /<\/script/, 'safe to inline');
  fs.utimesSync(script, 1, 1);
  syncQueries(content);
  assert.equal(fs.statSync(script).mtimeMs, 1000, 'rewritten for nothing');
  write('b');
  syncQueries(content);
  assert.equal(loaded().datasource.name, 'b');
});

test('install copies dataLayer.js, and dataLayerState says if it was edited since', () => {
  const content = tmpDir();
  const copy = path.join(content, 'src', 'dataLayer.js');
  assert.equal(dataLayerState(content), 'missing');
  assert.match(install(content), /write queries\.json next/);
  assert.equal(dataLayerState(content), 'ok');
  assert.ok(!fs.existsSync(path.join(content, 'src', 'queries.js')));
  fs.writeFileSync(path.join(content, 'queries.json'), '{"queries":[]}');
  assert.match(install(content), /src\/queries\.js/);
  fs.writeFileSync(copy, fs.readFileSync(copy, 'utf8').replaceAll('\n', '\r\n'));
  assert.equal(dataLayerState(content), 'ok', 'line endings are not an edit');
  fs.appendFileSync(copy, '// tweak');
  assert.equal(dataLayerState(content), 'changed');
  install(content);
  assert.equal(dataLayerState(content), 'ok');
});

test("install, run straight after the scaffold, moves the starter's own script aside and loads the data layer, so the Data Gate's first save passes", () => {
  // The marathon's loop 01: the save hook failed three times on the starter's readMetadataAsync and on index.html, code the Builder never wrote.
  const runDir = tmpDir('starter-');
  const content = path.join(runDir, 'app', 'App', 'Packages', 'com.x', 'content');
  const stash = path.join(runDir, 'tmp', 'starter');
  const starter = '// Starter\ntableau.extensions.initializeAsync().then(async () => {\n  const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();\n  console.log(await ds.readMetadataAsync());\n});\n';
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'src', 'app.js'), starter);
  fs.writeFileSync(path.join(content, 'src', 'chart.js'), '// queryAsync is only named in this comment\nwindow.draw = () => {};\n');
  fs.writeFileSync(path.join(content, 'index.html'), '<html>\r\n  <body>\r\n    <script src="./src/tableau.extensions.1.latest.min.js"></script>\r\n    <script src="src/app.js"></script>\r\n    <script src="src/chart.js"></script>\r\n  </body>\r\n</html>\r\n');
  const said = install(content, stash);
  assert.match(said, /^installed src\/dataLayer\.js; write queries\.json next/);
  assert.match(said, /moved src\/app\.js out of the app/);
  assert.equal(fs.readFileSync(path.join(stash, 'src', 'app.js'), 'utf8'), starter);
  assert.equal(fs.readFileSync(path.join(content, 'src', 'app.js'), 'utf8'), STUB);
  assert.match(fs.readFileSync(path.join(content, 'src', 'chart.js'), 'utf8'), /window\.draw/, 'a comment is not a query');
  const html = fs.readFileSync(path.join(content, 'index.html'), 'utf8');
  assert.equal(html, '<html>\r\n  <body>\r\n    <script src="./src/tableau.extensions.1.latest.min.js"></script>\r\n    <script src="src/queries.js"></script>\r\n    <script src="src/dataLayer.js"></script>\r\n    <script src="src/app.js"></script>\r\n    <script src="src/chart.js"></script>\r\n  </body>\r\n</html>\r\n');

  // The Builder writes queries.json, and the Gate has nothing to say about files it didn't write.
  fs.writeFileSync(path.join(content, 'queries.json'), JSON.stringify({ datasource: { luid: 'x', name: 'y' }, queries: [{ name: 'q', fields: [{ fieldCaption: 'name' }] }] }));
  const ours = checkStatic(runDir, content).filter((i) => !['queries.json', 'q'].includes(i.query));
  assert.deepEqual(ours, []);

  // Again, as the old step told the Builder: nothing more moves, and the order is kept.
  assert.equal(install(content, stash), 'installed src/dataLayer.js and src/queries.js');
  assert.equal(fs.readFileSync(path.join(content, 'index.html'), 'utf8'), html);
  assert.deepEqual(fs.readdirSync(path.join(stash, 'src')), ['app.js']);
  assert.ok(queriesTableau('ds.queryAsync(q)'));
  assert.ok(!queriesTableau('/* ds.queryAsync(q) */ const url = "http://x"; // readMetadataAsync'));
});

test("install leaves index.html alone when Tableau's library isn't first, and says so", () => {
  const content = tmpDir();
  fs.writeFileSync(path.join(content, 'index.html'), '<script src="src/app.js"></script><script src="src/tableau.extensions.1.latest.min.js"></script>');
  assert.match(install(content), /index\.html doesn't load Tableau's library before its other scripts/);
  assert.equal(fs.readFileSync(path.join(content, 'index.html'), 'utf8'), '<script src="src/app.js"></script><script src="src/tableau.extensions.1.latest.min.js"></script>');
});
