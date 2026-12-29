// The Critic's one Bash command: tools/csv_sql.py reads a run's CSVs and can't write, and guard-critic-bash.mjs lets nothing else run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse } from 'yaml';
import { denial, runHook, start, tmpDir } from './helpers.ts';

/** A copy of the tool in a repo of its own, with run r1's CSV, a file it must not read and a run it must not reach. */
function repo() {
  const root = tmpDir('csv sql-');
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write('tools/csv_sql.py', fs.readFileSync('tools/csv_sql.py', 'utf8'));
  write('runs/r1/data/mile-splits.csv', 'runner,mile_number,elapsed_seconds\nA,1,300\nA,13,3900\nB,1,310\nB,13,3800\nC,1,320\n');
  write('runs/r1/secret.csv', 'x\n1\n');
  write('runs/r2/data/other.csv', 'y\n2\n');
  const sql = (...args: string[]) => spawnSync('python3', ['-B', '-X', 'utf8', path.join(root, 'tools', 'csv_sql.py'), ...args], { cwd: root, encoding: 'utf8' });
  const later = (...args: string[]) => start('python3', ['-B', '-X', 'utf8', path.join(root, 'tools', 'csv_sql.py'), ...args], { cwd: root });
  return { root, sql, later };
}

test('csv_sql: one SELECT over the run\'s CSVs, as a capped table', () => {
  const { sql } = repo();
  const counted = sql('r1', 'SELECT COUNT(DISTINCT runner) AS runners FROM mile_splits');
  assert.equal(counted.status, 0, counted.stderr);
  assert.match(counted.stdout, /\| runners \|\n\|-+\|\n\| 3 +\|\n1 row\(s\)/);
  const capped = sql('r1', 'SELECT * FROM mile_splits', '--limit', '2');
  assert.match(capped.stdout, /2 row\(s\), cut at 2/);
  assert.equal(capped.stdout.split('\n').filter((l) => l.startsWith('| ')).length, 3); // header and two rows
  const bad = sql('r1', 'SELECT nope FROM mile_splits');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /mile_splits\(runner VARCHAR, mile_number BIGINT, elapsed_seconds BIGINT\)/); // says what it does have
});

test('csv_sql: `data` names a run\'s only CSV; with two it has to be said which', () => {
  const { root, sql } = repo();
  assert.match(sql('r1', 'SELECT COUNT(*) AS n FROM data').stdout, /\| 5 \|/);
  assert.equal(sql('r1', 'SELECT nope FROM data').stderr.match(/runner VARCHAR/g)?.length, 1, 'the columns are listed once');
  fs.writeFileSync(path.join(root, 'runs', 'r1', 'data', 'ferries.csv'), 'ferry\nA\n');
  assert.match(sql('r1', 'SELECT * FROM data').stderr, /tables:\s+ferries\([^]*mile_splits\(/);
  fs.writeFileSync(path.join(root, 'runs', 'r2', 'data', 'data.csv'), 'z\n7\n');
  fs.rmSync(path.join(root, 'runs', 'r2', 'data', 'other.csv'));
  assert.match(sql('r2', 'SELECT z FROM data').stdout, /\| 7 \|/, 'a file of that name is itself');
});

test('csv_sql: a column that isn\'t there gets the closest that is, quoted when it needs quotes', () => {
  const { root, sql } = repo();
  fs.writeFileSync(path.join(root, 'runs', 'r1', 'data', 'splits.csv'), 'Last Name,Split Time_seconds\nHall,300\n');
  const spaced = sql('r1', 'SELECT Split_Time_seconds FROM splits');
  assert.equal(spaced.status, 1);
  assert.match(spaced.stderr, /no column 'Split_Time_seconds'; did you mean "Split Time_seconds"\?/);
  assert.match(spaced.stderr, /splits\("Last Name" VARCHAR, "Split Time_seconds" BIGINT\)/);
  assert.match(sql('r1', 'SELECT elapsed_secs FROM mile_splits').stderr, /did you mean elapsed_seconds\?/);
  assert.doesNotMatch(sql('r1', 'SELEC 1').stderr, /did you mean/);
});

test('csv_sql: it writes nothing and reads nothing outside runs/<run-id>/data/*.csv', async () => {
  const { root, later } = repo();
  const before = fs.readdirSync(root, { recursive: true }).sort();
  const calls: string[][] = [
    "COPY mile_splits TO 'out.csv'", "ATTACH 'out.db'", 'INSTALL httpfs', 'LOAD httpfs', 'SET enable_external_access = true',
    'CREATE TABLE t AS SELECT 1', 'SELECT 1; SELECT 2', "SELECT 1; COPY mile_splits TO 'out.csv'",
    "SELECT * FROM read_csv_auto('runs/r1/secret.csv')", "SELECT * FROM 'runs/r2/data/other.csv'", "SELECT * FROM read_text('tools/csv_sql.py')",
    "SELECT * FROM glob('*')", "SELECT getenv('PATH')",
  ].map((query) => ['r1', query]).concat(['../r1', 'r2/../r1', '', '.'].map((run) => [run, 'SELECT 1']), [['r1']]); // the last has no SQL
  await Promise.all(calls.map(async (args) => {
    const ran = await later(...args);
    assert.deepEqual([ran.status, ran.stdout], [1, ''], args.join(' '));
  }));
  assert.deepEqual(fs.readdirSync(root, { recursive: true }).sort(), before);
});

const ALLOWED = /^The Critic can run only: python3 tools\/csv_sql\.py <run-id>/;

test('guard-critic-bash: the Critic\'s Bash runs csv_sql.py and nothing else, and refuses what it can\'t read', () => {
  const root = tmpDir('critic bash-');
  const ask = (command: unknown) => denial(runHook('guard-critic-bash', root, { tool_name: 'Bash', tool_input: { command } }));
  for (const command of [
    'python3 tools/csv_sql.py r1 "SELECT COUNT(DISTINCT runner) FROM mile_splits"',
    "python3 tools/csv_sql.py 2026-12-21-001-marathon-mile-splits 'SELECT runner FROM t WHERE gender = \"F\"' --limit 20",
    'python3 tools/csv_sql.py r1 "SELECT runner FROM t WHERE gender = \'F\'"',
    '  python3 tools/csv_sql.py r1 "SELECT 1"  ',
    'npx tsx tools/use-app.ts r1 02 a \'[{"beat":"late"},{"hover":"Age 41, 1971"}]\' --phone', 'npx tsx tools/use-app.ts r1 02 verify',
  ]) assert.equal(ask(command), null, command);
  for (const command of [
    'python3 tools/csv_sql.py r1 "SELECT 1" > out.txt', 'python3 tools/csv_sql.py r1 "SELECT 1"; rm -rf app',
    'python3 tools/csv_sql.py r1 "SELECT 1" && touch x', 'python3 tools/csv_sql.py r1 "SELECT 1" | tee x',
    'python3 tools/csv_sql.py r1 "SELECT $(touch x)"', 'python3 tools/csv_sql.py r1 "SELECT `touch x`"', 'python3 tools/csv_sql.py r1 "SELECT $HOME"',
    'python3 tools/csv_sql.py r1 "SELECT 1"\ntouch x', 'python3 tools/csv_sql.py r1 \'SELECT 1\'\'x\'', 'python3 tools/csv_sql.py r1 "a"&touch x',
    'python3 tools/csv_sql.py r1', 'python3 tools/csv_sql.py', 'python3 tools/csv_sql.pyx r1 "SELECT 1"', 'python3 tools/clean_csv.py a b',
    'python3 -c "open(\'x\',\'w\')"', 'cat runs/r1/data/a.csv', 'npx tsx tools/run.ts', 'npx tsx tools/use-app.tsx r1 02 a', 'npx tsx tools/use-app.ts r1 02 a \'[]\' > x', 'npx tsx tools/use-app.ts r1 02 a "$(touch x)"', 'cd .. && python3 tools/csv_sql.py r1 "SELECT 1"',
    'python3 tools/csv_sql.py r1 "SELECT 1" 2>err', 'python3 tools/csv_sql.py r1 *', '', 42, undefined,
  ]) assert.match(ask(command) ?? '(let through)', ALLOWED, String(command));
  for (const input of ['not json', JSON.stringify({ tool_name: 'Bash' }), JSON.stringify({ tool_name: 'Read', tool_input: { command: 'python3 tools/csv_sql.py r1 "SELECT 1"' } })])
    assert.match(denial(runHook('guard-critic-bash', root, input)) ?? '(let through)', ALLOWED, input);
});

test('the Critic has Bash only behind guard-critic-bash', () => {
  const critic = parse(fs.readFileSync('.claude/agents/critic.md', 'utf8').split(/^---\r?$/m)[1]);
  assert.match(critic.tools, /\bBash\b/);
  const bash = critic.hooks.PreToolUse.filter((h: { matcher: string }) => h.matcher === 'Bash');
  assert.deepEqual(bash.flatMap((h: { hooks: { command: string }[] }) => h.hooks.map((x) => x.command)), ['node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-critic-bash.mjs"']);
});
