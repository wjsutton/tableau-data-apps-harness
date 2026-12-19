import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { TableauRest } from '../tools/lib/tableau-rest.ts';
import { contentDir, localShots, tryApp } from '../tools/local-app.ts';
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
