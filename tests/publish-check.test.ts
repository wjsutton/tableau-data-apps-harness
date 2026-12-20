import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import nodeFs, * as fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import * as path from 'node:path';
import { readReports, writeReport, type A11yReport, type Report } from '../tools/lib/gate/report.ts';
import { appHash } from '../tools/lib/queries.ts';
import { twbxHash } from '../tools/lib/twbx-hash.ts';
import { refusal } from '../tools/publish-check.ts';
import { tmpDir } from './helpers.ts';

/** A run whose app/ is packaged by Tableau's own script. */
function run() {
  const runDir = path.join(tmpDir('publish-'), 'r1');
  const app = path.join(runDir, 'app', 'My App');
  const pkg = path.join(app, 'Packages', 'com.x');
  const content = path.join(pkg, 'content');
  for (const d of [path.join(content, 'src'), path.join(content, '.cache'), path.join(pkg, 'extensions')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(app, 'My App.twb'), '<workbook/>');
  fs.writeFileSync(path.join(pkg, 'extensions', 'data-app.trex'), '<manifest/>');
  fs.writeFileSync(path.join(content, 'index.html'), '<p>é</p>');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), 'let a = 1;\r\n'.repeat(200)); // long enough to be compressed
  fs.writeFileSync(path.join(content, '.cache', 'x'), 'never shipped');
  const twbx = path.join(runDir, 'my-app.twbx');
  const pack = () => {
    const r = spawnSync('python3', ['-B', '-X', 'utf8', 'vendor/tableau-data-app/scripts/package_twbx.py', app, twbx], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  };
  const report = (more: Partial<Report>) => writeReport(runDir, {
    gate: 'data', loop: '01', attempt: 1, trigger: 'run', at: '2026-12-19T10:00:00Z', app_hash: appHash(content), passed: true, tier: 4, issues: [], query_hashes: {}, engine: 'hyper', vds_queries: 0, ...more,
  });
  const a11y = (more: Partial<A11yReport> = {}) => writeReport(runDir, {
    gate: 'a11y', loop: '01', attempt: 1, trigger: 'run', at: '2026-12-19T10:00:00Z', app_hash: appHash(content), interactions_hash: null, passed: true, issues: [], feedback: [], states: ['full'], not_reached: [], not_checked: [], reused: null, ...more,
  });
  pack();
  return { runDir, content, twbx, pack, report, a11y, why: () => refusal(runDir, twbx) };
}

test("a .twbx has the hash of the app it was packaged from, and not another's", () => {
  const r = run();
  assert.equal(twbxHash(fs.readFileSync(r.twbx)), appHash(r.content));
  fs.appendFileSync(path.join(r.content, 'src', 'app.js'), ' ');
  assert.notEqual(twbxHash(fs.readFileSync(r.twbx)), appHash(r.content));
});

test('only an app that passed all four tiers may be published', () => {
  const r = run();
  r.a11y();
  assert.match(r.why()!, /hasn't passed the app/);
  r.report({ tier: 2, trigger: 'save' });
  r.report({ tier: 3 });
  assert.match(r.why()!, /hasn't passed the app/, 'a pass at a lower tier is not enough');
  r.report({ passed: false });
  assert.match(r.why()!, /failed this app/);
  r.report({});
  assert.equal(r.why(), null);
});

test('it must pass the Accessibility Gate too, from either command', () => {
  const r = run();
  r.report({});
  assert.match(r.why()!, /the Accessibility Gate hasn't passed the app.*Run npx tsx tools\/a11y-gate\.ts --run r1/);
  r.a11y({ passed: false });
  assert.match(r.why()!, /the Accessibility Gate failed this app/);
  r.a11y({ trigger: 'check' });
  assert.equal(r.why(), null);
});

test('a change after the pass needs a new pass, and an earlier loop may be published again', () => {
  const r = run();
  r.report({});
  r.a11y();
  const first = fs.readFileSync(r.twbx);
  fs.appendFileSync(path.join(r.content, 'src', 'app.js'), '// late fix');
  r.pack();
  assert.match(r.why()!, /any change since then makes it a new app/);
  r.report({ loop: '02' });
  r.a11y({ loop: '02' });
  assert.equal(r.why(), null);
  fs.writeFileSync(r.twbx, first);
  assert.equal(r.why(), null);
});

test('a report cut short is skipped with a note, and is never a pass', (t) => {
  const r = run();
  const said: string[] = [];
  t.mock.method(console, 'error', (m: string) => said.push(m));
  const first = path.join(r.runDir, 'gates', r.report({}));
  r.a11y();
  assert.equal(r.why(), null);
  const whole = fs.readFileSync(first, 'utf8');
  fs.writeFileSync(first, whole.slice(0, whole.indexOf('"issues"'))); // it still says "passed": true
  assert.match(r.why()!, /the Data Gate hasn't passed the app/);
  assert.match(said.join('\n'), /skipped .*data-01-1\.json/);
  assert.equal(r.report({}), 'data-01-2.json', 'the broken one is kept');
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
    assert.throws(() => report({}), /disk full/);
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
