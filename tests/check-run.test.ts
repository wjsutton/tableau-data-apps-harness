import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { checkRun } from '../tools/check-run.ts';
import { runTool, tmpDir } from './helpers.ts';

const ID = '2026-12-15-001-test-run';
const RUN = {
  run_id: ID, inbox_id: '001', week: 'pilot', detective: 'off', route: 'fresh', route_reason: 'r', source: 's', status: 'published', skip_reason: null,
  loops: 1, best_loop: 1, critic_scores: [], stop_reason: 'passed', published_url: 'https://x.test', published_at: '2026-12-15T09:29:00Z', started_at: '2026-12-15T09:00:00Z', finished_at: '2026-12-15T12:00:00Z',
  harness_version: { sha: 'a', tag: null }, vizcritique_version: '0.1.0', mcp_versions: {}, model: 'sonnet', models: { coordinator: ['m'] },
};
const FINAL = 'screenshots/final/manifest.json';
const shot = (file: string, at?: string, ok = true) => ({ file, taken_at: at && `2026-12-15T${at}.000Z`, checks: [{ check: { text: 'x' }, ok, found: '' }] });
const SHOTS = [shot('full.png', '11:00:00'), shot('filter-men-only.png', '11:01:00'), shot('filter-phone.png', '11:02:00')];
/** A phases.log with a timed build 01, and these lines after it, each with its time on the day. */
const phases = (...more: string[]) => ['09:00:00Z START build 01', '09:30:00Z END build 01', ...more].map((l) => `2026-12-15T${l}\n`).join('');
const CRITIQUE_01 = ['09:31:00Z START critique 01', '09:40:00Z END critique 01'];

/** A complete published run; each case then breaks one thing. */
function complete() {
  const repo = tmpDir('harness-check-');
  const dir = path.join(repo, 'runs', ID);
  const write = (f: string, v: unknown) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), typeof v === 'string' ? v : JSON.stringify(v));
  };
  const rm = (...files: string[]) => { for (const f of files) fs.rmSync(path.join(dir, f), { recursive: true }); };
  write('sessions.txt', 'sess-1\n');
  write('logs/sess-1.jsonl', '{}');
  write('stats.json', { sessions: ['sess-1'] });
  write('run.json', RUN);
  write('interactions.json', [{ name: 'Men only', steps: [{ select: 'Gender', value: 'Male' }], expect: [{ text: '111 men' }] }, { name: 'phone', device: 'phone' }]);
  write('screenshots/loop-01/manifest.json', [shot('full.png', '10:00:00'), shot('filter-men-only.png', '10:01:00')]);
  write(FINAL, SHOTS);
  write('phases.log', phases());
  write('publishes.jsonl', '{"at":"2026-12-15T09:10:00Z","loop":"01","workbook":"Data App"}\n{"at":"2026-12-15T09:29:00Z","loop":"01","workbook":"Data App"}\n');
  for (const f of ['handover.md', 'handover-check.md', 'x.twbx', 'app/main.js']) write(f, 'x');
  return { repo, dir, write, rm, run: (more: object) => write('run.json', { ...RUN, ...more }) };
}

type Case = [what: string, change: (r: ReturnType<typeof complete>) => void, ...problems: RegExp[]];
function check(cases: Case[]) {
  for (const [what, change, ...expected] of cases) {
    const r = complete();
    change(r);
    const { problems, notes } = checkRun(r.dir);
    assert.equal(problems.length, expected.length, `${what}: ${problems.join('\n')}`);
    expected.forEach((re, i) => assert.match(problems[i], re, what));
    assert.deepEqual(notes, [], what);
  }
}

test('a published run: each thing that can be missing or wrong is one problem', () => check([
  ['complete', () => {}],

  ['an uncopied, uncounted session', (r) => r.write('sessions.txt', 'sess-1\nsess-2\n'), /logs\/sess-2\.jsonl is missing/, /sess-2 is not counted in stats\.json/],
  ['an empty list of sessions', (r) => r.write('sessions.txt', '\n'), /sessions\.txt is missing or empty/],
  ['no list of sessions', (r) => r.rm('sessions.txt'), /sessions\.txt is missing or empty/],
  ['broken stats', (r) => r.write('stats.json', '{oops'), /sess-1 is not counted/],
  ['no stats', (r) => r.rm('stats.json'), /sess-1 is not counted/],

  ['no run.json', (r) => r.rm('run.json'), /run\.json is missing/],
  ['a field missing, and one with no value', (r) => r.run({ loops: undefined, published_url: null }), /run\.json has no loops, published_url/],
  ['an unknown status', (r) => r.run({ status: 'building' }), /status/],
  ['no workbook or app source', (r) => r.rm('x.twbx', 'app/main.js'), /\.twbx/, /app\//],
  ['no check of the handover', (r) => r.rm('handover-check.md'), /handover-check\.md is missing/],

  ['the detective was used, but left no story', (r) => r.run({ detective: 'used' }), /story\/06_story_brief\.md is missing/],
  ['the detective was used', (r) => { r.run({ detective: 'used' }); r.write('story/06_story_brief.md', 'x'); }],
  ['the detective failed', (r) => r.run({ detective: 'failed' })],
  ['an unknown word for the detective', (r) => r.run({ detective: 'on' }), /detective is "on", not used, off or failed/],

  ['the time of an earlier publish', (r) => r.run({ published_at: '2026-12-15T09:10:00Z' }), /published_at is 2026-12-15T09:10:00Z, but loop 01 was last published at 2026-12-15T09:29:00Z/],
  ['the same time, written another way', (r) => r.run({ published_at: '2026-12-15T09:29:00.000Z' })],
  ['a loop that was not published', (r) => r.run({ best_loop: 2 }), /published_at can't be checked: publishes\.jsonl has no publish of loop 02/],
  ['a broken log of publishes', (r) => r.write('publishes.jsonl', 'broken\n'), /can't be checked/],
  ['no log of publishes', (r) => r.rm('publishes.jsonl'), /can't be checked/],

  ['no phases', (r) => r.rm('phases.log'), /phases\.log is missing/],
  ['a phase marked after the work, and one left open', (r) => r.write('phases.log', phases('09:40:00Z START critique 02', '09:40:00Z END critique 02', '09:50:00Z START handover')), /critique 02 took 0 s/, /handover has a START but no END/],
  ['a failed perf.ts, over in 2 s: tools time themselves', (r) => r.write('phases.log', phases('09:10:00Z START perf 01', '09:10:02Z END perf 01'))],
  ['two critiques that were not timed', (r) => { r.write('critique-01.json', {}); r.write('critique-02.json', {}); }, /phases\.log has no "critique 01", "critique 02"/],
  ['one of two', (r) => { r.write('critique-01.json', {}); r.write('critique-02.json', {}); r.write('phases.log', phases(...CRITIQUE_01)); }, /has no "critique 02"/],
  ['a critique that was timed', (r) => { r.write('critique-01.json', {}); r.write('phases.log', phases(...CRITIQUE_01)); }],

  ['no final screenshots', (r) => r.rm('screenshots/final'), /final\/manifest\.json is missing/],
  ['a final screenshot missing', (r) => r.write(FINAL, SHOTS.slice(0, 2)), /no filter-phone\.png/],
  ['final screenshots copied from a loop', (r) => { r.write('interactions.json', [{ name: 'Men only', device: 'phone' }]); fs.cpSync(path.join(r.dir, 'screenshots/loop-01'), path.join(r.dir, 'screenshots/final'), { recursive: true }); }, /not taken after.*full\.png, filter-men-only\.png/],
  ['a final screenshot with no time', (r) => r.write(FINAL, [SHOTS[0], shot('filter-men-only.png'), SHOTS[2]]), /not taken after.*: filter-men-only\.png/],
  ['finished_at by hand, before the end', (r) => r.run({ finished_at: '2026-12-15T09:20:00Z' }), /finished_at is before the last phase/],
  ['finished_at not a time', (r) => r.run({ finished_at: 'soon' }), /finished_at is "soon", not a time/],
  ['a test with no name', (r) => r.write('interactions.json', '[{"steps": []}]'), /entry 0 needs a "name"/],
  ['no interactions.json', (r) => r.rm('interactions.json'), /interactions\.json/],
]));

test('final screenshots copied by run.ts final-from stand only for the last loop, if its app is live and tested', () => {
  const copy = (r: ReturnType<typeof complete>, loop = '01') => {
    fs.cpSync(path.join(r.dir, `screenshots/loop-${loop}`), path.join(r.dir, 'screenshots/final'), { recursive: true });
    r.write('screenshots/final/from-loop.json', { loop });
  };
  const tested = () => null;
  const problems = (r: ReturnType<typeof complete>, why: ReturnType<typeof tested> | string = null) => checkRun(r.dir, () => why).problems;
  const r = complete();
  r.write('interactions.json', [{ name: 'Men only', device: 'phone' }]);
  copy(r);
  assert.deepEqual(checkRun(r.dir, tested).problems, []);
  r.write('interactions.json', [{ name: 'Men only', device: 'phone' }, { name: 'tip', steps: [{ hover: 'Chart' }], expect: [{ text: 'x' }] }]);
  assert.deepEqual(problems(r), ['screenshots/final/ has no filter-tip.png, so the published app never had a full live run: take final screenshots (screenshot.ts --loop final)'], 'a copy of a critic-set loop');
  r.write('interactions.json', [{ name: 'Men only', device: 'phone' }]);
  assert.match(problems(r, 'it was published at x and never tested').join(), /copied from loop 01, but the live app may not be the one it tested: it was published at x/);
  assert.match(checkRun(r.dir).problems.join(), /the publish at .* has no app_hash/, 'the real check, by default');
  r.run({ best_loop: 2 });
  assert.match(problems(r).join(), /copied from loop 01, but best_loop is 2/);
  r.run({});
  r.write('screenshots/loop-02/manifest.json', []);
  assert.match(problems(r).join(), /loop 02 came after it/);
  r.rm('screenshots/loop-02');
  r.write('screenshots/final/manifest.json', SHOTS);
  assert.deepEqual(problems(r), ["screenshots/final/manifest.json is not loop 01's"]);
});

const NOT_PUBLISHED = { best_loop: null, published_url: null, published_at: null };
const SKIPPED = { ...NOT_PUBLISHED, status: 'skipped', loops: 0, route: null };
const BLOCKED = { ...NOT_PUBLISHED, status: 'blocked', vizcritique_version: null };
test('a skipped run needs only run.json and its sessions; a blocked one its phases and handover too', () => check([
  ['skipped', (r) => { r.run({ ...SKIPPED, skip_reason: 'no data' }); r.rm('screenshots', 'interactions.json', 'x.twbx', 'app', 'phases.log', 'handover.md', 'handover-check.md'); }],
  ['skipped, with no reason', (r) => r.run(SKIPPED), /run\.json has no skip_reason/],
  ['blocked', (r) => { r.run({ ...BLOCKED, skip_reason: 'the Data Gate never passed' }); r.rm('screenshots', 'x.twbx', 'handover-check.md'); }],
  ['blocked, with nothing recorded', (r) => { r.run(BLOCKED); r.rm('handover.md', 'phases.log', 'stats.json'); }, /not counted/, /run\.json has no skip_reason/, /phases\.log is missing/, /handover\.md is missing/],
]));

test('a failed interaction check is a note; a number on the first screen that is no Fact is a problem', () => {
  const r = complete();
  const final = (...checks: object[]) => {
    r.write(FINAL, [{ ...SHOTS[0], checks: [{ check: { text: 'x' }, ok: false, found: '' }, ...checks] }, ...SHOTS.slice(1)]);
    return checkRun(r.dir);
  };
  const notes = ['1 of 3 final interaction checks failed'];
  const numbers = { check: { numbers_are_facts: true }, ok: true, found: '9 numbers, all known' };
  assert.deepEqual(final(), { problems: [], notes });
  assert.deepEqual(final(numbers), { problems: [], notes });
  assert.deepEqual(final({ ...numbers, ok: false, found: 'not in facts.json or data-profile.md: 2708 in "2708 men"' }),
    { problems: ['the published app states numbers not in facts.json or data-profile.md: 2708 in "2708 men"'], notes });
});

test('the CLI exits 0 or 1 and prints one line per problem', () => {
  const r = complete();
  const cli = (id: string) => runTool('check-run.ts', ['--run', id], { cwd: r.repo });
  const ok = cli(ID);
  assert.deepEqual([ok.status, ok.stdout], [0, 'run record is complete\n']);
  r.rm('x.twbx');
  const bad = cli(ID);
  assert.deepEqual([bad.status, bad.stdout.trim().split('\n').length], [1, 1]);
  assert.equal(cli('../x').status, 1);
});

test('an app whose kit.js is not the kit is a note, never a problem', () => {
  const r = complete();
  const kit = fs.readFileSync('tools/app/kit/kit.js', 'utf8');
  const notes = () => { const { problems, notes } = checkRun(r.dir, () => null); assert.ok(!problems.join().includes('kit.js')); return notes.filter((n) => n.includes('kit.js')).length; };
  assert.equal(notes(), 0, 'no kit');
  r.write('app/A/Packages/x/content/src/kit.js', kit.replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'));
  assert.equal(notes(), 0, 'line endings are no change');
  r.write('app/A/Packages/x/content/src/kit.js', `${kit}\n// mended`);
  assert.equal(notes(), 1);
});
