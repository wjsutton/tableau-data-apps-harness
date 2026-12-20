import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { install } from '../tools/data-layer.ts';
import { TableauRest } from '../tools/lib/tableau-rest.ts';
import { contentDir, localShots, main, tryApp, type Vds } from '../tools/local-app.ts';
import { main as a11yGate } from '../tools/a11y-gate.ts';
import { readA11yReports } from '../tools/lib/gate/report.ts';
import { tmpDir } from './helpers.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

function run(script: string) {
  const runDir = tmpDir('local-app-');
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), '<!doctype html><html lang="en" data-app-state="loading"><title>Splits</title><body><button style="min-width:30px;min-height:30px">Men</button><p id="out"></p><script src="src/tableau.extensions.1.latest.min.js"></script><script src="src/app.js"></script>');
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

test('a script or stylesheet that is missing is a failed check, as it is on the published app', async () => {
  const { runDir, outDir } = run(APP);
  const query = async () => ({ data: [{ name: 'a' }] });
  const noErrors = async () => (await tryApp({ browser, content: contentDir(runDir), shots: [{ name: 'full', steps: [] }], query, outDir, settleMs: 200 }))[0].checks;
  const index = path.join(contentDir(runDir), 'index.html');
  fs.appendFileSync(index, '<link rel="icon" href="/favicon.ico">');
  assert.deepEqual(await noErrors(), [], 'the icon and the stand-in for the library are not missing');
  fs.appendFileSync(index, '<script src="src/gone.js"></script><link rel="stylesheet" href="gone.css?v=2">');
  const [missing] = await noErrors();
  assert.equal(missing?.ok, false);
  for (const file of [/Failed to load resource.* gone\.js/, /Failed to load resource.* gone\.css/]) assert.match(missing.found, file);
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

function cliRun(script: string, queries?: object[], datasource?: object) {
  const root = tmpDir('local-app-');
  const { runDir } = run(script);
  const to = path.join(root, 'runs', 'r1');
  fs.cpSync(runDir, to, { recursive: true });
  fs.mkdirSync(path.join(to, 'data'));
  const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', 'tests/fixtures/hyper-parity/splits.csv', path.join(to, 'data', 'splits.tdsx')], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  fs.writeFileSync(path.join(to, 'interactions.json'), JSON.stringify([{ name: 'count', expect: [{ text: '6 runners' }] }]));
  if (queries) fs.writeFileSync(path.join(contentDir(to), 'queries.json'), JSON.stringify({ datasource, queries }));
  const said: string[] = [];
  const asked: unknown[] = [];
  const connect = async (): Promise<Vds> => ({ ask: async (...args) => { asked.push(args); return { data: [{ pace: 1 }] }; }, metadata: async () => { asked.push('metadata'); return { data: [{ fieldCaption: 'place', fieldRole: 'MEASURE' }] }; }, secret: 'tok', close: async () => {} });
  return { to, said, asked, go: (...args: string[]) => main(['--run', 'r1', ...args], { root, say: (m) => said.push(m), connect }) };
}

test("the marathon's loop-3 bug fails locally, on Hyper, without asking Tableau", { skip: noHyper }, async () => {
  const good = cliRun(RUNNERS(''));
  assert.equal(await good.go(), 0, good.said.join('\n'));
  assert.match(good.said.join('\n'), /1 different queries on hyper, 0 sent to Tableau/);
  const bad = cliRun(RUNNERS(', { disaggregate: true }'));
  assert.equal(await bad.go(), 3);
  assert.match(bad.said[0], /"6 runners"/);
  assert.deepEqual([good.asked, bad.asked], [[], []]);
});

test('a number on the first screen that is no Fact fails, once the run has a facts.json', { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''));
  const facts = (value: number) => fs.writeFileSync(path.join(r.to, 'facts.json'), JSON.stringify({ facts: [{ id: 'Q1', kind: 'quality', claim: 'Runners', value, unit: 'runners', check: null, caveat: null }] }));
  facts(6);
  assert.equal(await r.go(), 0, r.said.join('\n'));
  facts(5);
  assert.equal(await r.go(), 3);
  assert.match(r.said.join('\n'), /numbers_are_facts.*not in facts\.json or data-profile\.md: 6 in "/);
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

/** A run whose app uses the harness's own dataLayer.js and draws the "runners" query. */
function guardedRun(query: object, datasource: object = { name: 'splits data' }) {
  const r = cliRun(`
    getData('runners').then((rows) => {
      document.getElementById('out').textContent = rows.length + ' runners';
      document.documentElement.dataset.appState = 'ready';
    }, () => {});`, [{ name: 'runners', ...query }], datasource);
  const content = contentDir(r.to);
  install(content);
  fs.writeFileSync(path.join(content, 'src', 'queries.js'), 'window.DATA_APP_QUERIES = "out of date"');
  fs.writeFileSync(path.join(content, 'index.html'), `<!doctype html><html lang="en" data-app-state="loading"><title>Splits</title><body><p id="out"></p>${['queries', 'dataLayer', 'app'].map((f) => `<script src="src/${f}.js"></script>`).join('')}`);
  return r;
}

test('an app on dataLayer.js finds its data source by name, with src/queries.js brought up to date', { skip: noHyper }, async () => {
  const r = guardedRun({ fields: [{ fieldCaption: 'name' }], expect: { uniqueKey: ['name'], maxRows: 10 } });
  assert.equal(await r.go(), 0, r.said.join('\n'));
  assert.match(r.said.join('\n'), /1 different queries on hyper, 0 sent to Tableau/, "the dry run's answer serves the app's rowLimit of 11");
});

test("an amount with no function fails when the app runs, on the extract's own columns", { skip: noHyper }, async () => {
  const fields = ['name', 'mile_number', 'split_time_seconds'].map((fieldCaption) => ({ fieldCaption }));
  const r = guardedRun({ fields });
  assert.equal(await r.go(), 3);
  assert.match(r.said.join('\n'), /Query "runners": "mile_number", "split_time_seconds" has no function/);
  const declared = guardedRun({ fields }, { name: 'splits data', dimensions: ['mile_number', 'split_time_seconds'] });
  fs.writeFileSync(path.join(declared.to, 'interactions.json'), '[]'); // 130 rows, not 6 runners
  assert.equal(await declared.go(), 0, declared.said.join('\n'));
});

test('datasource.luid in queries.json stands in for --datasource', { skip: noHyper }, async () => {
  const pace = { fields: [{ fieldCaption: 'pace', calculation: 'SUM([split_time_seconds])/26.2' }], expect: { maxRows: 5 } };
  const r = guardedRun(pace, { name: 'splits data', luid: LUID });
  assert.equal(await r.go(), 3); // the stand-in for Tableau answers one row, not six
  assert.match(r.said.join('\n'), /"1 runners"/);
  assert.equal(r.asked.length, 1, 'the dry run and the app share one query');
  await assert.rejects(guardedRun(pace, { name: 'splits data', luid: 'sqlproxy.1' }).go(), /LUID/);
});

test("--engine vds takes the roles from Tableau, once", { skip: noHyper }, async () => {
  const r = guardedRun({ fields: [{ fieldCaption: 'place' }] }, { name: 'splits data', luid: LUID });
  assert.equal(await r.go('--engine', 'vds'), 3);
  assert.match(r.said.join('\n'), /"place" has no function/);
  assert.equal(r.asked.filter((a) => a === 'metadata').length, 1);
});

/** The Accessibility Gate on the same run. */
const gate = (r: { to: string }, said: string[], ...args: string[]) => a11yGate(['--run', 'r1', ...args], { root: path.resolve(r.to, '..', '..'), say: (m) => said.push(m) });
const break_ = (r: { to: string }) => fs.appendFileSync(path.join(contentDir(r.to), 'index.html'), '<p style="color:#999;background:#fff">Faint</p>');

test('local-app.ts checks accessibility in every state, and its pass is all the Gate needs', { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''));
  assert.equal(await r.go(), 0, r.said.join('\n'));
  assert.match(r.said.join('\n'), /^PASS accessibility/m);
  assert.deepEqual(readA11yReports(r.to).map((x) => [x.trigger, x.attempt, x.passed, x.states.sort()]), [['check', 0, true, ['filter-count', 'full']]]);
  const said: string[] = [];
  assert.equal(await gate(r, said), 0);
  assert.match(said.join(), /^PASS accessibility: this app already passed \(a11y-00-1\.json\)/);
  assert.deepEqual(readA11yReports(r.to).map((x) => [x.trigger, x.attempt, x.reused]).at(-1), ['run', 1, 'a11y-00-1.json']);
  fs.writeFileSync(path.join(r.to, 'interactions.json'), JSON.stringify([{ name: 'other', expect: [{ text: '6' }] }]));
  assert.equal(await gate(r, said), 0);
  assert.equal(readA11yReports(r.to).at(-1)!.reused, null, 'new interactions mean states nobody has looked at');
});

test('an inaccessible app fails local-app.ts without using up a try, and the Gate stops after three', { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''));
  break_(r);
  assert.equal(await r.go(), 3);
  assert.match(r.said.join('\n'), /^FAIL accessibility: 1 issue\n- p "Faint": color-contrast/m);
  const tries: string[][] = [];
  for (let n = 0; n < 3; n++) {
    const said: string[] = [];
    assert.equal(await gate(r, said, '--loop', '01'), 3);
    tries.push(said);
  }
  assert.deepEqual(tries.map((t) => /STOP: 3 failed attempts in loop 01/.test(t.join('\n'))), [false, false, true]);
  assert.match(fs.readFileSync(path.join(r.to, 'gates', 'log.md'), 'utf8'), /a11y loop 01 attempt 3: FAILED, 1 issue: color-contrast \(1\.4\.3\) \(a11y-01-3\.json\)/);
});

test('an app that does not load fails the Gate; a state the steps never reached is only reported', { skip: noHyper }, async () => {
  const dead = cliRun("document.documentElement.dataset.appState = 'error';");
  assert.equal(await dead.go(), 3);
  assert.match(dead.said.join('\n'), /- the app: loads: it did not load, so nothing could be checked/);
  const r = cliRun(RUNNERS(''));
  fs.writeFileSync(path.join(r.to, 'interactions.json'), JSON.stringify([{ name: 'gone', device: 'phone', steps: [{ key: 'NoSuchKey' }], expect: [{ text: '6' }] }]));
  assert.equal(await gate(r, []), 0);
  assert.deepEqual(readA11yReports(r.to).at(-1)!.not_reached, ['filter-gone']);
});

test("a wrong query is the Data Gate's business: the Accessibility Gate says so and counts no try", { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''), [{ name: 'runners', fields: [{ fieldCaption: 'name' }], options: { disaggregate: true }, expect: { maxRows: 10 } }]);
  await assert.rejects(gate(r, []), /could not be run: FAIL tier=3/);
  assert.equal(readA11yReports(r.to).length, 0);
});

test('a dropdown or chart tooltips that interactions.json never tests fail local-app.ts, but cost the Gate no try', { skip: noHyper }, async () => {
  const r = cliRun(RUNNERS(''));
  fs.appendFileSync(path.join(contentDir(r.to), 'index.html'), `<label>Gender <select style="min-height:30px"><option>All</option><option>Men</option></select></label><p id="who">All</p>
    <svg role="img" aria-label="Pace by mile" width="200" height="100"><desc>Runners slow down over the race, most of all after mile 20.</desc><rect x="10" y="10" width="40" height="80" fill="#333"/></svg><p id="tip" style="color:#000"></p>
    <script>document.querySelector('select').onchange = (e) => { document.getElementById('who').textContent = e.target.value; };
    document.querySelector('rect').addEventListener('mouseenter', () => { document.getElementById('tip').textContent = 'Mile 1: 4:51'; });</script>`);
  const write = (...entries: object[]) => fs.writeFileSync(path.join(r.to, 'interactions.json'), JSON.stringify(entries));
  const gender = { name: 'men', steps: [{ select: 'Gender', value: 'Men' }], expect: [{ text: '6 runners' }] };
  write({ name: 'count', expect: [{ text: '6 runners' }] });
  assert.equal(await r.go(), 3);
  assert.match(r.said.at(-1)!, /^FAIL: interactions\.json doesn't test\n- the dropdown "Gender": .*\n- chart tooltips, such as on "Pace by mile": .*\nThe coordinator adds these/);
  assert.match(r.said.join('\n'), /^PASS accessibility/m);
  const said: string[] = [];
  fs.rmSync(path.join(r.to, 'gates'), { recursive: true });
  assert.equal(await gate(r, said), 0, said.join('\n'));
  assert.doesNotMatch(said.join('\n'), /doesn't test/);

  write(gender, { name: 'tip', steps: [{ hover: 'Pace by mile', at: [0.1, 0.5] }], expect: [{ text: 'Mile 1: 4:51' }] });
  r.said.length = 0;
  assert.equal(await r.go(), 0, r.said.join('\n'));
  fs.rmSync(path.join(r.to, 'interactions.json')); // loop 1, before the coordinator has written it
  assert.equal(await r.go(), 0, r.said.join('\n'));
});

test('contentDir needs exactly one app', () => {
  assert.throws(() => contentDir(tmpDir()), /found 0/);
});

test('queryDatasource and readMetadata send the session token, and throw on a reply without a list', async (t) => {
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
  assert.deepEqual(await rest.readMetadata('luid'), { data: [{ a: 1 }] });
  assert.deepEqual(seen, { url: '/api/v1/vizql-data-service/read-metadata', auth: 'tok', body: { datasource: { datasourceLuid: 'luid' } } });
  reply = { errorCode: '400803' };
  await assert.rejects(rest.readMetadata('luid'), /no list of fields.*400803/);
  await assert.rejects(rest.queryDatasource('luid', {}), /no rows.*400803/);
});
