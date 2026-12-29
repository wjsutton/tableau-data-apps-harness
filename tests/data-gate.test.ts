import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main } from '../tools/data-gate.ts';
import { readConfig } from '../tools/lib/config.ts';
import { install } from '../tools/data-layer.ts';
import type { Card } from '../tools/lib/card.ts';
import type { Issue } from '../tools/lib/dry-run.ts';
import type { Fact } from '../tools/lib/facts.ts';
import { diagnose, reconcile } from '../tools/lib/gate/reconcile.ts';
import { readReports } from '../tools/lib/gate/report.ts';
import { checkSchema } from '../tools/lib/gate/schema.ts';
import { checkStatic, MAX_LITERAL_ROWS } from '../tools/lib/gate/static.ts';
import { appHash, queryHash, type AppQuery, type Ask } from '../tools/lib/queries.ts';
import { TableauError } from '../tools/lib/tableau-rest.ts';
import { makeTdsx, noHyper, tmpDir } from './helpers.ts';

const GOOD = 'tests/fixtures/data-gate/good';
const lf = (file: string) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const lines = (issues: Issue[]) => issues.map((i) => `${i.query}: ${i.problem}. ${i.fix}.`);

/** The known-good app in a run folder of its own, with the harness's files installed. */
function goodRun() {
  const root = tmpDir('data-gate-');
  const runDir = path.join(root, 'runs', 'r1');
  const content = path.join(runDir, 'app', 'Splits', 'Packages', 'com.x', 'content');
  fs.mkdirSync(runDir, { recursive: true });
  for (const f of ['data-profile.md', 'facts.json']) fs.copyFileSync(path.join(GOOD, f), path.join(runDir, f));
  fs.cpSync(path.join(GOOD, 'content'), content, { recursive: true });
  install(content);
  const at = (file: string) => path.join(content, file);
  return {
    root, runDir, content,
    write: (file: string, text: string) => fs.writeFileSync(at(file), text),
    patch: (file: string, pairs: [string, string][]) => {
      let text = lf(at(file));
      for (const [find, replace] of pairs) {
        assert.equal(text.split(find).length, 2, `${find} is in ${file} once`);
        text = text.replace(find, () => replace);
      }
      fs.writeFileSync(at(file), text);
    },
    edit: (change: (file: any) => void) => {
      const file = JSON.parse(lf(at('queries.json')));
      change(file);
      fs.writeFileSync(at('queries.json'), JSON.stringify(file));
    },
    static: (options?: { scripts?: boolean }) => lines(checkStatic(runDir, content, options)),
  };
}

// Tier 1: no data needed.

test('tier 1 passes the known-good app, its palette, ticks, column settings and comments included', () => {
  const r = goodRun();
  assert.deepEqual(r.static(), []);
  fs.rmSync(path.join(r.runDir, 'data-profile.md'));
  assert.deepEqual(r.static(), [], 'with no data-profile.md, the data source is taken as given');
});

test('tier 1: a missing or broken queries.json is an issue, not a crash', () => {
  const r = goodRun();
  r.write('queries.json', '{"queries": [');
  assert.match(r.static().join('\n'), /^queries\.json: it is not valid JSON: .*\. Correct the JSON\.$/);
  fs.rmSync(path.join(r.content, 'queries.json'));
  assert.match(r.static().join('\n'), /^queries\.json: there is no such file in content\/\./);
  for (const body of ['null', '[]', '{}', '{"datasource": 1, "queries": [null, 1, {"name": "a"}]}']) {
    r.write('queries.json', body);
    assert.ok(r.static().length, body);
  }
});

test('tier 1: a font file is refused, in the package or not, and one inside the stylesheet is not', () => {
  const r = goodRun();
  const face = (src: string) => r.write('fonts-test.css', `@font-face { font-family: Lora; src: ${src} format("woff2"); }\n.a { background: url(paper.png); }`);
  const fonts = () => r.static().filter((l) => /loads a font/.test(l));
  face('url(data:font/woff2;base64,d09GMg==)');
  assert.deepEqual(fonts(), []);
  face('url("fonts/lora.woff2")');
  assert.match(fonts().join(), /^fonts-test\.css: it loads a font from fonts\/lora\.woff2, which Tableau blocks\. Run npx tsx tools\/fonts\.ts/);
  r.write('fonts-test.css', '@import url("https://fonts.googleapis.com/css2?family=Lora");');
  assert.equal(fonts().length, 1);
});

test('tier 1: every part of queries.json has its own rule', () => {
  const r = goodRun();
  const good = lf(path.join(r.content, 'queries.json'));
  const only = (pattern: RegExp, change: (file: any) => void) => {
    r.write('queries.json', good);
    r.edit(change);
    const found = r.static();
    assert.equal(found.length, 1, `${change}: ${found.join('\n')}`);
    assert.match(found[0], pattern);
  };
  only(/^queries\.json: data-profile\.md doesn't mention "other", so this may be another data source/, (f) => { f.datasource.name = 'other'; });
  only(/"datasource" needs a "luid" and a "name"/, (f) => { delete f.datasource.luid; });
  only(/datasource\.dimensions is not a list/, (f) => { f.datasource.dimensions = 'mile_number'; });
  only(/query 2 has no name/, (f) => { delete f.queries[1].name; });
  only(/^splits: "fields" is not a list of fields/, (f) => { f.queries[1].fields = [{ caption: 'name' }]; });
  only(/^splits: "filters" is not a list/, (f) => { f.queries[1].filters = [{ field: { fieldCaption: 'name' }, filterType: 'TOP', howMany: 3 }]; });
  only(/^splits: it has "sort", which nothing reads/, (f) => { f.queries[1].sort = 'name'; });
  only(/^splits: options has an unknown key "maxRows"\. Use only disaggregate, rowLimit\./, (f) => { f.queries[1].options = { maxRows: 5 }; });
  only(/^splits: options\.rowLimit is "5"\. Make it a whole number above 0\./, (f) => { f.queries[1].options = { rowLimit: '5' }; });
  only(/^splits: expect has an unknown key "uniqueKeys"/, (f) => { f.queries[1].expect = { uniqueKeys: ['name'] }; });
  only(/^splits: expect\.maxNullRate is 5\. Make it a number from 0 to 1\./, (f) => { f.queries[1].expect.maxNullRate = 5; });
  only(/^splits: disaggregate:true returns one row per record/, (f) => { f.queries[1].options = { disaggregate: true }; });
});

test("tier 1: dataLayer.js must be the harness's own copy", () => {
  const r = goodRun();
  fs.appendFileSync(path.join(r.content, 'src', 'dataLayer.js'), '// mine\n');
  assert.deepEqual(r.static(), ["src/dataLayer.js: it is not the harness's own copy. Run npx tsx tools/data-layer.ts install --run r1."]);
  fs.rmSync(path.join(r.content, 'src', 'dataLayer.js'));
  assert.match(r.static()[0], /^src\/dataLayer\.js: it is missing\. Run npx tsx/);
});

test('tier 1 reads inline scripts as well as files, and gives the line in the file', () => {
  const r = goodRun();
  const rows = JSON.stringify(Array(MAX_LITERAL_ROWS + 1).fill({ name: 'a' }));
  r.patch('index.html', [['<p id="total"></p>', `<p id="total"></p>\n<script>\nds['queryAsync']({});</script><script type="application/json">{"rows": ${rows}}</script>`]]);
  assert.deepEqual(r.static().map((l) => l.split('. ')[0]), [
    'index.html: line 12 uses queryAsync, which only src/dataLayer.js may',
    `index.html: line 12 has a literal array of ${MAX_LITERAL_ROWS + 1} rows`,
  ]);
  const short = goodRun();
  short.write('src/extra.js', `const rows = ${JSON.stringify(Array(MAX_LITERAL_ROWS).fill([1, 2]))}; const names = ${JSON.stringify(Array(60).fill('a label'))};`);
  assert.deepEqual(short.static(), []);
});

test('tier 1: a secret is named by kind and line, never shown', () => {
  const r = goodRun();
  const secret = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'c2lnbmF0dXJlLWhlcmU'].join('.');
  r.write('src/styles.css', `\n/* ${secret} */`);
  assert.deepEqual(r.static(), ['src/styles.css: line 2 looks like a secret (jwt). Remove it: anyone who opens the app can read it.']);
});

test("tier 1: index.html loads the scripts in order; a save doesn't check that yet", () => {
  const r = goodRun();
  const [queries, app] = ['    <script src="src/queries.js"></script>\n', '    <script src="src/app.js"></script>\n'];
  r.patch('index.html', [[app, ''], [queries, app + queries]]);
  assert.match(r.static().join('\n'), /^index\.html: it loads its scripts in the wrong order\. Load Tableau's library, src\/queries\.js and src\/dataLayer\.js, in that order, before any other script\.$/);
  r.patch('index.html', [[queries, `<!-- ${queries} -->`]]);
  assert.match(r.static().join('\n'), /^index\.html: it doesn't load src\/queries\.js\./);
  assert.deepEqual(r.static({ scripts: false }), []);
});

// Tier 2: made-up columns, no Hyper.

const COLUMNS = [['name', 'TEXT'], ['gender', 'TEXT'], ['mile_number', 'DOUBLE'], ['secs', 'BIG_INT'], ['ran_on', 'DATE']].map(([name, type]) => ({ name, type }));
const f = (fieldCaption: string, fn?: string) => ({ fieldCaption, ...(fn && { function: fn }) });
const schema = (q: Partial<AppQuery>, dimensions = ['mile_number']) => lines(checkSchema({ datasource: { luid: 'l', name: 'n', dimensions }, queries: [{ name: 'q', fields: [f('name')], ...q }] }, COLUMNS));

test('tier 2: field names, in fields, filters, fieldToMeasure and dimensions', () => {
  const byGendr = { field: f('gendr'), filterType: 'SET', values: ['Male'] };
  assert.deepEqual(schema({ fields: [f('name'), f('gendr')], filters: [byGendr] }), ['q: the data source has no field "gendr". The closest name is "gender".']);
  assert.match(schema({ filters: [byGendr] })[0], /no field "gendr"/);
  assert.match(schema({ filters: [{ field: f('name'), filterType: 'TOP', howMany: 3, fieldToMeasure: f('sec', 'SUM') }] })[0], /no field "sec"\. The closest name is "secs"/);
  assert.match(schema({}, ['Mile Number'])[0], /^datasource\.dimensions: the data source has no field "Mile Number"\. The closest name is "mile_number"/);
  assert.match(schema({ fields: [f('Name')] })[0], /no field "Name"\. The closest name is "name"/);
});

test('tier 2: functions suit the type, and amounts have one', () => {
  for (const fn of ['SUM', 'AVG', 'MEDIAN', 'STDEV', 'VAR']) {
    assert.match(schema({ fields: [f('ran_on', fn)] })[0], new RegExp(`^q: ${fn} of "ran_on", which is DATE, not a number`));
    assert.match(schema({ fields: [f('mile_number', fn)] })[0], new RegExp(`${fn} of "mile_number", which datasource\\.dimensions says is a category`));
    assert.deepEqual(schema({ fields: [f('secs', fn)] }), []);
  }
  for (const fn of ['COUNT', 'COUNTD', 'MIN', 'MAX']) assert.deepEqual(schema({ fields: [f('name', fn), f('mile_number', fn)] }), []);
  assert.match(schema({ filters: [{ field: f('name', 'SUM'), filterType: 'QUANTITATIVE_NUMERICAL' }] })[0], /SUM of "name"/);
  assert.match(schema({ fields: [f('name'), f('secs')] })[0], /^q: "secs" is a number with no function, so Tableau would group by it/);
  assert.match(schema({ fields: [f('mile_number')] }, [])[0], /"mile_number" is a number with no function/);
  assert.deepEqual(schema({ fields: [f('name'), f('secs')], expect: { allowDisaggregate: 'a dot per record' } }), []);
  assert.deepEqual(schema({ filters: [{ field: f('secs'), filterType: 'QUANTITATIVE_NUMERICAL', quantitativeFilterType: 'MAX', max: 600 }] }), [], 'a filter on each record');
  assert.match(schema({ filters: [{ field: f('name'), filterType: 'TOP', howMany: 3, fieldToMeasure: f('secs') }] })[0], /the TOP filter ranks by "secs" with no function/);
  assert.deepEqual(schema({ fields: [{ fieldCaption: 'pace', calculation: 'SUM([secs])/26.2' }], filters: [{ field: { calculation: '[nothing]' }, filterType: 'SET', values: [1] }] }), [], 'calculations are left alone');
});

test('tier 2: repeated fields and repeated names', () => {
  assert.deepEqual(schema({ fields: [f('secs', 'SUM'), f('secs', 'AVG')] }), []);
  assert.deepEqual(schema({ fields: [f('secs', 'SUM'), { ...f('secs', 'SUM'), fieldAlias: 'total' }] }), ['q: "SUM(secs)" is in fields twice. Remove one.']);
  assert.deepEqual(schema({ fields: [{ ...f('name'), fieldAlias: 'x' }, { ...f('gender'), fieldAlias: 'x' }] }), ['q: "x" is in fields twice. Remove one.']);
  const q = { name: 'q', fields: [f('name')] };
  assert.deepEqual(lines(checkSchema({ datasource: { luid: 'l', name: 'n' }, queries: [q, q, q] }, COLUMNS)), ['q: more than one query has this name. Give each its own.']);
});

test('tier 2: a filter beside a TOP filter must say "context"', () => {
  const top = { field: f('name'), filterType: 'TOP', howMany: 3, fieldToMeasure: f('secs', 'SUM'), direction: 'TOP' };
  const men = { field: f('gender'), filterType: 'SET', values: ['Male'] };
  assert.match(schema({ filters: [men, top] })[0], /^q: the filter on "gender" is beside a TOP filter and doesn't say "context"\. Add "context": true/);
  for (const context of [true, false]) assert.deepEqual(schema({ filters: [{ ...men, context }, top] }), []);
  assert.deepEqual([schema({ filters: [men] }), schema({ filters: [top] })], [[], []]);
});

// Tier 2 with a Data card: the UN age file, where 237 countries sit beside 54 groupings of them.

const AGE = ['location', 'location_type', 'period'].map((name) => ({ name, type: 'TEXT' })).concat(['year', 'working_age', 'births', 'ratio'].map((name) => ({ name, type: 'BIG_INT' })));
const CARD: Card = {
  source: { status: 'supplied', credit: 'UN' }, changes: [], grain: ['location', 'location_type', 'year'], time: { field: 'year', forecast_from: 2024 },
  levels: { field: 'location_type', total: 'world', adds_up: ['country'] },
  measures: { working_age: { kind: 'stock', unit: 'people' }, births: { kind: 'flow', unit: 'births' }, ratio: { kind: 'rate', unit: '%' } },
};
const only = (field: string, ...values: unknown[]) => ({ field: f(field), filterType: 'SET', values, exclude: false });
const but = (field: string, ...values: unknown[]) => ({ ...only(field, ...values), exclude: true });
const COUNTRIES = only('location_type', 'country');
const withCard = (fields: object[], filters: object[] = [], { card = CARD, ...q }: Partial<AppQuery> & { card?: Card } = {}) =>
  lines(checkSchema({ datasource: { luid: 'l', name: 'n', dimensions: ['year'] }, queries: [{ name: 'q', fields: fields as AppQuery['fields'], filters: filters as AppQuery['filters'], ...q }] }, AGE, card));

test('a Data card: sums and averages that mean nothing are refused', () => {
  const wrong = (why: RegExp, ...q: Parameters<typeof withCard>) => {
    const found = withCard(...q);
    assert.equal(found.length, 1, found.join('\n'));
    assert.match(found[0], why);
  };
  const people = f('working_age', 'SUM');
  const overlap = /^q: SUM of "working_age" counts some rows more than once: "location_type" holds totals beside the rows they are made of\. Filter "location_type" to one of "world", "country"\.$/;
  wrong(overlap, [f('year'), people]);
  wrong(overlap, [f('location'), f('year'), people]);
  wrong(overlap, [f('location_type'), f('year'), people]);
  wrong(overlap, [f('year'), people], [only('location_type', 'region')]);
  wrong(overlap, [f('year'), people], [only('location_type', 'country', 'world')]);
  wrong(overlap, [f('year'), people], [but('location_type', 'world')]);
  wrong(/^q: SUM of "working_age" adds up a count taken again at each "year", so the same people or things count many times\. Group by "year", or filter it to one value\.$/, [f('location'), people], [COUNTRIES]);
  wrong(/^q: AVG of "ratio", a rate: .*divide/, [f('year'), f('ratio', 'AVG')], [COUNTRIES]);
  wrong(/^q: the TOP filter ranks by a wrong number: SUM of "working_age" adds up/, [f('location'), f('location_type'), f('year'), people],
    [{ ...COUNTRIES, context: true }, { field: f('location'), filterType: 'TOP', howMany: 5, fieldToMeasure: people, direction: 'TOP' }]);
});

test('a Data card: fair questions pass', () => {
  const people = f('working_age', 'SUM');
  const year = { field: f('year'), filterType: 'QUANTITATIVE_NUMERICAL', quantitativeFilterType: 'RANGE', min: 2050, max: 2050 };
  const fine: Parameters<typeof withCard>[] = [
    [[f('year'), people], [COUNTRIES]],
    [[f('year'), people], [only('location_type', 'world')]],
    [[f('location'), people], [COUNTRIES, only('year', 2050)]],
    [[f('location'), people], [COUNTRIES, year]],
    [[f('location'), f('location_type'), f('year'), f('ratio', 'AVG'), people]],
    [[f('location'), f('year'), people], [only('location_type', 'region')]], // they overlap, but nothing is added up
    [[f('location'), f('births', 'SUM')], [COUNTRIES]],
    [[f('year'), f('ratio', 'MAX'), f('working_age', 'MIN')]],
    [[f('year'), people], [], { expect: { allowMixed: 'shows how far the groupings overlap' } }],
    [[f('location'), f('working_age')], [], { options: { disaggregate: true }, expect: { allowDisaggregate: 'a dot per record' } }],
    [[f('location'), f('location_type'), f('year'), people],
      [{ ...COUNTRIES, context: true }, { ...only('year', 2050), context: true }, { field: f('location'), filterType: 'TOP', howMany: 5, fieldToMeasure: people, direction: 'TOP' }]],
  ];
  for (const q of fine) assert.deepEqual(withCard(...q), []);
});

test('a Data card: a total that sits among the rows it totals', () => {
  const card: Card = { ...CARD, grain: ['location', 'year'], levels: { field: 'location', total: 'World', adds_up: 'rest' } };
  const people = f('working_age', 'SUM');
  const ask = (...filters: object[]) => withCard([f('year'), people], filters, { card });
  assert.match(ask()[0], /"location" holds totals.*Leave "World" out with a filter on "location", or keep only "World"/);
  assert.match(ask(only('location', 'World', 'France'))[0], /holds totals/);
  for (const filter of [but('location', 'World'), only('location', 'World'), only('location', 'France', 'Spain')]) assert.deepEqual(ask(filter), []);
  assert.deepEqual(withCard([f('location'), f('year'), people], [], { card }), []);
});

test('a Data card that is not settled yet still stops double counting, and no card changes nothing', () => {
  const draft: Card = { ...CARD, measures: { working_age: { kind: null, unit: null } } };
  assert.match(withCard([f('location'), f('working_age', 'SUM')], [], { card: draft })[0], /counts some rows more than once/);
  assert.deepEqual(withCard([f('location'), f('working_age', 'SUM')], [COUNTRIES], { card: draft }), []);
  assert.deepEqual(lines(checkSchema({ datasource: { luid: 'l', name: 'n' }, queries: [{ name: 'q', fields: [f('location'), f('ratio', 'AVG')] }] }, AGE)), []);
});

// Tier 4: answers made up here. The first question is the query itself, the second its grand total.

const SPLITS: AppQuery = { name: 'splits', fields: [f('name'), f('secs', 'SUM')], expect: { controlTotals: ['secs'], rowsEqualDistinct: 'name' } };
async function tier4(secs: number[], grand: Record<string, unknown> | null, { q = {}, facts = null }: { q?: Partial<AppQuery>; facts?: Fact[] | null } = {}) {
  const asked: unknown[][] = [];
  const rows = secs.map((v, i) => ({ name: `runner ${i}`, 'SUM(secs)': v, name_or_null: i ? `runner ${i}` : null }));
  const ask: Ask = async (...args) => {
    asked.push(args);
    return { data: asked.length === 1 ? rows : grand ? [grand] : [] };
  };
  return { found: lines(await reconcile([{ ...SPLITS, ...q }], ask, facts)), asked };
}
const totalFact = (value: number, check = {}): Fact => ({ id: 'Q7', kind: 'quality', claim: 'worded any way', value, unit: null, check: { fields: [f('secs', 'SUM')], ...check }, caveat: null });
const MEN = [{ field: f('gender'), filterType: 'SET', values: ['Male'] }];

test('tier 4 asks one grand total with the same filters and no dimensions or options', async () => {
  const { found, asked } = await tier4([10, 20], { 'SUM(secs)': 30, 'COUNTD(name)': 2 }, { q: { filters: MEN, options: { rowLimit: 9 } } });
  assert.deepEqual(found, []);
  assert.deepEqual(asked[0], [{ fields: SPLITS.fields, filters: MEN }, { rowLimit: 9 }]);
  assert.deepEqual(asked[1], [{ fields: [f('secs', 'SUM'), f('name', 'COUNTD')], filters: MEN }]);
  assert.deepEqual((await tier4([], null)).found, [], 'no rows on either side');
  assert.equal((await tier4([1], null, { q: { expect: { uniqueKey: ['name'] } } })).asked.length, 0, 'nothing to reconcile');
});

test('tier 4 says what the size of a mismatch means', async () => {
  const of = async (total: number) => (await tier4([10, 20], { 'SUM(secs)': total, 'COUNTD(name)': 2 })).found.join('\n');
  assert.equal(await of(15), 'splits: "secs" adds up to 30, but the source\'s total with the same filters is 15 (exactly 2x): the data is loaded more than once, or mixes two grains. Filter to one copy or one grain.');
  assert.match(await of(22), /\(1\.364x\): some rows count more than once, or the function is wrong\./);
  assert.match(await of(40), /\(0\.75x\): rows are missing\./);
  assert.match(await of(0), /is 0: they should be equal\./);
  assert.deepEqual([diagnose(0.3, 0.1).ratio, diagnose(30, 29.9).ratio], [' (exactly 3x)', ' (1.003x)']);
});

test('tier 4 allows for floating point, but not for a small real difference', async () => {
  const run = async (rows: number[], total: number) => (await tier4(rows, { 'SUM(secs)': total, 'COUNTD(name)': rows.length })).found.length;
  assert.equal(await run([0.1, 0.2], 0.3), 0);
  assert.equal(await run([1e9, -1e9, 0.1], 0.1), 0);
  assert.equal(await run([40640, 1], 40640), 1);
});

test('tier 4 compares with the quality Fact, matched by its check, only when there are no filters', async () => {
  const run = async (fact: Fact, q = {}) => (await tier4([10, 20], { 'SUM(secs)': 30, 'COUNTD(name)': 2 }, { facts: [fact], q })).found;
  assert.match((await run(totalFact(15))).join('\n'), /^splits: "secs" adds up to 30, but the quality Fact Q7 says 15 \(exactly 2x\): .*quality-facts\.ts again/);
  assert.deepEqual(await run(totalFact(30)), []);
  assert.deepEqual(await run(totalFact(15), { filters: MEN }), []);
  const others = [{ filters: MEN }, { count: 'rows' }, { fields: [f('secs', 'MAX')] }, { fields: [f('name'), f('secs', 'SUM')] }].map((check) => totalFact(15, check));
  for (const other of [...others, { ...totalFact(15), kind: 'insight' as const }, { ...totalFact(15), check: null }]) assert.deepEqual(await run(other), []);
});

test("tier 4: rowsEqualDistinct against the source's own count, leaving null out as COUNTD does", async () => {
  const q = { expect: { rowsEqualDistinct: 'name' } };
  assert.deepEqual((await tier4([1, 2], { 'COUNTD(name)': 3 }, { q })).found, ['splits: 2 rows, but the source has 3 distinct "name" values with the same filters (0.6667x): rows are missing. Check the filters, and that every group comes back.']);
  const withNull = { fields: [{ ...f('name'), fieldAlias: 'name_or_null' }], expect: { rowsEqualDistinct: 'name_or_null' } };
  assert.deepEqual((await tier4([1, 2, 3], { 'COUNTD(name)': 2 }, { q: withNull })).found, []);
});

test("tier 4: a query that can't be reconciled says what to change", async () => {
  const run = async (q: Partial<AppQuery>) => (await tier4([10, 20], { 'SUM(secs)': 30, 'COUNTD(name)': 2 }, { q })).found.join('\n');
  assert.match(await run({ options: { rowLimit: 2 } }), /^splits: rowLimit stops at 2 rows, so controlTotals and rowsEqualDistinct can't be checked\. Pick the rows with a TOP filter instead/);
  assert.match(await run({ filters: [{ field: f('secs', 'SUM'), filterType: 'QUANTITATIVE_NUMERICAL' }] }), /the filter on SUM\(secs\) keeps only some groups/);
  assert.match(await run({ expect: { controlTotals: ['miles'] } }), /controlTotals names "miles", which isn't in its fields/);
  assert.match(await run({ expect: { rowsEqualDistinct: 'SUM(secs)' } }), /rowsEqualDistinct names "SUM\(secs\)", which isn't a plain field/);
  assert.match(await run({ fields: [f('name'), { ...f('secs'), calculation: '[x]' }], expect: { controlTotals: ['secs'] } }), /"secs", which is a calculation/);
});

// The command, on the six runners of the parity fixture. Nothing here reaches Tableau.

const skip = noHyper();
function gateRun() {
  const r = goodRun();
  makeTdsx(path.join(r.runDir, 'data', 'splits.tdsx'));
  const said: string[] = [];
  const asked: unknown[][] = [];
  let answer = async (): Promise<{ data: Record<string, unknown>[] }> => ({ data: [{ pace: 1 }] });
  const connect = async (luid: string) => ({ ask: (q: unknown, options: unknown) => { asked.push([luid, q, options]); return answer(); }, secret: 'the-session-token', close: async () => {} });
  const gates = (file: string) => path.join(r.runDir, 'gates', file);
  return {
    ...r, said, asked, gates,
    answers: (next: typeof answer) => { answer = next; },
    read: (file: string) => JSON.parse(fs.readFileSync(gates(file), 'utf8')),
    go: async (...args: string[]) => { said.length = 0; return main(['--run', 'r1', ...args], { root: r.root, say: (m) => said.push(m), connect }); },
  };
}
const PACE = { name: 'pace', fields: [{ fieldCaption: 'pace', calculation: 'SUM([split_time_seconds])/26.2' }] };

test('the known-good app passes every tier, and the report and log say so', { skip }, async () => {
  const r = gateRun();
  assert.equal(await r.go(), 0, r.said.join('\n'));
  assert.deepEqual(r.said, ['PASS tier=4: 3 queries, 0 sent to Tableau']);
  const { at, ...report } = r.read('data-00-1.json');
  const { queries } = JSON.parse(lf(path.join(r.content, 'queries.json')));
  assert.ok(Math.abs(Date.now() - Date.parse(at)) < 60_000);
  assert.deepEqual(report, {
    gate: 'data', loop: '00', attempt: 1, trigger: 'run', app_hash: appHash(r.content), passed: true, tier: 4, issues: [],
    query_hashes: Object.fromEntries(queries.map((q: AppQuery) => [q.name, queryHash(q)])), engine: 'hyper', vds_queries: 0,
  });
  assert.equal(lf(r.gates('log.md')), `- ${at} data loop 00 attempt 1: passed tier 4 (reconcile) (data-00-1.json)\n`);
  assert.deepEqual([r.asked, fs.existsSync(path.join(r.runDir, 'vds-queries.jsonl'))], [[], false]);
});

const BAD: { name: string; tier: number; file: string; patch: [string, string][]; issue: string }[] = JSON.parse(fs.readFileSync('tests/fixtures/data-gate/bad.json', 'utf8'));
for (const bad of BAD)
  test(`known-bad app, caught at tier ${bad.tier}: ${bad.name}`, { skip }, async () => {
    const r = gateRun();
    r.patch(bad.file, bad.patch);
    assert.equal(await r.go(), 3, r.said.join('\n'));
    const { tier, passed, issues } = r.read('data-00-1.json');
    assert.deepEqual([tier, passed, issues.length], [bad.tier, false, 1], r.said.join('\n'));
    assert.match(lines(issues)[0], new RegExp(bad.issue));
    assert.match(r.said[0], new RegExp(`^FAIL tier=${bad.tier} \\(.*\\): 1 issue\n- `));
  });

test('queries.js follows queries.json before the app is hashed', { skip }, async () => {
  const r = gateRun();
  r.edit((file) => { file.queries[0].name = 'renamed'; });
  assert.equal(await r.go('--tier', '1'), 0);
  assert.match(fs.readFileSync(path.join(r.content, 'src', 'queries.js'), 'utf8'), /"renamed"/);
  assert.equal(r.read('data-00-1.json').app_hash, appHash(r.content));
  assert.match(r.said[0], /^PASS tier=1: 3 queries, 0 sent to Tableau\. Run it without --tier before you publish$/);
});

test('trying fewer tiers while writing the queries uses up no attempts', { skip }, async () => {
  const r = gateRun();
  r.edit((f) => { f.queries[0].fields[0].fieldCaption = 'nmae'; });
  for (const tier of ['3', '3', '3', '3', '4']) {
    assert.equal(await r.go('--loop', '02', '--tier', tier), 3);
    assert.doesNotMatch(r.said.join('\n'), /STOP/);
  }
  assert.deepEqual(readReports(r.runDir, '02').map((x) => [x.trigger, x.attempt]), [...Array(4).fill(['check', 0]), ['run', 1]]);
});

test('a loop gets gate_attempts failures, then is told to stop; saves and other loops do not count', { skip }, async () => {
  const r = gateRun();
  fs.writeFileSync(path.join(r.runDir, 'phases.log'), '2026-12-19T10:00:00Z START build 01\n2026-12-19T11:00:00Z END build 01\n2026-12-19T12:00:00Z START build 02\n');
  r.write('queries.json', '{');
  const codes = [await r.go('--loop', '01'), await r.go('--trigger', 'save'), await r.go(), await r.go()];
  assert.deepEqual(codes, [3, 3, 3, 3]);
  assert.doesNotMatch(r.said.join('\n'), /STOP/);
  assert.equal(await r.go(), 3);
  assert.equal(r.said[1], "STOP: 3 failed attempts in loop 02, and a loop gets 3. Don't publish this loop. Reply with what still fails.");
  assert.deepEqual(readReports(r.runDir, '02').map((x) => [x.trigger, x.attempt]), [['save', 0], ['run', 1], ['run', 2], ['run', 3]]);
  assert.equal(await r.go('--trigger', 'save'), 3);
  assert.doesNotMatch(r.said.join('\n'), /STOP/);
  assert.deepEqual(fs.readdirSync(r.gates('')).sort(), ['data-01-1.json', ...[1, 2, 3, 4, 5].map((n) => `data-02-${n}.json`), 'log.md']);
  assert.match(lf(r.gates('log.md')).split('\n')[1], / data loop 02 save: FAILED tier 1 \(static\), 1 issue: queries\.json \(data-02-1\.json\)$/);
});

test('in the last loop, a failure says where the last queries that passed are', { skip }, async () => {
  const r = gateRun();
  fs.cpSync(path.join(r.runDir, 'app'), path.join(r.runDir, 'tmp', 'loop-01', 'app'), { recursive: true });
  r.write('queries.json', '{');
  await r.go('--loop', '02');
  assert.doesNotMatch(r.said.join('\n'), /last loop/);
  const last = String(readConfig().max_loops).padStart(2, '0');
  await r.go('--loop', last);
  assert.match(r.said.at(-1)!, /^This is the last loop\..* loop 01, .*: runs\/r1\/tmp\/loop-01\/app\/Splits\/Packages\/com\.x\/content\/queries\.json$/);
  await r.go('--loop', last, '--trigger', 'save');
  assert.doesNotMatch(r.said.join('\n'), /last loop/);
});

test('--trigger save stops at tier 2, without the script tags, and starts Hyper only for a new extract', { skip }, async () => {
  const r = gateRun();
  r.write('index.html', '<!doctype html><p>half written</p>');
  r.edit((file) => { file.queries[2].filters[0].values = ['male']; }); // tier 3 would catch this
  assert.equal(await r.go('--trigger', 'save'), 0, r.said.join('\n'));
  assert.equal(r.read('data-00-1.json').tier, 2);
  const kept = r.read('metadata.json');
  fs.writeFileSync(r.gates('metadata.json'), JSON.stringify({ ...kept, columns: [{ name: 'only_this', type: 'TEXT' }] }));
  assert.equal(await r.go('--trigger', 'save'), 3, 'the kept field names are used');
  fs.writeFileSync(r.gates('metadata.json'), JSON.stringify({ extract: 'another', columns: [] }));
  assert.equal(await r.go('--trigger', 'save'), 0, "another extract's are not");
  assert.deepEqual(r.read('metadata.json'), kept);
});

test("a query Hyper can't translate is asked of Tableau once, counted, and kept until it changes", { skip }, async () => {
  const r = gateRun();
  r.edit((file) => { file.queries.push(PACE); });
  assert.equal(await r.go('--loop', '02'), 0, r.said.join('\n'));
  assert.equal(r.said[0], 'PASS tier=4: 4 queries, 1 sent to Tableau');
  assert.deepEqual(r.asked, [['00000000-0000-4000-8000-000000000001', { fields: PACE.fields }, undefined]]);
  assert.equal(r.read('data-02-1.json').vds_queries, 1);
  assert.match(fs.readFileSync(path.join(r.runDir, 'vds-queries.jsonl'), 'utf8'), /"tool":"data-gate","loop":"02","queries":1/);

  r.edit((file) => { file.queries[3].expect = { maxRows: 1 }; });
  assert.equal(await r.go('--loop', '02'), 0, r.said.join('\n'));
  assert.deepEqual([r.asked.length, r.read('data-02-2.json').vds_queries], [1, 0], 'only "expect" changed');
  r.edit((file) => { file.queries[3].fields[0].calculation = 'SUM([split_time_seconds])/42.2'; });
  assert.equal(await r.go('--loop', '02'), 0);
  assert.equal(r.asked.length, 2, 'the query changed');
  assert.equal(Object.keys(r.read('cache.json').answers).length, 7, 'a full pass keeps only the answers in use: 4 queries and 3 grand totals');
});

test('an unchanged query is answered from the cache, not Hyper', { skip }, async () => {
  const r = gateRun();
  assert.equal(await r.go('--tier', '3'), 0);
  const kept = r.read('cache.json');
  for (const hash of Object.keys(kept.answers)) kept.answers[hash] = [];
  fs.writeFileSync(r.gates('cache.json'), JSON.stringify(kept));
  assert.equal(await r.go('--tier', '3'), 3);
  assert.match(r.said[0], /no rows came back/);
  fs.writeFileSync(r.gates('cache.json'), JSON.stringify({ ...kept, extract: 'another' }));
  assert.equal(await r.go('--tier', '3'), 0);
});

test('a query Tableau refuses is an issue; no answer for any other reason is an error, not an attempt', { skip }, async () => {
  const r = gateRun();
  r.edit((file) => { file.queries.push(PACE); });
  r.answers(async () => { throw new TableauError('HTTP 400: bad calculation near the-session-token', 400); });
  assert.equal(await r.go(), 3);
  assert.match(r.said[0], /- pace: the query is refused: HTTP 400: bad calculation near \[REDACTED\]\./);
  assert.ok(!JSON.stringify(r.read('data-00-1.json')).includes('the-session-token'));
  r.answers(async () => { throw new TableauError('HTTP 429: quota', 429); });
  await assert.rejects(r.go(), /429/);
  const noSignIn = async () => { throw new TableauError('missing environment variable(s)'); };
  await assert.rejects(main(['--run', 'r1'], { root: r.root, say: () => {}, connect: noSignIn }), /missing environment/);
  assert.equal(readReports(r.runDir, '00').length, 1);
  assert.equal(fs.readFileSync(path.join(r.runDir, 'vds-queries.jsonl'), 'utf8').trim().split('\n').length, 2, 'refused queries count');
});

test('wrong arguments and a run without an extract are errors', async () => {
  const r = goodRun();
  const go = (...args: string[]) => main(args, { root: r.root, say: () => {} });
  await assert.rejects(go(), /--run <run-id> is required/);
  await assert.rejects(go('--run', 'r1', '--tier', '5'), /--tier is 1, 2, 3 or 4/);
  await assert.rejects(go('--run', 'r1', '--loop', '2'), /--loop is two digits/);
  await assert.rejects(go('--run', 'r1', '--trigger', 'hook'), /--trigger is save/);
  await assert.rejects(go('--run', 'r1'), /expected one \.tdsx in .*, found 0; the Data Gate checks against the published extract$/);
});
