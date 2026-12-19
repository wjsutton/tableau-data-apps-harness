import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { TableauRest } from '../tools/lib/tableau-rest.ts';
import { contentDir, localShots, main, tryApp, type Vds } from '../tools/local-app.ts';
import { tmpDir } from './helpers.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

function run(script: string) {
  const runDir = tmpDir('local-app-');
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), '<!doctype html><html data-app-state="loading"><body><button>Men</button><p id="out"></p><script src="src/tableau.extensions.1.latest.min.js"></script><script src="src/app.js"></script>');
  fs.writeFileSync(path.join(content, 'src', 'tableau.extensions.1.latest.min.js'), 'throw new Error("the real library ran")');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), script);
  return { runDir, outDir: path.join(runDir, 'tmp', 'local') };
}
const APP = `
  const out = document.getElementById('out');
  const ask = async (gender) => {
    const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();
    out.textContent = (await ds.queryAsync({ fields: [{ fieldCaption: 'name' }], filters: gender })).data[0].name;
  };
  document.querySelector('button').onclick = () => ask('Male');
  tableau.extensions.initializeAsync().then(() => ask('All')).then(() => { document.documentElement.dataset.appState = 'ready'; }, () => { document.documentElement.dataset.appState = 'error'; });`;

test('runs the real app code on answers from the query function', async () => {
  const { runDir, outDir } = run(APP);
  const asked: any[] = [];
  const query = async (q: any) => { asked.push(q.filters); return { data: [{ name: `first of ${q.filters}` }] }; };
  const shots = [{ name: 'full', steps: [] }, { name: 'filter-men', steps: [{ click: 'Men' }], expect: [{ text: 'first of Male' }] }];
  const results = await tryApp({ browser, content: contentDir(runDir), shots, query, outDir, settleMs: 0 });
  assert.deepEqual(results.map((r) => [r.file, r.checks.every((c) => c.ok)]), [['full.png', true], ['filter-men.png', true]]);
  assert.deepEqual(asked, ['All', 'All', 'Male']);
  assert.deepEqual(fs.readdirSync(outDir).sort(), ['filter-men.png', 'full.png']);
});

test('a query Tableau refuses is a failed check with the reason, not an empty result', async () => {
  const { runDir, outDir } = run(APP);
  const query = async () => { throw new Error('unknown field "nmae"'); };
  const [full] = await tryApp({ browser, content: contentDir(runDir), shots: [{ name: 'full', steps: [] }], query, outDir, settleMs: 0 });
  assert.ok(full.checks.some((c) => !c.ok && /query refused: unknown field "nmae"/.test(c.found)), JSON.stringify(full.checks));
});

test("queryAsync's options reach the query function, as they reach Tableau", async () => {
  // The marathon's loop 3: without disaggregate this grouped to 297 rows here, but Tableau returned 7,315.
  const { runDir, outDir } = run(`
    tableau.extensions.initializeAsync().then(async () => {
      const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();
      await ds.queryAsync({ fields: [{ fieldCaption: 'name' }] }, { disaggregate: true });
      await ds.queryAsync({ fields: [{ fieldCaption: 'name' }] });
      document.documentElement.dataset.appState = 'ready';
    });`);
  const asked: unknown[] = [];
  const query = async (_q: unknown, options: unknown) => { asked.push(options); return { data: [] }; };
  await tryApp({ browser, content: contentDir(runDir), shots: [{ name: 'full', steps: [] }], query, outDir, settleMs: 0 });
  assert.deepEqual(asked, [{ disaggregate: true }, undefined]);
});

test("localShots runs the run's interactions.json, then the builder's own file", () => {
  const runDir = tmpDir();
  const own = path.join(runDir, 'tmp', 'mine.json');
  const interactions = path.join(runDir, 'interactions.json');
  const entry = (name: string, text: string) => ({ name, expect: [{ text }] });
  const names = (filters?: string) => localShots(runDir, filters).map((s) => [s.name, (s.expect?.[0] as any)?.text]);
  fs.mkdirSync(path.dirname(own));
  fs.writeFileSync(own, JSON.stringify([entry('men', 'mine'), entry('extra', 'b')]));
  assert.deepEqual(names(), [['full', undefined]]);
  assert.deepEqual(names(own), [['full', undefined], ['filter-men', 'mine'], ['filter-extra', 'b']]);

  fs.writeFileSync(interactions, JSON.stringify([entry('men', 'theirs')]));
  assert.deepEqual(names(), [['full', undefined], ['filter-men', 'theirs']]);
  assert.deepEqual(names(own), [['full', undefined], ['filter-men', 'theirs'], ['filter-men-2', 'mine'], ['filter-extra', 'b']]);
  assert.deepEqual(names(interactions), [['full', undefined], ['filter-men', 'theirs']], 'the same file twice runs once');
});

// The command itself, on the six runners of the parity fixture. Nothing here reaches Tableau.
const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;
const LUID = '00000000-0000-0000-0000-000000000000';
const RUNNERS = (options: string) => `
  tableau.extensions.initializeAsync().then(async () => {
    const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();
    const { data } = await ds.queryAsync({ fields: [{ fieldCaption: 'name' }] }${options});
    document.getElementById('out').textContent = data.length + ' runners';
    document.documentElement.dataset.appState = 'ready';
  }).catch(() => { document.documentElement.dataset.appState = 'error'; });`;

function cliRun(script: string, queries?: object[]) {
  const root = tmpDir('local-app-');
  const { runDir } = run(script);
  const to = path.join(root, 'runs', 'r1');
  fs.cpSync(runDir, to, { recursive: true });
  fs.mkdirSync(path.join(to, 'data'));
  const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', 'tests/fixtures/hyper-parity/splits.csv', path.join(to, 'data', 'splits.tdsx')], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  fs.writeFileSync(path.join(to, 'interactions.json'), JSON.stringify([{ name: 'count', expect: [{ text: '6 runners' }] }]));
  if (queries) fs.writeFileSync(path.join(contentDir(to), 'queries.json'), JSON.stringify({ queries }));
  const said: string[] = [];
  const asked: unknown[] = [];
  const connect = async (): Promise<Vds> => ({ ask: async (...args) => { asked.push(args); return { data: [{ pace: 1 }] }; }, secret: 'tok', close: async () => {} });
  return { to, said, asked, go: (...args: string[]) => main(['--run', 'r1', ...args], { root, say: (m) => said.push(m), connect }) };
}

test("the marathon's loop-3 bug fails locally, on Hyper, without asking Tableau", { skip: noHyper }, async () => {
  const good = cliRun(RUNNERS(''));
  assert.equal(await good.go(), 0, good.said.join('\n'));
  assert.match(good.said.at(-1)!, /1 different queries on hyper, 0 sent to Tableau/);
  const bad = cliRun(RUNNERS(', { disaggregate: true }'));
  assert.equal(await bad.go(), 3);
  assert.match(bad.said[0], /"6 runners"/);
  assert.deepEqual([good.asked, bad.asked], [[], []]);
});

test('a wrong query in queries.json stops it before the app loads', { skip: noHyper }, async () => {
  const runners = { name: 'runners', fields: [{ fieldCaption: 'name' }], options: { disaggregate: true }, expect: { uniqueKey: ['name'], maxRows: 10 } };
  const bad = cliRun(RUNNERS(''), [runners]);
  assert.equal(await bad.go(), 3);
  assert.match(bad.said.join('\n'), /^FAIL tier=3 \(dry run\): 1 issue\n- runners: 130 rows, expected at most 10; 6 distinct "name" values/);
  assert.ok(!fs.existsSync(path.join(bad.to, 'tmp', 'local')), 'the app was loaded anyway');
  const good = cliRun(RUNNERS(''), [{ ...runners, options: {} }]);
  assert.equal(await good.go(), 0, good.said.join('\n'));
});

test("a query Hyper can't translate goes to Tableau once, is counted, and needs --datasource", { skip: noHyper }, async () => {
  const pace = { name: 'pace', fields: [{ fieldCaption: 'pace', calculation: 'SUM([split_time_seconds])/26.2' }] };
  const without = cliRun(RUNNERS(''), [pace]);
  assert.equal(await without.go(), 3);
  assert.match(without.said[0], /can't check locally: "pace" is a calculation.*--datasource <LUID>/);
  const withIt = cliRun(RUNNERS(''), [pace, { ...pace, name: 'again' }]);
  assert.equal(await withIt.go('--datasource', LUID), 0, withIt.said.join('\n'));
  assert.deepEqual([without.asked.length, withIt.asked.length], [0, 1]);
  assert.match(fs.readFileSync(path.join(withIt.to, 'vds-queries.jsonl'), 'utf8'), /"tool":"local-app","loop":null,"queries":1/);
});

test('--engine vds asks Tableau every query, and needs --datasource', { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''));
  await assert.rejects(r.go('--engine', 'vds'), /--datasource needs the LUID/);
  assert.equal(await r.go('--engine', 'vds', '--datasource', LUID), 3); // the stand-in always answers one row
  assert.equal(r.asked.length, 1);
});

test('contentDir needs exactly one app', () => {
  assert.throws(() => contentDir(tmpDir()), /found 0/);
});

test('queryDatasource sends the query with the session token, and throws on a reply without rows', async (t) => {
  let seen: any;
  let reply: object = { data: [{ a: 1 }] };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; }).on('end', () => {
      seen = { url: req.url, auth: req.headers['x-tableau-auth'], body: JSON.parse(body) };
      res.end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const rest = new TableauRest({ server: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, site: 's', patName: 'n', patValue: 'v' });
  rest.token = 'tok';
  assert.deepEqual(await rest.queryDatasource('luid', { fields: [] }), { data: [{ a: 1 }] });
  assert.deepEqual(seen, { url: '/api/v1/vizql-data-service/query-datasource', auth: 'tok', body: { datasource: { datasourceLuid: 'luid' }, query: { fields: [] } } });
  await rest.queryDatasource('luid', { fields: [] }, { disaggregate: true });
  assert.deepEqual((seen as any).body.options, { disaggregate: true });
  reply = { errorCode: '400803' };
  await assert.rejects(rest.queryDatasource('luid', {}), /no rows.*400803/);
});
