import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { install } from '../tools/data-layer.ts';
import { TableauRest } from '../tools/lib/tableau-rest.ts';
import { contentDir, localShots, main, tryApp, withApp, type Vds } from '../tools/local-app.ts';
import { main as a11yGate } from '../tools/a11y-gate.ts';
import { readA11yReports } from '../tools/lib/gate/report.ts';
import { readVds } from '../tools/lib/vds-log.ts';
import { makeTdsx, noHyper, tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

/** A run folder with one app, whose app.js is this script. */
function run(script: string, runDir = tmpDir('local-app-')) {
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), '<!doctype html><html lang="en" data-app-state="loading"><title>Splits</title><body><button style="min-width:30px;min-height:30px">Men</button><p id="out"></p><script src="src/tableau.extensions.1.latest.min.js"></script><script src="src/app.js"></script>');
  fs.writeFileSync(path.join(content, 'src', 'tableau.extensions.1.latest.min.js'), 'throw new Error("the real library ran")');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), script);
  return { runDir, outDir: path.join(runDir, 'tmp', 'local') };
}
const FULL = { name: 'full', steps: [] };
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
  const results = await tryApp({ browser: browser(), content: contentDir(runDir), shots, query, outDir, settleMs: 0 });
  assert.deepEqual(results.map((r) => [r.file, r.checks.every((c) => c.ok)]), [['full.png', true], ['filter-men.png', true]]);
  assert.deepEqual(asked, ['All', 'All', 'Male']);
  assert.deepEqual(fs.readdirSync(outDir).sort(), ['filter-men.png', 'full.png']);
});

test('an app that is ready before its data, or shows no title until then, fails; one that waits politely does not', async () => {
  const load = async (html: string, script: string) => {
    const { runDir, outDir } = run(script);
    fs.writeFileSync(path.join(contentDir(runDir), 'index.html'), `<!doctype html><html lang="en" ${html}<script src="src/tableau.extensions.1.latest.min.js"></script><script src="src/app.js"></script>`);
    const [full] = await tryApp({ browser: browser(), content: contentDir(runDir), shots: [FULL], query: async () => ({ data: [{ name: 'a' }] }), outDir, settleMs: 0, clsDelayMs: 100 });
    return full.checks.filter((c) => !c.ok).map((c) => Object.keys(c.check as object)[0]).filter((k) => /data/.test(k));
  };
  const page = (h1: string) => `data-app-state="loading"><title>Splits</title><body><h1 style="height:40px">${h1}</h1><button>Men</button><p id="out" style="height:40px"></p>`;
  assert.deepEqual(await load(page('Ferries'), APP), []);
  assert.deepEqual(await load(page(''), APP.replace('const out =', "const h1 = document.querySelector('h1'); const out =").replace('out.textContent =', "h1.textContent = 'Ferries'; out.textContent =")), [], 'the title is written as the query is sent');
  assert.deepEqual(await load(page(''), APP.replace("dataset.appState = 'ready'", "dataset.appState = 'ready'; document.querySelector('h1').textContent = 'Ferries'")), ['title_waits_for_data']);
  assert.deepEqual(await load(page('Ferries').replace('loading', 'ready'), APP), ['ready_before_data']);
});

test('a mark drawn from a missing number is a failed check, and one of no size is not', async () => {
  const { runDir, outDir } = run(`${APP} document.body.insertAdjacentHTML('beforeend', '<svg><line/><rect/></svg>'); document.querySelector('line').setAttribute('x2', NaN); document.querySelector('rect').setAttribute('height', -4);`);
  const [full] = await tryApp({ browser: browser(), content: contentDir(runDir), shots: [FULL], query: async () => ({ data: [{ name: 'a' }] }), outDir, settleMs: 0 });
  assert.deepEqual(full.checks.filter((c) => !c.ok).map((c) => c.found), ['broken mark: <line> has x2="NaN", so it isn\'t where its data says']);
});

test('a beat that throws, as onShot scrolls to it, is a failed check', async () => {
  const { runDir, outDir } = run(`${APP} addEventListener('scroll', () => { throw new Error('no such boat'); });`);
  const [full] = await tryApp({ browser: browser(), content: contentDir(runDir), shots: [FULL], query: async () => ({ data: [{ name: 'a' }] }), outDir, settleMs: 0, onShot: (page) => page.evaluate(() => { document.body.style.height = '3000px'; scrollTo(0, 900); return new Promise<void>((r) => setTimeout(r, 200)); }) });
  assert.deepEqual(full.checks.filter((c) => !c.ok).map((c) => c.found), ['uncaught: Uncaught Error: no such boat']);
});

test('a query Tableau refuses is a failed check with the reason, not an empty result', async () => {
  const { runDir, outDir } = run(APP);
  const query = async () => { throw new Error('unknown field "nmae"'); };
  const [full] = await tryApp({ browser: browser(), shots: [FULL], settleMs: 0, content: contentDir(runDir), query, outDir });
  assert.ok(full.checks.some((c) => !c.ok && /query refused: unknown field "nmae"/.test(c.found)), JSON.stringify(full.checks));
});

test('a script or stylesheet that is missing is a failed check, as it is on the published app', async () => {
  const { runDir, outDir } = run(APP);
  const query = async () => ({ data: [{ name: 'a' }] });
  const noErrors = async () => (await tryApp({ browser: browser(), content: contentDir(runDir), shots: [FULL], query, outDir, settleMs: 200 }))[0].checks;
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
  await tryApp({ browser: browser(), shots: [FULL], settleMs: 0, content: contentDir(runDir), query, outDir });
  assert.deepEqual(asked, [{ disaggregate: true }, undefined]);
});

test('the plain load measures layout shift as perf.ts does, with its scripts and answers late, and fails above "good"', async () => {
  // The marathon's loop 01: 0.176 in perf.ts after publishing; a min-height fixed it, at the cost of a second live test cycle.
  const page = (top: string) => {
    const { runDir, outDir } = run(`
      tableau.extensions.initializeAsync().then(async () => {
        const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();
        await ds.queryAsync({ fields: [{ fieldCaption: 'name' }] });
        document.getElementById('top').textContent = 'Six runners';
        document.documentElement.dataset.appState = 'ready';
      });`);
    fs.writeFileSync(path.join(contentDir(runDir), 'index.html'), `<!doctype html><html lang="en" data-app-state="loading"><title>Splits</title><body style="margin:0">
      <div id="top" style="${top};font-size:200px;line-height:300px"></div><p style="height:500px;margin:0;background:#eee">Mile by mile</p>
      <script src="src/tableau.extensions.1.latest.min.js"></script><script src="src/app.js"></script>`);
    return tryApp({ browser: browser(), content: contentDir(runDir), shots: [FULL, { name: 'other', steps: [] }], query: async () => ({ data: [] }), outDir, settleMs: 0, clsDelayMs: 100 });
  };
  const [moves, still] = await Promise.all([page(''), page('min-height:300px')]);
  assert.ok(moves[0].cls! > 0.1, String(moves[0].cls));
  assert.match(moves[0].checks.find((c) => !c.ok)?.found ?? '', /^0\.\d+ \((needs improvement|poor), as perf\.ts rates it: good <=0\.1, poor >0\.25\)\. Something moves after the first paint/);
  assert.equal(moves[1].cls, undefined, 'only the plain load is measured');
  assert.equal(still[0].cls, 0);
  assert.deepEqual(still[0].checks, []);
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

// The commands themselves, on the six runners of the parity fixture. Nothing here reaches Tableau.
// They mostly wait (a failed check looks again for 5 s), so they run side by side, each in a folder of its own.
const LUID = '00000000-0000-0000-0000-000000000000';
const COUNT = { name: 'count', expect: [{ text: '6 runners' }] };
const RUNNERS = `
  tableau.extensions.initializeAsync().then(async () => {
    const [ds] = await tableau.extensions.workbook.getAllDataSourcesAsync();
    const { data } = await ds.queryAsync({ fields: [{ fieldCaption: 'name' }] });
    document.getElementById('out').textContent = data.length + ' runners';
    document.documentElement.dataset.appState = 'ready';
  }).catch(() => { document.documentElement.dataset.appState = 'error'; });`;

interface Setup { script?: string; html?: string; interactions?: object[] | null; queries?: object[]; datasource?: object }

/** A run on the marathon's extract. `go` and `gate` run the two commands, and give their exit code and what they said. */
function cliRun({ script = RUNNERS, html = '', interactions = [COUNT], queries, datasource }: Setup = {}) {
  const root = tmpDir('local-app-');
  const { runDir } = run(script, path.join(root, 'runs', 'r1'));
  makeTdsx(path.join(runDir, 'data', 'splits.tdsx'));
  fs.appendFileSync(path.join(contentDir(runDir), 'index.html'), html);
  if (interactions) fs.writeFileSync(path.join(runDir, 'interactions.json'), JSON.stringify(interactions));
  if (queries) fs.writeFileSync(path.join(contentDir(runDir), 'queries.json'), JSON.stringify({ datasource, queries }));
  const asked: unknown[] = []; // what reached the stand-in for Tableau, which always answers one row
  const connect = async (): Promise<Vds> => ({
    ask: async (q) => { asked.push(q); return { data: [{ pace: 1 }] }; },
    metadata: async () => { asked.push('metadata'); return { data: [{ fieldCaption: 'place', fieldRole: 'MEASURE' }] }; },
    secret: 'tok', close: async () => {},
  });
  const command = (main_: (args: string[], options: { root: string; say: (m: string) => void; connect: typeof connect }) => Promise<number>) => async (...args: string[]) => {
    const said: string[] = [];
    const code = await main_(['--run', 'r1', ...args], { root, say: (m) => said.push(m), connect });
    return { code, said: said.join('\n') };
  };
  return { runDir, asked, go: command(main), gate: command(a11yGate) };
}

/** A run whose app uses the harness's own dataLayer.js and draws the "runners" query. */
function guardedRun(query: object, { datasource = { name: 'splits data' }, ...setup }: Setup = {}) {
  const script = `
    getData('runners').then((rows) => {
      document.getElementById('out').textContent = rows.length + ' runners';
      document.documentElement.dataset.appState = 'ready';
    }, () => {});`;
  const r = cliRun({ script, queries: [{ name: 'runners', ...query }], datasource, ...setup });
  const content = contentDir(r.runDir);
  install(content);
  fs.writeFileSync(path.join(content, 'src', 'queries.js'), 'window.DATA_APP_QUERIES = "out of date"');
  fs.writeFileSync(path.join(content, 'index.html'), `<!doctype html><html lang="en" data-app-state="loading"><title>Splits</title><body><p id="out"></p>${['queries', 'dataLayer', 'app'].map((f) => `<script src="src/${f}.js"></script>`).join('')}`);
  return r;
}

const NAME = { fieldCaption: 'name' };
const PACE = { fields: [{ fieldCaption: 'pace', calculation: 'SUM([split_time_seconds])/26.2' }] }; // Hyper can't translate it
const PER_RECORD = { name: 'runners', fields: [NAME], options: { disaggregate: true }, expect: { uniqueKey: ['name'], maxRows: 10 } };

test('withApp records the queries that went to Tableau, under the tool that opened the app, even if its work fails', { skip: noHyper() }, async () => {
  const r = cliRun({ queries: [], datasource: { name: 'splits data', luid: '00000000-0000-0000-0000-000000000000' } });
  const connect = async (): Promise<Vds> => ({ ask: async () => ({ data: [] }), metadata: async () => ({ data: [] }), secret: 'tok', close: async () => {} });
  const visit = withApp(r.runDir, contentDir(r.runDir), { tool: 'use-app', loop: '02', say: () => {}, connect }, async (app) => {
    await app.query(PACE);
    throw new Error('the visit failed');
  });
  await assert.rejects(visit, /the visit failed/);
  assert.deepEqual(readVds(r.runDir), { total: 1, by_tool: [{ tool: 'use-app', loop: '02', queries: 1 }] });
});

describe('local-app.ts and a11y-gate.ts on a real extract', { skip: noHyper(), concurrency: 6 }, () => {
  // The longest first: its four runs can't overlap.
  test('an inaccessible app fails local-app.ts without using up a try, and the Gate stops after three', async () => {
    const r = cliRun({ html: '<p style="color:#999;background:#fff">Faint</p>' });
    const { code, said } = await r.go();
    assert.equal(code, 3);
    assert.match(said, /^FAIL accessibility: 1 issue\n- p "Faint": color-contrast/m);
    const stopped: boolean[] = [];
    for (let n = 0; n < 3; n++) {
      const tried = await r.gate('--loop', '01');
      assert.equal(tried.code, 3);
      stopped.push(/STOP: 3 failed attempts in loop 01/.test(tried.said));
    }
    assert.deepEqual(stopped, [false, false, true]);
    assert.match(fs.readFileSync(path.join(r.runDir, 'gates', 'log.md'), 'utf8'), /a11y loop 01 attempt 3: FAILED, 1 issue: color-contrast \(1\.4\.3\) \(a11y-01-3\.json\)/);
  });

  test("the marathon's loop-3 bug fails locally, on Hyper, without asking Tableau", async () => {
    const r = cliRun({ script: RUNNERS.replace('}] });', '}] }, { disaggregate: true });') }); // without this it passes: see the next test
    const { code, said } = await r.go();
    assert.equal(code, 3);
    assert.match(said, /"6 runners".*130 runners/);
    assert.deepEqual(r.asked, []);
  });

  test('local-app.ts checks accessibility in every state, and its pass is all the Gate needs', async () => {
    const r = cliRun();
    const { code, said } = await r.go();
    assert.equal(code, 0, said);
    assert.match(said, /1 different queries on hyper, 0 sent to Tableau/);
    assert.match(said, /^Layout shift on load \(CLS\): [\d.]+, good \(good <=0\.1, poor >0\.25; scripts came 0\.3 s and each answer 1 s late/m);
    assert.match(said, /^PASS accessibility/m);
    assert.deepEqual(r.asked, []);
    const reports = () => readA11yReports(r.runDir);
    assert.deepEqual(reports().map((x) => [x.trigger, x.attempt, x.passed, x.states.sort()]), [['check', 0, true, ['filter-count', 'full']]]);
    const again = await r.gate();
    assert.equal(again.code, 0);
    assert.match(again.said, /^PASS accessibility: this app already passed \(a11y-00-1\.json\)/);
    assert.deepEqual(reports().map((x) => [x.trigger, x.attempt, x.reused]).at(-1), ['run', 1, 'a11y-00-1.json']);
    fs.writeFileSync(path.join(r.runDir, 'interactions.json'), JSON.stringify([{ name: 'other', expect: [{ text: '6' }] }]));
    assert.equal((await r.gate()).code, 0);
    assert.equal(reports().at(-1)!.reused, null, 'new interactions mean states nobody has looked at');
  });

  test('a number on the first screen that is no Fact fails, once the run has a facts.json', async () => {
    const withFact = (value: number) => {
      const r = cliRun();
      fs.writeFileSync(path.join(r.runDir, 'facts.json'), JSON.stringify({ facts: [{ id: 'Q1', kind: 'quality', claim: 'Runners', value, unit: 'runners', check: null, caveat: null }] }));
      return r.go();
    };
    const [right, wrong] = await Promise.all([withFact(6), withFact(5)]);
    assert.equal(right.code, 0, right.said);
    assert.equal(wrong.code, 3);
    assert.match(wrong.said, /numbers_are_facts.*not in facts\.json or data-profile\.md: 6 in "/);
  });

  test('a wrong query in queries.json stops both commands before the app loads, and is no try at the Gate', async () => {
    const r = cliRun({ queries: [PER_RECORD] });
    const { code, said } = await r.go();
    assert.equal(code, 3);
    assert.match(said, /^FAIL tier=3 \(dry run\): 1 issue\n- runners: 130 rows, expected at most 10; 6 distinct "name" values/);
    assert.ok(!fs.existsSync(path.join(r.runDir, 'tmp', 'local')), 'the app was loaded anyway');
    await assert.rejects(r.gate(), /could not be run: FAIL tier=3/);
    assert.equal(readA11yReports(r.runDir).length, 0);
  });

  test("a query Hyper can't translate goes to Tableau once, is counted, and needs --datasource", async () => {
    const without = cliRun({ queries: [{ name: 'pace', ...PACE }] });
    const withIt = cliRun({ queries: [{ name: 'pace', ...PACE }, { name: 'again', ...PACE }] });
    const [refused, passed] = await Promise.all([without.go(), withIt.go('--datasource', LUID)]);
    assert.equal(refused.code, 3);
    assert.match(refused.said, /can't check locally: "pace" is a calculation.*--datasource <LUID>/);
    assert.equal(passed.code, 0, passed.said);
    assert.deepEqual([without.asked.length, withIt.asked.length], [0, 1]);
    assert.match(fs.readFileSync(path.join(withIt.runDir, 'vds-queries.jsonl'), 'utf8'), /"tool":"local-app","loop":null,"queries":1/);
  });

  test('--engine vds asks Tableau every query and the roles, once each, and needs a LUID', async () => {
    await assert.rejects(cliRun().go('--engine', 'vds'), /--datasource needs the LUID/);
    const fields = [{ fieldCaption: 'place' }];
    const r = guardedRun({ fields }, { datasource: { name: 'splits data', luid: LUID } });
    const { code, said } = await r.go('--engine', 'vds');
    assert.equal(code, 3);
    assert.match(said, /"place" has no function/);
    assert.deepEqual(r.asked, [{ fields }, 'metadata']);
  });

  test('an app on dataLayer.js finds its data source by name, with src/queries.js brought up to date', async () => {
    const { code, said } = await guardedRun({ fields: [NAME], expect: { uniqueKey: ['name'], maxRows: 10 } }).go();
    assert.equal(code, 0, said);
    assert.match(said, /1 different queries on hyper, 0 sent to Tableau/, "the dry run's answer serves the app's rowLimit of 11");
  });

  test("an amount with no function fails when the app runs, on the extract's own columns", async () => {
    const amounts = ['mile_number', 'split_time_seconds'];
    const fields = [NAME, ...amounts.map((fieldCaption) => ({ fieldCaption }))];
    const [bare, declared] = await Promise.all([
      guardedRun({ fields }).go(),
      guardedRun({ fields }, { datasource: { name: 'splits data', dimensions: amounts }, interactions: [] }).go(), // 130 rows, not 6 runners
    ]);
    assert.equal(bare.code, 3);
    assert.match(bare.said, /Query "runners": "mile_number", "split_time_seconds" has no function/);
    assert.equal(declared.code, 0, declared.said);
  });

  test('datasource.luid in queries.json stands in for --datasource', async () => {
    const from = (luid: string) => guardedRun({ ...PACE, expect: { maxRows: 5 } }, { datasource: { name: 'splits data', luid }, interactions: [{ name: 'count', expect: [{ text: '1 runners' }] }] });
    const r = from(LUID);
    const { code, said } = await r.go();
    assert.equal(code, 0, said);
    assert.equal(r.asked.length, 1, 'the dry run and the app share one query');
    await assert.rejects(from('sqlproxy.1').go(), /LUID/);
  });

  test('an app that does not load fails the Gate; a state the steps never reached is only reported', async () => {
    const r = cliRun({ interactions: [{ name: 'gone', device: 'phone', steps: [{ key: 'NoSuchKey' }], expect: [{ text: '6' }] }] });
    const [dead, gone] = await Promise.all([cliRun({ script: "document.documentElement.dataset.appState = 'error';" }).go(), r.gate()]);
    assert.equal(dead.code, 3);
    assert.match(dead.said, /- the app: loads: it did not load, so nothing could be checked/);
    assert.equal(gone.code, 0);
    assert.deepEqual(readA11yReports(r.runDir).at(-1)!.not_reached, ['filter-gone']);
  });

  test('a dropdown or chart tooltips that interactions.json never tests fail local-app.ts, but cost the Gate no try', async () => {
    const html = `<label>Gender <select style="min-height:30px"><option>All</option><option>Men</option></select></label><p id="who">All</p>
      <svg role="img" aria-label="Pace by mile" width="200" height="100"><desc>Runners slow down over the race, most of all after mile 20.</desc><rect x="10" y="10" width="40" height="80" fill="#333"/></svg><p id="tip" style="color:#000"></p>
      <script>document.querySelector('select').onchange = (e) => { document.getElementById('who').textContent = e.target.value; };
      document.querySelector('rect').addEventListener('mouseenter', () => { document.getElementById('tip').textContent = 'Mile 1: 4:51'; });</script>`;
    const tests = [
      { name: 'men', steps: [{ select: 'Gender', value: 'Men' }], expect: [{ text: '6 runners' }] },
      { name: 'tip', steps: [{ hover: 'Pace by mile', at: [0.1, 0.5] }], expect: [{ text: 'Mile 1: 4:51' }] },
    ];
    const [untested, gate, tested, unwritten] = await Promise.all([
      cliRun({ html }).go(),
      cliRun({ html }).gate(),
      cliRun({ html, interactions: tests }).go(),
      cliRun({ html, interactions: null }).go(), // loop 1, before the coordinator has written it
    ]);
    assert.equal(untested.code, 3);
    assert.match(untested.said, /^FAIL: interactions\.json doesn't test\n- the dropdown "Gender": .*\n- chart tooltips, such as on "Pace by mile": .*\nThe coordinator adds these/m);
    assert.match(untested.said, /^PASS accessibility/m);
    for (const [what, r] of Object.entries({ gate, tested, unwritten })) {
      assert.equal(r.code, 0, `${what}: ${r.said}`);
      assert.doesNotMatch(r.said, /doesn't test/, what);
    }
  });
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
