import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as path from 'node:path';
import { dryRun, formatIssues } from '../tools/lib/dry-run.ts';
import { CannotTranslate, HyperEngine } from '../tools/lib/hyper-query.ts';
import type { AppQuery, Expect, Options } from '../tools/lib/queries.ts';
import { tmpDir } from './helpers.ts';

type Row = Record<string, unknown>;
const RUNNERS = { name: 'runners', fields: ['name', 'gender', 'place'].map((fieldCaption) => ({ fieldCaption })) };

/** n rows over `names` different names. */
const rows = (n: number, names = n): Row[] => Array.from({ length: n }, (_, i) => ({ name: `runner ${i % names}`, gender: 'Male', place: i }));

const check = (data: Row[], expect?: Expect, options?: Options) => dryRun([{ ...RUNNERS, expect, options }], async () => ({ data }));
const lines = async (...args: Parameters<typeof check>) => (await check(...args)).map((i) => `${i.query}: ${i.problem}. ${i.fix}.`);

/** Checks there is one issue and that it matches. */
async function one(pattern: RegExp, ...args: Parameters<typeof check>) {
  const found = await lines(...args);
  assert.equal(found.length, 1, found.join('\n'));
  assert.match(found[0], pattern);
}

test('the marathon case is one issue, in the format the builder reads', async () => {
  const issues = await check(rows(7315, 297), { uniqueKey: ['name'], maxRows: 400, rowsEqualDistinct: 'name' }, { disaggregate: true });
  assert.equal(formatIssues(issues, 3), `FAIL tier=3 (dry run): 1 issue
- runners: 7315 rows, expected at most 400; 297 distinct "name" values, so each name repeats about 24.6x. disaggregate:true returns one row per record. Remove it, or aggregate.
Fix queries.json and save. Chart work waits until this passes.`);
});

test('each query is asked with its own fields, filters and options, and nothing else', async () => {
  const asked: unknown[][] = [];
  const filters = [{ field: { fieldCaption: 'gender' }, filterType: 'SET', values: ['Male'] }];
  const issues = await dryRun([
    { ...RUNNERS, filters, options: { disaggregate: true, rowLimit: 9 }, expect: { maxRows: 400 } },
    { ...RUNNERS, name: 'plain' },
  ], async (...args) => { asked.push(args); return { data: rows(3) }; });
  assert.deepEqual(issues, []);
  assert.deepEqual(asked, [[{ fields: RUNNERS.fields, filters }, { disaggregate: true, rowLimit: 9 }], [{ fields: RUNNERS.fields }, undefined]]);
});

test('a refused query gives the first line of the reason, and the other queries still run', async () => {
  let asked = 0;
  const issues = await dryRun([RUNNERS, { ...RUNNERS, name: 'empty' }], async () => {
    if (!asked++) throw new Error('unknown field "nmae".\n    at toSql (hyper-query.ts:90)');
    return { data: [] };
  });
  assert.deepEqual(issues.map((i) => [i.query, i.problem]), [['runners', 'the query is refused: unknown field "nmae"'], ['empty', 'no rows came back']]);
});

test("a query that can't be checked locally is not called a bad query", async () => {
  const [issue] = await dryRun([RUNNERS], async () => { throw new CannotTranslate('"pace" is a calculation'); });
  assert.equal(issue.problem, 'can\'t check locally: "pace" is a calculation');
  assert.match(issue.fix, /--datasource <LUID>/);
});

test('row counts: none, too few, too many', async () => {
  await one(/no rows came back/, []);
  await one(/no rows came back/, [], { minRows: 5, uniqueKey: ['name'] });
  assert.deepEqual(await lines([], { minRows: 0, uniqueKey: ['name'], maxNullRate: 0 }), []);
  await one(/: 3 rows, expected at least 5\./, rows(3), { minRows: 5 });
  await one(/: 5 rows, expected at most 4\. Aggregate/, rows(5), { maxRows: 4 });
  await one(/: 5 rows, expected at most 4\. disaggregate:true/, rows(5), { maxRows: 4 }, { disaggregate: true });
  assert.deepEqual(await lines(rows(5), { minRows: 5, maxRows: 5 }), []);
});

test('repeated keys', async () => {
  assert.deepEqual(await lines(rows(5), { uniqueKey: ['name'], rowsEqualDistinct: 'name' }), []);
  assert.deepEqual(await lines(rows(6, 3), { uniqueKey: ['name', 'place'] }), []);
  await one(/: 6 rows; 3 distinct "name" values, so each name repeats about 2\.0x\./, rows(6, 3), { uniqueKey: ['name'] });
  await one(/: 6 rows; 3 distinct "name" values/, rows(6, 3), { uniqueKey: ['name', 'place'], rowsEqualDistinct: 'name' });
  await one(/3 distinct "name" \+ "gender" combinations, so each combination repeats about 2\.0x/, rows(6, 3), { uniqueKey: ['name', 'gender'] });
  // "repeats about 1.0x" would read as if nothing were wrong.
  await one(/: 100 rows; 99 distinct "name" values, so 1 of the rows repeats an earlier name\./, rows(100, 99), { uniqueKey: ['name'] });
});

test('a column the result lacks is reported once, with the ones it has', async () => {
  await one(/: the result lacks "nme", which expect names; it has name, gender, place\./, rows(3), { uniqueKey: ['nme'], rowsEqualDistinct: 'nme' });
});

test('nulls are counted in every column', async () => {
  const data = [{ name: 'a', place: null, age: 1 }, { name: 'b', place: null, age: null }, { name: 'c', place: 1, age: 2 }, { name: 'd', place: 2, age: 3 }];
  await one(/: nulls in "place" \(2 of 4 rows\), expected at most 25%\./, data, { maxNullRate: 0.25 });
  await one(/: nulls in "place" \(2 of 4 rows\), "age" \(1 of 4 rows\), expected at most 0%\./, data, { maxNullRate: 0 });
  assert.deepEqual(await lines(data, { maxNullRate: 0.5 }), []);
  assert.deepEqual(await lines(data), []);
});

test('a result that fills its rowLimit may be cut short', async () => {
  await one(/: 5 rows; that is the rowLimit, so rows may be missing\. Raise rowLimit/, rows(5), undefined, { rowLimit: 5 });
  await one(/: 5 rows, expected at least 9; that is the rowLimit/, rows(5), { minRows: 9 }, { rowLimit: 5 });
  await one(/: 5 rows, expected at most 4; that is the rowLimit.*\. Aggregate/, rows(5), { maxRows: 4 }, { rowLimit: 5 });
  assert.deepEqual(await lines(rows(5), undefined, { rowLimit: 6 }), []);
});

test('a sorted query that expects exactly rowLimit rows is a top N', async () => {
  const top = async (expect: Expect, sorted = true) => (await dryRun([{ ...RUNNERS, fields: [{ fieldCaption: 'name', ...(sorted && { sortPriority: 1 }) }], options: { rowLimit: 5 }, expect }], async () => ({ data: rows(5) }))).length;
  assert.deepEqual([await top({ maxRows: 5 }), await top({ maxRows: 5 }, false), await top({ maxRows: 9 }), await top({})], [0, 1, 1, 1]);
});

test('separate causes are separate issues', async () => {
  const found = await lines(rows(4, 2).map((r) => ({ ...r, place: null })), { uniqueKey: ['name'], minRows: 10, maxNullRate: 0 });
  assert.equal(found.length, 3, found.join('\n'));
});

test('formatIssues prints 10 issues and counts the rest', () => {
  const issue = { query: 'q', problem: 'p', fix: 'f' };
  const text = (n: number) => formatIssues(Array(n).fill(issue), 3).split('\n');
  assert.equal(text(10).length, 12);
  assert.equal(text(12).length, 13);
  assert.equal(text(12)[0], 'FAIL tier=3 (dry run): 12 issues');
  assert.equal(text(12)[1], '- q: p. f.');
  assert.equal(text(12)[11], '...and 2 more');
});

test('formatIssues names the tier, and tier 1 can be about any file', () => {
  const text = (tier: 1 | 2 | 4) => formatIssues([{ query: 'src/app.js', problem: 'p', fix: 'f' }], tier).split('\n');
  assert.deepEqual([text(1)[0], text(2)[0], text(4)[0]], ['FAIL tier=1 (static): 1 issue', 'FAIL tier=2 (schema): 1 issue', 'FAIL tier=4 (reconcile): 1 issue']);
  assert.match(text(1)[2], /^Fix the files named and save\./);
  assert.match(text(4)[2], /^Fix queries\.json and save\./);
});

const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status !== 0 && 'python3 cannot import tableauhyperapi';

test('on real data in Hyper, disaggregate:true fails and removing it passes', { skip: noHyper }, async () => {
  const tdsx = path.join(tmpDir('dry-run-'), 'splits.tdsx');
  const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', 'tests/fixtures/hyper-parity/splits.csv', tdsx], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  const engine = await HyperEngine.open(tdsx);
  try {
    const query: AppQuery = { ...RUNNERS, options: { disaggregate: true }, expect: { uniqueKey: ['name'], maxRows: 10, rowsEqualDistinct: 'name' } };
    const ask = engine.query.bind(engine);
    const issues = await dryRun([query], ask);
    assert.equal(issues.length, 1);
    assert.equal(issues[0].problem, '130 rows, expected at most 10; 6 distinct "name" values, so each name repeats about 21.7x');
    assert.deepEqual(await dryRun([{ ...query, options: {} }], ask), []);
  } finally {
    await engine.close();
  }
});
