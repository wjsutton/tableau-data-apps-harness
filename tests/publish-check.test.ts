import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import nodeFs, * as fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import * as path from 'node:path';
import { readReports, writeReport, type A11yReport, type Report } from '../tools/lib/gate/report.ts';
import { testAttempts } from '../tools/lib/live-tests.ts';
import { appHash } from '../tools/lib/queries.ts';
import { recordVds } from '../tools/lib/vds-log.ts';
import { refusal } from '../tools/publish-check.ts';
import { denial, packTwbx, runHook, tmpDir } from './helpers.ts';

/** A run in progress whose app/ is packaged by Tableau's own script. */
function run() {
  const root = tmpDir('publish check-'); // space in the path on purpose
  const runDir = path.join(root, 'runs', 'r1');
  const app = path.join(runDir, 'app', 'My App');
  const pkg = path.join(app, 'Packages', 'com.x');
  const content = path.join(pkg, 'content');
  for (const d of [path.join(content, 'src'), path.join(content, '.cache'), path.join(pkg, 'extensions')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(root, 'runs', '.current'), 'r1\n');
  fs.writeFileSync(path.join(runDir, 'sessions.txt'), 'build\r\n');
  fs.writeFileSync(path.join(app, 'My App.twb'), '<workbook/>');
  fs.writeFileSync(path.join(pkg, 'extensions', 'data-app.trex'), '<manifest/>');
  fs.writeFileSync(path.join(content, 'index.html'), '<p>é</p>');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), 'let a = 1;\r\n'.repeat(200)); // long enough to be compressed
  fs.writeFileSync(path.join(content, '.cache', 'x'), 'never shipped');
  const twbx = path.join(runDir, 'my-app.twbx');
  const pack = () => packTwbx(app, twbx);
  const same = { loop: '01', attempt: 1, at: '2026-12-19T10:00:00Z', passed: true, issues: [] };
  const report = (more: Partial<Report> = {}) => writeReport(runDir, { ...same, gate: 'data', trigger: 'run', app_hash: appHash(content), tier: 4, query_hashes: {}, engine: 'hyper', vds_queries: 0, ...more });
  const a11y = (more: Partial<A11yReport> = {}) => writeReport(runDir, { ...same, gate: 'a11y', trigger: 'run', app_hash: appHash(content), interactions_hash: null, feedback: [], states: ['full'], not_reached: [], not_checked: [], reused: null, ...more });
  pack();
  return { root, runDir, content, twbx, pack, report, a11y, why: () => refusal(runDir, twbx) };
}

test('only an app that passed all four tiers and the Accessibility Gate may be published', () => {
  const r = run();
  const steps: [reports: string, save: () => void, why: RegExp | null][] = [
    ['no report', () => {}, /the Data Gate hasn't passed the app.*Run npx tsx tools\/data-gate\.ts --run r1/],
    ['a pass at a lower tier', () => { r.report({ tier: 2, trigger: 'save' }); r.report({ tier: 3 }); }, /the Data Gate hasn't passed the app/],
    ['a Data Gate failure', () => r.report({ passed: false }), /the Data Gate failed this app/],
    ['a Data Gate pass', () => r.report(), /the Accessibility Gate hasn't passed the app.*Run npx tsx tools\/a11y-gate\.ts --run r1/],
    ['an Accessibility Gate failure', () => r.a11y({ passed: false }), /the Accessibility Gate failed this app/],
    ['a pass from either of its commands', () => r.a11y({ trigger: 'check' }), null],
  ];
  for (const [reports, save, why] of steps) {
    save();
    if (why) assert.match(r.why() ?? '(allowed)', why, reports);
    else assert.equal(r.why(), null, reports);
  }
});

test('guard-publish.mjs, the hook, refuses a build the same publishes, and no one else', () => {
  const r = run();
  const publish = (workbookFilePath: string, session_id = 'build') => denial(runHook('guard-publish', r.root, { session_id, tool_input: { workbookFilePath } }));
  assert.match(publish(r.twbx)!, /^Don't publish: the Data Gate hasn't passed the app in this \.twbx\. Run npx tsx tools\/data-gate\.ts --run r1/);
  assert.equal(publish(r.twbx, 'someone-else'), null);
  r.report();
  r.a11y();
  assert.equal(publish(r.twbx), null);
  assert.equal(publish('runs/r1/my-app.twbx'), null, 'a relative path');
  assert.match(publish('')!, /^Don't publish: usage/);
});

test('a change after the pass needs a new pass, and an earlier loop may be published again', () => {
  const r = run();
  r.report();
  r.a11y();
  const first = fs.readFileSync(r.twbx);
  fs.appendFileSync(path.join(r.content, 'src', 'app.js'), ' ');
  r.pack();
  assert.match(r.why()!, /any change since then makes it a new app/);
  r.report({ loop: '02' });
  r.a11y({ loop: '02' });
  assert.equal(r.why(), null);
  fs.writeFileSync(r.twbx, first);
  assert.equal(r.why(), null);
});

test('a loop that has used its live tests may publish only the app the last one looked at', () => {
  const r = run();
  r.report();
  r.a11y();
  const twbx = path.join(r.runDir, 'tmp', 'loop-02', 'my-app.twbx');
  fs.mkdirSync(path.dirname(twbx), { recursive: true });
  fs.copyFileSync(r.twbx, twbx);
  const tested = (app_hash: string, loop = '02') => recordVds(r.runDir, { tool: 'screenshot', loop, queries: 1, finished: true, app_hash });
  for (let i = 0; i < testAttempts(); i++) tested('another app');
  assert.match(refusal(r.runDir, twbx)!, /has used its \d+ live tests/);
  const repair = path.join(path.dirname(twbx), 'final', 'my-app.twbx');
  fs.mkdirSync(path.dirname(repair));
  fs.copyFileSync(r.twbx, repair);
  assert.equal(refusal(r.runDir, repair), null, 'the Final repair is tested by --loop final');
  tested(appHash(r.content));
  assert.equal(refusal(r.runDir, twbx), null);
  // Loop 01's live test is a smoke. Its work was fixed after that, and may be the app published at the end.
  const local = path.join(r.runDir, 'tmp', 'loop-01', 'my-app.twbx');
  fs.mkdirSync(path.dirname(local), { recursive: true });
  fs.copyFileSync(r.twbx, local);
  for (let i = 0; i < testAttempts(); i++) tested('the smoke', '01');
  assert.equal(refusal(r.runDir, local), null);
});

test('a report cut short is skipped with a note, and is never a pass', (t) => {
  const r = run();
  const said: string[] = [];
  t.mock.method(console, 'error', (m: string) => said.push(m));
  const first = path.join(r.runDir, 'gates', r.report());
  r.a11y();
  assert.equal(r.why(), null);
  const whole = fs.readFileSync(first, 'utf8');
  fs.writeFileSync(first, whole.slice(0, whole.indexOf('"issues"'))); // it still says "passed": true
  assert.match(r.why()!, /the Data Gate hasn't passed the app/);
  assert.match(said.join('\n'), /skipped .*data-01-1\.json/);
  assert.equal(r.report(), 'data-01-2.json', 'the broken one is kept');
  assert.equal(r.why(), null, 'and the Gate can pass again');
});

test('a report that could not be written whole is not there at all', () => {
  const { runDir, report } = run();
  const write = fs.writeFileSync;
  mock.method(nodeFs, 'writeFileSync', (file: string, text: string, options: object) => {
    write(file, text.slice(0, 40), options);
    throw new Error('disk full');
  });
  syncBuiltinESMExports();
  try {
    assert.throws(() => report(), /disk full/);
  } finally {
    mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.deepEqual(fs.readdirSync(path.join(runDir, 'gates')), []);
});

test('reports saved at the same moment all survive', async () => {
  const runDir = path.join(tmpDir('overlap-'), 'r1');
  const code = `import { writeReport } from './tools/lib/gate/report.ts';
    for (let i = 0; i < 10; i++) writeReport(process.argv[1], { gate: 'data', loop: '01', attempt: 0, trigger: 'save', at: 'now', app_hash: process.pid + '-' + i, passed: true, tier: 2, issues: [], query_hashes: {}, engine: 'hyper', vds_queries: 0 });`;
  const codes = await Promise.all([1, 2, 3, 4].map(() => new Promise((done) => spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code, runDir], { stdio: 'inherit' }).on('exit', done))));
  assert.deepEqual(codes, [0, 0, 0, 0]);
  assert.equal(new Set(readReports(runDir).map((x) => x.app_hash)).size, 40);
  assert.equal(fs.readdirSync(path.join(runDir, 'gates')).length, 41, 'the reports and log.md, nothing left over');
});

test('a file that is missing, or is no packaged app, is refused', () => {
  const r = run();
  fs.writeFileSync(r.twbx, 'not a zip');
  assert.match(r.why()!, /can't be read: not a zip file/);
  fs.rmSync(r.twbx);
  assert.match(r.why()!, /there is no file/);
});
