import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { isSmokeLoop } from '../tools/lib/config.ts';
import { liveTests, testAttempts, testsUsed, tooLate } from '../tools/lib/live-tests.ts';
import { writeReport } from '../tools/lib/gate/report.ts';
import { appHash } from '../tools/lib/queries.ts';
import { recordVds } from '../tools/lib/vds-log.ts';
import { main as run } from '../tools/run.ts';
import { untestedWork } from '../tools/tested-check.ts';
import { packTwbx, runHook, runTool, tmpDir } from './helpers.ts';

/** A run in loop 02, with Tableau's own script to package its app. */
function build() {
  const repo = tmpDir('live-tests-');
  const runDir = path.join(repo, 'runs', 'r1');
  const app = path.join(runDir, 'app', 'My App');
  const content = path.join(app, 'Packages', 'com.x', 'content');
  for (const d of [content, path.join(app, 'Packages', 'com.x', 'extensions')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(app, 'My App.twb'), '<workbook/>');
  fs.writeFileSync(path.join(app, 'Packages', 'com.x', 'extensions', 'data-app.trex'), '<manifest/>');
  fs.writeFileSync(path.join(runDir, 'sessions.txt'), 'build-session\n');
  fs.writeFileSync(path.join(repo, 'runs', '.current'), 'r1\n');
  const write = (text: string) => fs.writeFileSync(path.join(content, 'index.html'), text);
  const save = (loop = '02') => {
    run(['save-loop', loop], repo, {});
    const twbx = path.join(runDir, 'tmp', `loop-${loop}`, 'my-app.twbx');
    packTwbx(app, twbx);
    return twbx;
  };
  /** The publish itself is only the hook that runs after it. */
  const publish = (file: string) => {
    const r = runHook('log-publish', repo, { session_id: 'build-session', tool_input: { name: 'Data App', workbookFilePath: file } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(fs.readFileSync(path.join(runDir, 'publishes.jsonl'), 'utf8').trimEnd().split('\n').at(-1)!).app_hash as string;
  };
  const tested = (app_hash: string | null, finished = true, loop = '02') => recordVds(runDir, { tool: 'screenshot', loop, queries: 3, finished, app_hash });
  const check = (loop: string) => runTool('tested-check.ts', ['--run', 'r1', '--loop', loop], { cwd: repo });
  return { repo, runDir, write, save, publish, tested, check, why: (loop = '02') => untestedWork(runDir, loop) };
}

test('a loop gets test_attempts finished tests; the rest count for nothing', () => {
  const dir = tmpDir();
  const allowed = testAttempts();
  const shot = (more: object) => recordVds(dir, { tool: 'screenshot', loop: '02', queries: 5, finished: true, app_hash: 'a', ...more });
  for (let i = 1; i < allowed; i++) shot({});
  shot({ finished: false }); // an error, a blank app, or a computer that slept
  shot({ loop: '01' });
  shot({ tool: 'perf', finished: undefined });
  recordVds(dir, { tool: 'screenshot', loop: '02', queries: 5 }); // from before the count was kept
  assert.equal(testsUsed(dir, '02'), false);
  shot({ queries: 0 });
  assert.equal(testsUsed(dir, '02'), true, 'a finished test counts even with no query');
  assert.equal(liveTests(dir, '02').length, allowed + 1);
  assert.deepEqual([tooLate(dir, '02', () => 'a'), tooLate(dir, '01', () => 'b')], [null, null]);
  assert.match(tooLate(dir, '02', () => 'b')!, /has used its \d+ live tests/);
  shot({ app_hash: null });
  assert.equal(tooLate(dir, '02', () => 'b'), null, 'nothing says which app was tested, so nothing is refused');
});

test("a live smoke doesn't lock loop 01: its work is the app in its local pictures", () => {
  const dir = tmpDir();
  assert.ok(isSmokeLoop('01') && !isSmokeLoop('02'), 'harness/config.yaml has the smoke on');
  for (let i = 0; i < testAttempts(); i++) recordVds(dir, { tool: 'screenshot', loop: '01', queries: 5, finished: true, app_hash: 'a' });
  assert.equal(testsUsed(dir, '01'), true, 'screenshot.ts still refuses another');
  assert.equal(tooLate(dir, '01', () => 'b'), null);
});

test('screenshot.ts refuses one test too many before it opens anything', () => {
  const r = build();
  for (let i = 0; i < testAttempts(); i++) r.tested('a');
  const log = fs.readFileSync(path.join(r.runDir, 'vds-queries.jsonl'), 'utf8');
  const over = runTool('screenshot.ts', ['--run', 'r1', '--loop', '02', '--view-url', 'https://x.test/views/a/b'], { cwd: r.repo });
  assert.equal(over.status, 1);
  assert.match(over.stderr, /loop 02 has used its \d+ live tests, so this one wasn't started/);
  assert.equal(fs.readFileSync(path.join(r.runDir, 'vds-queries.jsonl'), 'utf8'), log);
  assert.equal(fs.existsSync(path.join(r.runDir, 'phases.log')), false);
});

test('READY FOR CRITIC stands only if the app that was published is the one the last test looked at', () => {
  const r = build();
  assert.match(r.why()!, /local loop with no pictures/);
  r.write('<p>first</p>');
  const first = r.publish(r.save());
  assert.match(first, /^[0-9a-f]{64}$/);
  assert.match(r.why()!, /never tested/);
  for (let i = 1; i < testAttempts(); i++) r.tested(first);
  const open = r.check('02');
  assert.equal(open.status, 2, 'tested, but the Builder left the loop unfinished');
  assert.match(open.stdout, /no START build 02[\s\S]*no humanizer pass was recorded in loop 02/);
  fs.writeFileSync(path.join(r.runDir, 'phases.log'), '2020-01-01T00:00:00Z START build 02\n');
  fs.mkdirSync(path.join(r.runDir, 'scratchpad'));
  fs.writeFileSync(path.join(r.runDir, 'scratchpad', 'notes.md'), '# Notes\n');
  assert.equal(runTool('humanized.ts', ['--run', 'r1'], { cwd: r.repo }).status, 0);
  assert.match(r.check('02').stdout, /style-check\.ts has not looked at this app/);
  fs.writeFileSync(path.join(r.runDir, 'tmp', 'style.json'), JSON.stringify({ app_hash: first, broken: [] }));
  const ok = r.check('02');
  assert.deepEqual([ok.status, ok.stdout.trim()], [0, 'loop 02: the app that was published (or, in a local loop, saved) is the app that was tested']);

  r.write('<p>second</p>');
  const second = r.publish(r.save());
  const no = r.check('02');
  assert.equal(no.status, 1);
  assert.match(no.stdout, /^Not ready: it was published at .*looked at another app/);
  r.tested(second, false);
  assert.match(r.why()!, /didn't finish/);
  r.tested(second);
  assert.equal(r.why(), null);

  // No test is left, so a later change can't become the loop's work.
  r.write('<p>third</p>');
  assert.throws(() => r.save(), /has used its \d+ live tests/);
  assert.equal(r.why(), null, 'what was tested is still in place');
  assert.doesNotThrow(() => r.save('03'), 'the next loop can have it');
  assert.equal(r.publish(path.join(r.runDir, 'tmp', 'loop-02', 'my-app.twbx')), second, 'and the tested one can be published again');
  fs.writeFileSync(path.join(r.runDir, 'tmp', 'loop-02', 'app', 'My App', 'Packages', 'com.x', 'content', 'index.html'), 'changed');
  assert.match(r.why()!, /app\/ in tmp\/loop-02\/ isn't the app/);
  r.publish(path.join(r.runDir, 'tmp', 'loop-03', 'my-app.twbx'));
  assert.match(r.why()!, /loop 02 is a local loop/, 'never a hint to publish an unfinished local loop');
  assert.equal(r.check('2').status, 1);
});

test('the Builder and the coordinator use the same replies, and only the Builder runs a loop\'s live tests', () => {
  const read = (f: string) => fs.readFileSync(f, 'utf8');
  const [builder, coordinator, contract] = ['.claude/agents/builder.md', '.claude/commands/data-app.md', 'harness/contracts/publishing.md'].map(read);
  for (const reply of ['TESTS NEEDED', 'READY FOR CRITIC', 'NOT PUBLISHED'])
    for (const file of [builder, coordinator, contract]) assert.ok(file.includes(`\`${reply}\``), reply);
  for (const name of ['perf.ts', 'screenshot.ts']) assert.ok(read('.claude/skills/build-data-app/SKILL.md').includes(`tools/${name} --run <run-id> --loop NN`), name);
  assert.doesNotMatch(builder, /Don't run them|coordinator times/);
  const turns = Number(builder.match(/^maxTurns: (\d+)/m)![1]);
  assert.ok(builder.includes(`${turns} turns max per job`), 'the limit the Builder is told is the real one');
});

test('a local loop is ready when what was saved and packaged is the app in its pictures', () => {
  const r = build();
  r.write('<p>first</p>');
  r.save();
  const shots = path.join(r.runDir, 'screenshots', 'loop-02');
  fs.mkdirSync(shots, { recursive: true });
  const content = path.join(r.runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  const shot = () => fs.writeFileSync(path.join(shots, 'local.json'), JSON.stringify({ app_hash: appHash(content) }));
  assert.match(r.why()!, /local loop with no pictures[^]*publish nothing/);
  shot();
  const pass = () => {
    const same = { loop: '02', attempt: 1, at: '2026-12-25T10:00:00Z', passed: true, issues: [], trigger: 'run' as const, app_hash: appHash(content) };
    writeReport(r.runDir, { ...same, gate: 'data', tier: 4, query_hashes: {}, engine: 'hyper', vds_queries: 0 } as any);
    writeReport(r.runDir, { ...same, gate: 'a11y' } as any);
  };
  assert.match(r.why()!, /Data Gate hasn't passed/, 'no publish hook checks the Gates in a local loop');
  pass();
  assert.equal(r.why(), null);
  r.write('<p>second</p>');
  shot();
  assert.match(r.why()!, /isn't the app in its pictures: run "tools\/run\.ts save-loop 02"/);
  run(['save-loop', '02'], r.repo, {});
  assert.match(r.why()!, /the \.twbx in tmp\/loop-02\/ isn't the app in its pictures/);
  const last = r.save();
  pass();
  assert.equal(r.why(), null);
  fs.writeFileSync(path.join(shots, 'manifest.json'), JSON.stringify([{ file: 'desktop-02-a.png', what: 'story step 1 of 1: a' }]));
  assert.match(r.why()!, /no picture of part of the story \(phone step 1\): run local-shots\.ts/);
  fs.writeFileSync(path.join(shots, 'manifest.json'), '[]');
  r.publish(last); // a live smoke, then a fix: the pictures' app is still the loop's work
  r.write('<p>third</p>');
  shot();
  r.save();
  pass();
  assert.equal(r.why(), null);
});
