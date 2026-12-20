import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runTopicCheck, dataPaths, dataSample, parseVerdict, INBOX, STATE, PROMPT } from '../../scripts/ci/topic-check.mjs';
import { parseInbox, setRowCell } from '../../scripts/ci/lib/inbox-table.mjs';

const HEAD = '| ID | Week | Type | Source | Brief | Topic check | Status | Run ID | Published URL | Posted | Notes |\n|---|---|---|---|---|---|---|---|---|---|---|\n';
const ROWS = [
  '| 001 | pilot | remake | https://public.tableau.com/viz/Marathon | Marathon splits | ok | queued | | | | |',
  '| 002 | W51 | fresh | `inbox/data/<file>.csv` | | ok | queued | | | | |',
  '| 003 | W51 | fresh | `inbox/data/votes.csv` | Votes | | queued | | | | |',
];

function repo(rows = ROWS) {
  const root = mkdtempSync(join(tmpdir(), 'topic-'));
  mkdirSync(join(root, 'inbox/data'), { recursive: true });
  writeFileSync(join(root, INBOX), `# Inbox\n\n${HEAD}${rows.join('\n')}\n`);
  writeFileSync(join(root, PROMPT), 'PROMPT v1');
  writeFileSync(join(root, 'inbox/data/votes.csv'), 'party,votes\nA,1\nB,2\nC,3\nD,4\nE,5\nF,6\nG,7\n');
  return root;
}

// Fake classifier: flags anything mentioning votes.
function fake() {
  const calls = [];
  const classify = async (system, user) => {
    calls.push({ system, user });
    return /votes/i.test(user)
      ? { verdict: 'flagged', reason: 'elections', suggested_angle: 'none', suggested_replacement: 'rainfall by area' }
      : { verdict: 'ok', reason: '', suggested_angle: '', suggested_replacement: '' };
  };
  return { calls, classify };
}

async function run(root, classify, full = false) {
  const r = await runTopicCheck({ root, classify, full });
  writeFileSync(join(root, INBOX), r.text);
  writeFileSync(join(root, STATE), r.stateText);
  return r;
}
const cells = (root) => Object.fromEntries(parseInbox(readFileSync(join(root, INBOX), 'utf8')).rows.map((r) => [r.cells.ID, r.cells['Topic check']]));

test('first scan: hand-set ok is rescanned, placeholder cleared, data sample sent', async () => {
  const root = repo();
  const f = fake();
  const r = await run(root, f.classify);
  assert.equal(f.calls.length, 2); // 001 and 003; 002 is a placeholder
  assert.deepEqual(r.reset.sort(), ['001', '002']);
  const c = cells(root);
  assert.equal(c['001'], 'ok');
  assert.equal(c['002'], '');
  assert.equal(c['003'], 'flagged: elections — suggested angle: none; suggested replacement: rainfall by area');
  const user = f.calls.find((x) => x.user.includes('003')).user;
  assert.match(user, /party,votes\nA,1\nB,2\nC,3\nD,4\nE,5\n/);
  assert.doesNotMatch(user, /F,6/);
  assert.equal(f.calls[0].system, 'PROMPT v1');
});

test('second scan with no changes calls nothing and changes nothing', async () => {
  const root = repo();
  await run(root, fake().classify);
  const f = fake();
  const r = await run(root, f.classify);
  assert.equal(f.calls.length, 0);
  assert.equal(r.changed, false);
});

test('hand override of a flag to ok is reset and rescanned', async () => {
  const root = repo();
  await run(root, fake().classify);
  const text = readFileSync(join(root, INBOX), 'utf8');
  const p = parseInbox(text);
  writeFileSync(join(root, INBOX), setRowCell(text, p, p.rows[2], 'Topic check', 'ok'));
  const f = fake();
  const r = await run(root, f.classify);
  assert.deepEqual(r.reset, ['003']);
  assert.equal(f.calls.length, 1);
  assert.match(cells(root)['003'], /^flagged: elections/);
});

test('editing Brief or Notes triggers a rescan of that row only', async () => {
  const root = repo();
  await run(root, fake().classify);
  const text = readFileSync(join(root, INBOX), 'utf8');
  const p = parseInbox(text);
  writeFileSync(join(root, INBOX), setRowCell(text, p, p.rows[0], 'Notes', 'new note'));
  const f = fake();
  await run(root, f.classify);
  assert.equal(f.calls.length, 1);
  assert.match(f.calls[0].user, /Inbox row 001/);
});

test('changing the data file or the prompt triggers rescans', async () => {
  const root = repo();
  await run(root, fake().classify);
  writeFileSync(join(root, 'inbox/data/votes.csv'), 'party,votes,region\nA,1,x\n');
  let f = fake();
  await run(root, f.classify);
  assert.equal(f.calls.length, 1);
  writeFileSync(join(root, PROMPT), 'PROMPT v2 (sharper)');
  f = fake();
  await run(root, f.classify);
  assert.equal(f.calls.length, 2);
});

test("a row whose data file isn't here keeps its verdict, and isn't judged on its name", async () => {
  const root = repo();
  await run(root, fake().classify);
  const before = readFileSync(join(root, INBOX), 'utf8');
  const state = readFileSync(join(root, STATE), 'utf8');
  rmSync(join(root, 'inbox/data/votes.csv'));
  const f = fake();
  const r = await run(root, f.classify, true);
  assert.deepEqual([r.unseen, f.calls.length], [['003'], 1]);
  assert.equal(cells(root)['003'], parseInbox(before).rows.find((x) => x.cells.ID === '003').cells['Topic check']);
  assert.deepEqual(r.state.rows['003'], JSON.parse(state).rows['003']);
});

test('status changes by the harness do not trigger a rescan', async () => {
  const root = repo();
  await run(root, fake().classify);
  const text = readFileSync(join(root, INBOX), 'utf8');
  const p = parseInbox(text);
  writeFileSync(join(root, INBOX), setRowCell(text, p, p.rows[0], 'Status', 'building'));
  const f = fake();
  await run(root, f.classify);
  assert.equal(f.calls.length, 0);
});

test('API failure leaves the cell blank (never ok) and records no state', async () => {
  const root = repo();
  const r = await run(root, async () => { throw new Error('boom'); });
  assert.equal(r.errors.length, 2);
  const c = cells(root);
  assert.equal(c['001'], ''); // the hand-set ok is gone
  assert.equal(c['003'], '');
  assert.deepEqual(r.state.rows, {});
});

test('--full rescans everything', async () => {
  const root = repo();
  await run(root, fake().classify);
  const f = fake();
  await run(root, f.classify, true);
  assert.equal(f.calls.length, 2);
});

test('dataPaths and dataSample', () => {
  assert.deepEqual(dataPaths('https://x/y + `inbox/data/a.csv`'), ['inbox/data/a.csv']);
  const root = repo();
  assert.match(dataSample(root, 'inbox/data/missing.csv'), /not found/);
  writeFileSync(join(root, 'inbox/data/x.xlsx'), 'bin');
  assert.match(dataSample(root, 'inbox/data/x.xlsx'), /not sampled/);
});

test('parseVerdict accepts JSON with surrounding text and rejects bad verdicts', () => {
  assert.equal(parseVerdict('```json\n{"verdict":"ok","reason":""}\n```').verdict, 'ok');
  assert.throws(() => parseVerdict('{"verdict":"maybe"}'), /bad verdict/);
  assert.throws(() => parseVerdict('nothing'), /no JSON/);
});

test('without a key it says skipped and changes nothing, except on GitHub, where that is an error', () => {
  const root = repo();
  const run = (env) => spawnSync(process.execPath, ['scripts/ci/topic-check.mjs', '--root', root], { encoding: 'utf8', env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...env } });
  const before = readFileSync(join(root, INBOX), 'utf8');
  const local = run({});
  assert.deepEqual([local.status, /^skipped: ANTHROPIC_API_KEY is not set/.test(local.stdout)], [0, true], local.stderr);
  assert.equal(readFileSync(join(root, INBOX), 'utf8'), before);
  assert.equal(run({ GITHUB_ACTIONS: 'true' }).status, 1);
});
