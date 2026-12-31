import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main } from '../tools/run.ts';
import { parsePhasesLog } from '../tools/stats/phases.ts';
import { runTool, tmpDir } from './helpers.ts';

const ID = '2026-12-15-001-test-run';
const NOW = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;

function started(env: NodeJS.ProcessEnv = {}) {
  const repo = tmpDir('harness-run-');
  const dir = path.join(repo, 'runs', ID);
  const out = main(['start', ID], repo, env);
  const write = (f: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  };
  const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
  return { repo, dir, out, write, read, run: (...argv: string[]) => main(argv, repo, env) };
}

test('start creates the run folder and marker, and prints the time', () => {
  const r = started({ CLAUDE_CODE_SESSION_ID: 'sess-1' });
  assert.match(r.out, NOW);
  assert.deepEqual(fs.readdirSync(r.dir).sort(), ['app', 'data', 'logs', 'references', 'scratchpad', 'screenshots', 'sessions.txt']);
  assert.equal(fs.readFileSync(path.join(r.repo, 'runs', '.current'), 'utf8').trim(), ID);
  assert.equal(r.read('sessions.txt'), 'sess-1\n');
});

test('start --test marks the run as a test, and only then', () => {
  const r = started();
  assert.equal(fs.existsSync(path.join(r.dir, 'test-mode')), false);
  assert.throws(() => r.run('start', `${ID}-x`, '--tset'), /usage/);
  assert.equal(fs.existsSync(path.join(r.repo, 'runs', `${ID}-x`)), false);
  assert.match(r.run('start', `${ID}-test`, '--test'), NOW);
  assert.match(fs.readFileSync(path.join(r.repo, 'runs', `${ID}-test`, 'test-mode'), 'utf8'), /Data App test/);
});

test('start refuses an existing run and IDs that leave runs/', () => {
  const r = started();
  assert.throws(() => r.run('start', ID), /already exists/);
  for (const bad of ['../x', '..', 'a/b', 'a\\b', '']) assert.throws(() => r.run('start', bad), /run ID/);
  assert.equal(fs.existsSync(path.join(r.dir, 'sessions.txt')), false); // no session ID in the environment
});

test('start refuses a Claude Code too old to keep a subagent cache for an hour, and makes nothing', () => {
  const repo = tmpDir('harness-run-');
  const config = tmpDir('claude-config-');
  const dir = path.join(config, 'projects', path.resolve(repo).replace(/[^A-Za-z0-9]/g, '-'));
  fs.mkdirSync(dir, { recursive: true });
  const env = { CLAUDE_CONFIG_DIR: config, CLAUDE_CODE_SESSION_ID: 'sess-1' };
  const running = (...versions: string[]) => fs.writeFileSync(path.join(dir, 'sess-1.jsonl'), [...versions.map((version) => JSON.stringify({ version })), '{"type":"mode"}', '{"cut'].join('\n'));
  running('2.1.353', '2.1.209'); // the last one counts: a session can be resumed on another version
  assert.throws(() => main(['start', ID], repo, env), /Claude Code 2\.1\.209, and a build needs 2\.1\.242/);
  assert.equal(fs.existsSync(path.join(repo, 'runs')), false);
  running('2.1.209', '2.1.1000');
  assert.match(main(['start', ID], repo, env), NOW);
  assert.match(main(['start', `${ID}-2`], repo, { ...env, CLAUDE_CODE_SESSION_ID: 'no-transcript' }), NOW);
});

test('phase appends lines the stats parser reads, and records each session once', () => {
  const r = started({ CLAUDE_CODE_SESSION_ID: 'sess-1' });
  r.run('phase', 'START', 'brief');
  main(['phase', 'START', 'critique', '00'], r.repo, { CLAUDE_CODE_SESSION_ID: 'sess-2' });
  r.run('phase', 'END', 'critique', '00');
  const lines = r.read('phases.log').trimEnd().split('\n');
  assert.match(lines[0].split(' ')[0], NOW);
  assert.deepEqual(lines.map((l) => l.split(' ').slice(1).join(' ')), ['START brief', 'START critique 00', 'END critique 00']);
  assert.deepEqual(parsePhasesLog(r.read('phases.log')).map((e) => e.loop), [null, 0, 0]);
  assert.equal(r.read('sessions.txt'), 'sess-1\nsess-2\n');
});

test('phase rejects a bad kind, phase or loop and writes nothing', () => {
  const r = started();
  assert.throws(() => r.run('phase', 'BEGIN', 'brief'), /START or END/);
  assert.throws(() => r.run('phase', 'START', 'lunch'), /phase must be/);
  assert.throws(() => r.run('phase', 'START', 'screenshots', '01'), /write their own phases/);
  assert.throws(() => r.run('phase', 'START', 'build', '1'), /two digits/);
  assert.equal(fs.existsSync(path.join(r.dir, 'phases.log')), false);
});

test('save-loop replaces the saved app and leaves the .twbx alone', () => {
  const r = started();
  r.write('tmp/loop-01/x.twbx', 'twbx');
  r.write('tmp/loop-01/app/old.js', 'old');
  assert.throws(() => r.run('save-loop', '01'), /app\/ is missing or empty/);
  assert.equal(r.read('tmp/loop-01/app/old.js'), 'old');
  r.write('app/js/main.js', 'new');
  r.run('save-loop', '01');
  assert.equal(r.read('tmp/loop-01/app/js/main.js'), 'new');
  assert.equal(fs.existsSync(path.join(r.dir, 'tmp/loop-01/app/old.js')), false);
  assert.equal(r.read('tmp/loop-01/x.twbx'), 'twbx');
  assert.throws(() => r.run('save-loop', '../x'), /two digits/);
});

test('finalise checks its sources before it removes anything', () => {
  const r = started();
  r.write('app/last.js', 'last');
  assert.throws(() => r.run('finalise', '02'), /loop-02\/app\/ is missing or empty/);
  r.write('tmp/loop-02/app/best.js', 'best');
  assert.throws(() => r.run('finalise', '02'), /one \.twbx .* found 0/);
  assert.equal(r.read('app/last.js'), 'last');
  r.write('tmp/loop-02/x.twbx', 'best twbx');
  r.run('finalise', '02');
  assert.equal(r.read('x.twbx'), 'best twbx');
  assert.deepEqual(fs.readdirSync(path.join(r.dir, 'app')), ['best.js']);
  r.write('tmp/loop-02/y.twbx', 'two');
  assert.throws(() => r.run('finalise', '02'), /found 2/);
});

test("final-from copies the last loop's screenshots and timings, only if its app is live and tested", () => {
  const r = started();
  let why: string | null = 'it was published at x and never tested';
  const run = (...argv: string[]) => main(argv, r.repo, {}, () => why);
  r.write('interactions.json', JSON.stringify([{ name: 'phone', device: 'phone' }, { name: 'tip', steps: [{ hover: 'Chart' }], expect: [{ text: 'x' }] }]));
  r.write('screenshots/loop-03/manifest.json', JSON.stringify([{ file: 'full.png' }, { file: 'filter-phone.png' }]));
  r.write('screenshots/loop-03/full.png', 'loop 3');
  r.write('performance-03.json', '{"loop":3}');
  r.write('screenshots/final/old.png', 'old');
  r.write('performance-final.json', 'old');
  assert.throws(() => run('final-from', '03'), /may not be the one loop 03 tested: it was published at x and never tested/);
  why = null;
  r.write('tmp/loop-04/app/x.js', 'x');
  assert.throws(() => run('final-from', '03'), /loop 04 came after loop 03/);
  assert.throws(() => run('final-from', '04'), /screenshots\/loop-04\/manifest\.json is missing/);
  assert.equal(r.read('screenshots/final/old.png'), 'old', 'nothing changed');
  fs.rmSync(path.join(r.dir, 'tmp'), { recursive: true });
  assert.throws(() => run('final-from', '03'), /loop 03's live run was the critic set \(no filter-tip\.png\), not the full suite: .*--loop final/);
  assert.equal(r.read('screenshots/final/old.png'), 'old', 'nothing changed');
  r.write('screenshots/loop-03/manifest.json', JSON.stringify([{ file: 'full.png' }, { file: 'filter-phone.png' }, { file: 'filter-tip.png' }]));
  assert.match(run('final-from', '03'), /screenshots and timings/);
  assert.deepEqual(fs.readdirSync(path.join(r.dir, 'screenshots/final')).sort(), ['from-loop.json', 'full.png', 'manifest.json']);
  assert.equal(JSON.parse(r.read('screenshots/final/from-loop.json')).loop, '03');
  assert.equal(r.read('performance-final.json'), '{"loop":3}');
  fs.rmSync(path.join(r.dir, 'performance-03.json'));
  run('final-from', '03');
  assert.equal(fs.existsSync(path.join(r.dir, 'performance-final.json')), false, 'no timings: no old final ones either');
  assert.throws(() => r.run('final-from', '03'), /publishes\.jsonl has no publish/, 'the real check, by default');
});

test('stamp writes finished_at into run.json, and needs one', () => {
  const r = started();
  assert.throws(() => r.run('stamp'), /run\.json is missing or not valid JSON/);
  r.write('run.json', '[]');
  assert.throws(() => r.run('stamp'), /not a JSON object/);
  r.write('run.json', '{"run_id":"x","finished_at":null,"model":"sonnet"}');
  const at = r.run('stamp');
  assert.match(at, NOW);
  assert.deepEqual(JSON.parse(r.read('run.json')), { run_id: 'x', finished_at: at, model: 'sonnet' });
});

test('finish removes the marker, and the other commands then need a run', () => {
  const r = started();
  r.run('finish');
  assert.equal(fs.existsSync(path.join(r.repo, 'runs', '.current')), false);
  for (const c of [['finish'], ['phase', 'START', 'brief'], ['save-loop', '01'], ['finalise', '01']]) assert.throws(() => r.run(...c), /no run in progress/);
});

test('the CLI gives a one-line error and a non-zero exit', () => {
  const r = runTool('run.ts', ['finish'], { cwd: tmpDir('harness-run-') });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^\[run\] no run in progress.*\n$/);
});

test('copy-data brings an earlier run\'s data and none of its findings', () => {
  const r = started();
  const old = path.join(r.repo, 'runs', 'old');
  fs.mkdirSync(path.join(old, 'data', 'source'), { recursive: true });
  assert.throws(() => r.run('copy-data', 'older'), /no run called/);
  fs.writeFileSync(path.join(old, 'data', 'source', 'a.csv'), 'x');
  for (const f of ['data-profile.md', 'facts.json']) fs.writeFileSync(path.join(old, f), 'found');
  const before = fs.readdirSync(r.dir).sort();
  r.run('copy-data', 'old');
  assert.equal(r.read('data/source/a.csv'), 'x');
  assert.deepEqual(fs.readdirSync(r.dir).sort(), before);
});

test('background copies a file the user named to where the researcher may read it, and nothing else', () => {
  const r = started();
  const inbox = path.join(r.repo, 'inbox', 'data');
  fs.mkdirSync(inbox, { recursive: true });
  for (const f of ['article.md', 'rows.csv']) fs.writeFileSync(path.join(inbox, f), 'words');
  assert.equal(r.run('background', 'inbox/data/article.md'), `runs/${ID}/data/background/article.md`);
  assert.equal(r.read('data/background/article.md'), 'words');
  for (const f of ['rows.csv', '../index.md', 'inbox/data/../index.md', '/etc/notes.txt']) assert.throws(() => r.run('background', f), /must be a \.md/, f);
  assert.throws(() => r.run('background', 'gone.md'), /does not exist/);
  assert.deepEqual(fs.readdirSync(path.join(r.dir, 'data', 'background')), ['article.md']);
});

test('copy-data and seed refuse the run in progress, however its name is spelled, and leave it alone', () => {
  const r = started();
  for (const f of ['data/a.csv', 'app/a.js', 'x.twbx', 'style-guide.md']) r.write(f, 'x');
  const before = fs.readdirSync(r.dir, { recursive: true }).sort();
  for (const command of ['copy-data', 'seed'])
    for (const id of process.platform === 'win32' ? [ID, ID.toUpperCase()] : [ID])
      assert.throws(() => r.run(command, id), /^Error: .* is the run in progress[^\n]*$/, `${command} ${id}`);
  assert.deepEqual(fs.readdirSync(r.dir, { recursive: true }).sort(), before);
});

test('seed copies an earlier run into app/ and loop 00, and changes nothing if part of it is missing', () => {
  const r = started();
  const old = path.join(r.repo, 'runs', 'old');
  fs.mkdirSync(path.join(old, 'app'), { recursive: true });
  fs.writeFileSync(path.join(old, 'app', 'a.js'), 'x');
  fs.writeFileSync(path.join(old, 'old.twbx'), 'zip');
  assert.throws(() => r.run('seed', 'old'), /style-guide/);
  assert.equal(fs.existsSync(path.join(r.dir, 'tmp')), false);
  fs.writeFileSync(path.join(old, 'style-guide.md'), 'guide');
  fs.mkdirSync(path.join(old, 'data'));
  for (const f of ['x.tdsx', 'x.csv']) fs.writeFileSync(path.join(old, 'data', f), 'data');
  r.run('seed', 'old');
  assert.deepEqual(['app/a.js', 'tmp/loop-00/app/a.js', 'tmp/loop-00/old.twbx', 'style-guide.md'].map(r.read), ['x', 'x', 'zip', 'guide']);
  assert.deepEqual(fs.readdirSync(path.join(r.dir, 'data')), ['x.tdsx']); // what the Data Gate checks against
  assert.throws(() => r.run('seed', '../old'), /no run called/);
});
