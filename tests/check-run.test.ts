import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { checkRun } from '../tools/check-run.ts';
import { tmpDir } from './helpers.ts';

const ID = '2026-12-15-001-test-run';
const RUN = {
  run_id: ID, inbox_id: '001', week: 'pilot', detective: 'off', route: 'fresh', route_reason: 'r', source: 's', status: 'published', skip_reason: null,
  loops: 1, best_loop: 1, critic_scores: [], stop_reason: 'passed', published_url: 'https://x.test', published_at: '2026-12-15T09:29:00Z', started_at: 't', finished_at: 't',
  harness_version: { sha: 'a', tag: null }, vizcritique_version: '0.1.0', mcp_versions: {}, model: 'sonnet', models: { coordinator: ['m'] },
};
const shot = (file: string, at?: string, ok = true) => ({ file, taken_at: at && `2026-12-15T${at}.000Z`, checks: [{ check: { text: 'x' }, ok, found: '' }] });

/** A complete published run; each test then breaks one thing. */
function complete() {
  const repo = tmpDir('harness-check-');
  const dir = path.join(repo, 'runs', ID);
  const write = (f: string, v: unknown) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), typeof v === 'string' ? v : JSON.stringify(v));
  };
  const rm = (f: string) => fs.rmSync(path.join(dir, f), { recursive: true });
  write('sessions.txt', 'sess-1\n');
  write('logs/sess-1.jsonl', '{}');
  write('stats.json', { sessions: ['sess-1'] });
  write('run.json', RUN);
  write('interactions.json', [{ name: 'Men only', steps: [{ select: 'Gender', value: 'Male' }], expect: [{ text: '111 men' }] }, { name: 'phone', device: 'phone' }]);
  write('screenshots/loop-01/manifest.json', [shot('full.png', '10:00:00'), shot('filter-men-only.png', '10:01:00')]);
  write('screenshots/final/manifest.json', [shot('full.png', '11:00:00'), shot('filter-men-only.png', '11:01:00'), shot('filter-phone.png', '11:02:00')]);
  write('phases.log', '2026-12-15T09:00:00Z START build 01\n2026-12-15T09:30:00Z END build 01\n');
  write('publishes.jsonl', '{"at":"2026-12-15T09:10:00Z","loop":"01","workbook":"Data App"}\n{"at":"2026-12-15T09:29:00Z","loop":"01","workbook":"Data App"}\n');
  write('handover.md', 'x');
  write('handover-check.md', 'x');
  write('x.twbx', 'x');
  write('app/main.js', 'x');
  return { repo, dir, write, rm };
}

function fails(r: ReturnType<typeof complete>, ...expected: RegExp[]) {
  const { problems } = checkRun(r.dir);
  assert.equal(problems.length, expected.length, problems.join('\n'));
  expected.forEach((re, i) => assert.match(problems[i], re));
}

test('a complete run has no problems', () => assert.deepEqual(checkRun(complete().dir), { problems: [], notes: [] }));

test('sessions: missing or empty list, uncopied transcript, uncounted session', () => {
  const r = complete();
  r.write('sessions.txt', 'sess-1\nsess-2\n');
  fails(r, /logs\/sess-2\.jsonl is missing/, /sess-2 is not counted in stats\.json/);
  r.write('sessions.txt', '\n');
  fails(r, /sessions\.txt is missing or empty/);
  r.rm('sessions.txt');
  fails(r, /sessions\.txt is missing or empty/);
});

test('phases: not timed, left open, or marked after the work', () => {
  const r = complete();
  r.write('phases.log', '2026-12-15T09:00:00Z START critique 02\n2026-12-15T09:00:00Z END critique 02\n2026-12-15T09:10:00Z START handover\n');
  fails(r, /critique 02 took 0 s/, /handover has a START but no END/);
  r.rm('phases.log');
  fails(r, /phases\.log is missing/);
});

test('published_at is the last publish of the loop that was published', () => {
  const r = complete();
  r.write('run.json', { ...RUN, published_at: '2026-12-15T09:10:00Z' });
  fails(r, /published_at is 2026-12-15T09:10:00Z, but loop 01 was last published at 2026-12-15T09:29:00Z/);
  r.write('run.json', { ...RUN, published_at: '2026-12-15T09:29:00.000Z' });
  fails(r);
  r.write('run.json', { ...RUN, best_loop: 2 });
  fails(r, /published_at can't be checked: publishes\.jsonl has no publish of loop 02/);
  r.write('run.json', RUN);
  r.write('publishes.jsonl', 'broken\n');
  fails(r, /can't be checked/);
  r.rm('publishes.jsonl');
  fails(r, /can't be checked/);
});

test('the handover and the check of its claims are both there', () => {
  const r = complete();
  r.rm('handover-check.md');
  fails(r, /handover-check\.md is missing/);
});

test('every critique that was written was timed; tools time themselves, however quick', () => {
  const r = complete();
  const log = '2026-12-15T09:00:00Z START build 01\n2026-12-15T09:30:00Z END build 01\n';
  r.write('critique-01.json', {});
  r.write('critique-02.json', {});
  fails(r, /phases\.log has no "critique 01", "critique 02"/);
  r.write('phases.log', `${log}2026-12-15T09:31:00Z START critique 01\n2026-12-15T09:40:00Z END critique 01\n`);
  fails(r, /has no "critique 02"/);
  r.rm('critique-02.json');
  fails(r);
  r.write('phases.log', `${log}2026-12-15T09:31:00Z START critique 01\n2026-12-15T09:40:00Z END critique 01\n2026-12-15T09:10:00Z START perf 01\n2026-12-15T09:10:02Z END perf 01\n`);
  fails(r); // a failed perf.ts can be over in 2 s
});

test('missing or broken stats.json is reported, not thrown', () => {
  const r = complete();
  r.write('stats.json', '{oops');
  fails(r, /sess-1 is not counted/);
  r.rm('stats.json');
  fails(r, /sess-1 is not counted/);
});

test('final screenshots: missing, incomplete, or copied from a loop', () => {
  const r = complete();
  r.write('screenshots/final/manifest.json', [shot('full.png', '11:00:00'), shot('filter-men-only.png', '11:01:00')]);
  fails(r, /no filter-phone\.png/);
  fs.cpSync(path.join(r.dir, 'screenshots/loop-01'), path.join(r.dir, 'screenshots/final'), { recursive: true });
  r.write('interactions.json', [{ name: 'Men only', device: 'phone' }]);
  fails(r, /not taken after.*full\.png, filter-men-only\.png/);
  r.write('screenshots/final/manifest.json', [shot('full.png', '11:00:00'), shot('filter-men-only.png')]);
  fails(r, /not taken after.*: filter-men-only\.png/);
  r.rm('screenshots/final');
  fails(r, /final\/manifest\.json is missing/);
});

test('a missing or invalid interactions.json is a problem', () => {
  const r = complete();
  r.write('interactions.json', '[{"steps": []}]');
  fails(r, /entry 0 needs a "name"/);
  r.rm('interactions.json');
  fails(r, /interactions\.json/);
});

test('failed interaction checks are a note, not a problem', () => {
  const r = complete();
  r.write('screenshots/final/manifest.json', [shot('full.png', '11:00:00', false), shot('filter-men-only.png', '11:01:00'), shot('filter-phone.png', '11:02:00')]);
  const { problems, notes } = checkRun(r.dir);
  assert.deepEqual(problems, []);
  assert.equal(notes.length, 1);
  assert.match(notes[0], /1 of 3 .*failed/);
});

test('a number on the first screen that is no Fact is a problem, not a note', () => {
  const r = complete();
  const numbers = (ok: boolean) => ({ check: { numbers_are_facts: true }, ok, found: ok ? '9 numbers, all known' : 'not in facts.json or data-profile.md: 2708 in "2708 men"' });
  const final = (ok: boolean) => r.write('screenshots/final/manifest.json', [
    { ...shot('full.png', '11:00:00', false), checks: [...shot('full.png', undefined, false).checks, numbers(ok)] }, shot('filter-men-only.png', '11:01:00'), shot('filter-phone.png', '11:02:00')]);
  final(false);
  fails(r, /states numbers not in facts\.json .*2708/);
  assert.match(checkRun(r.dir).notes.join(), /^1 of 3 /);
  final(true);
  fails(r);
});

test('run.json: missing, missing fields, wrong status', () => {
  const r = complete();
  const { loops, ...rest } = RUN;
  r.write('run.json', { ...rest, published_url: null });
  fails(r, /run\.json has no loops, published_url/);
  r.write('run.json', { ...RUN, status: 'building' });
  fails(r, /status/);
  r.rm('run.json');
  fails(r, /run\.json is missing/);
});

test('a published run needs its workbook and app source', () => {
  const r = complete();
  r.rm('x.twbx');
  r.rm('app/main.js');
  fails(r, /\.twbx/, /app\//);
});

test('run.json says what became of the detective, and its story is there if it was used', () => {
  const r = complete();
  r.write('run.json', { ...RUN, detective: 'used' });
  fails(r, /story\/06_story_brief\.md is missing/);
  r.write('story/06_story_brief.md', 'x');
  fails(r);
  r.write('run.json', { ...RUN, detective: 'failed' });
  fails(r);
  r.write('run.json', { ...RUN, detective: 'on' });
  fails(r, /detective is "on", not used, off or failed/);
});

test('a skipped run needs only run.json and its sessions', () => {
  const r = complete();
  r.write('run.json', { ...RUN, status: 'skipped', skip_reason: 'no data', loops: 0, best_loop: null, published_url: null, published_at: null, route: null });
  for (const f of ['screenshots', 'interactions.json', 'x.twbx', 'app']) r.rm(f);
  fails(r);
  r.write('run.json', { ...RUN, status: 'skipped' });
  fails(r, /run\.json has no skip_reason/);
});

test('a blocked run needs its phases, sessions and handover, but nothing published', () => {
  const r = complete();
  const nothing = { best_loop: null, published_url: null, published_at: null, vizcritique_version: null };
  r.write('run.json', { ...RUN, ...nothing, status: 'blocked', skip_reason: 'the Data Gate never passed' });
  for (const f of ['screenshots', 'x.twbx', 'handover-check.md']) r.rm(f);
  fails(r);
  r.write('run.json', { ...RUN, ...nothing, status: 'blocked' });
  r.rm('handover.md');
  r.rm('phases.log');
  r.rm('stats.json');
  fails(r, /not counted/, /run\.json has no skip_reason/, /phases\.log is missing/, /handover\.md is missing/);
});

test('the CLI exits 0 or 1 and prints one line per problem', () => {
  const r = complete();
  const tsx = pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href;
  const cli = (id: string) => spawnSync(process.execPath, ['--import', tsx, path.resolve('tools/check-run.ts'), '--run', id], { cwd: r.repo, encoding: 'utf8' });
  const ok = cli(ID);
  assert.deepEqual([ok.status, ok.stdout], [0, 'run record is complete\n']);
  r.rm('x.twbx');
  const bad = cli(ID);
  assert.deepEqual([bad.status, bad.stdout.trim().split('\n').length], [1, 1]);
  assert.equal(cli('../x').status, 1);
});
