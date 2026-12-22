import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dryRun, formatIssues } from '../tools/lib/dry-run.ts';
import { CannotTranslate } from '../tools/lib/hyper-query.ts';
import type { Expect, Options } from '../tools/lib/queries.ts';

type Row = Record<string, unknown>;
const RUNNERS = { name: 'runners', fields: ['name', 'gender', 'place'].map((fieldCaption) => ({ fieldCaption })) };

/** n rows over `names` different names. */
const rows = (n: number, names = n): Row[] => Array.from({ length: n }, (_, i) => ({ name: `runner ${i % names}`, gender: 'Male', place: i }));

const check = (data: Row[], expect?: Expect, options?: Options) => dryRun([{ ...RUNNERS, expect, options }], async () => ({ data }));
const lines = async (...args: Parameters<typeof check>) => (await check(...args)).map((i) => `${i.query}: ${i.problem}. ${i.fix}.`);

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

/** Each row: the data, what the query expects, its options, and the one issue it gives, or null for none. */
const cases = (name: string, ...table: [data: Row[], expect: Expect | undefined, options: Options | undefined, issue: RegExp | null][]) => test(name, async () => {
  for (const [data, expect, options, issue] of table) {
    const found = await lines(data, expect, options);
    const row = `${data.length} rows, ${JSON.stringify({ expect, options })}: ${found.join(' | ') || 'no issue'}`;
    assert.equal(found.length, issue ? 1 : 0, row);
    if (issue) assert.match(found[0], issue, row);
  }
});

cases('row counts: none, too few, too many',
  [[], undefined, undefined, /no rows came back/],
  [[], { minRows: 5, uniqueKey: ['name'] }, undefined, /no rows came back/],
  [[], { minRows: 0, uniqueKey: ['name'], maxNullRate: 0 }, undefined, null],
  [rows(3), { minRows: 5 }, undefined, /: 3 rows, expected at least 5\./],
  [rows(5), { maxRows: 4 }, undefined, /: 5 rows, expected at most 4\. Aggregate/],
  [rows(5), { maxRows: 4 }, { disaggregate: true }, /: 5 rows, expected at most 4\. disaggregate:true/],
  [rows(5), { minRows: 5, maxRows: 5 }, undefined, null],
);

cases('repeated keys',
  [rows(5), { uniqueKey: ['name'], rowsEqualDistinct: 'name' }, undefined, null],
  [rows(6, 3), { uniqueKey: ['name', 'place'] }, undefined, null],
  [rows(6, 3), { uniqueKey: ['name'] }, undefined, /: 6 rows; 3 distinct "name" values, so each name repeats about 2\.0x\./],
  [rows(6, 3), { uniqueKey: ['name', 'place'], rowsEqualDistinct: 'name' }, undefined, /: 6 rows; 3 distinct "name" values/],
  [rows(6, 3), { uniqueKey: ['name', 'gender'] }, undefined, /3 distinct "name" \+ "gender" combinations, so each combination repeats about 2\.0x/],
  // "repeats about 1.0x" would read as if nothing were wrong.
  [rows(100, 99), { uniqueKey: ['name'] }, undefined, /: 100 rows; 99 distinct "name" values, so 1 of the rows repeats an earlier name\./],
  [rows(3), { uniqueKey: ['nme'], rowsEqualDistinct: 'nme' }, undefined, /: the result lacks "nme", which expect names; it has name, gender, place\./],
);

const GAPS = [{ name: 'a', place: null, age: 1 }, { name: 'b', place: null, age: null }, { name: 'c', place: 1, age: 2 }, { name: 'd', place: 2, age: 3 }];
cases('nulls are counted in every column',
  [GAPS, { maxNullRate: 0.25 }, undefined, /: nulls in "place" \(2 of 4 rows\), expected at most 25%\./],
  [GAPS, { maxNullRate: 0 }, undefined, /: nulls in "place" \(2 of 4 rows\), "age" \(1 of 4 rows\), expected at most 0%\./],
  [GAPS, { maxNullRate: 0.5 }, undefined, null],
  [GAPS, undefined, undefined, null],
);

cases('a result that fills its rowLimit may be cut short',
  [rows(5), undefined, { rowLimit: 5 }, /: 5 rows; that is the rowLimit, so rows may be missing\. Raise rowLimit/],
  [rows(5), { minRows: 9 }, { rowLimit: 5 }, /: 5 rows, expected at least 9; that is the rowLimit/],
  [rows(5), { maxRows: 4 }, { rowLimit: 5 }, /: 5 rows, expected at most 4; that is the rowLimit.*\. Aggregate/],
  [rows(5), undefined, { rowLimit: 6 }, null],
);

test('a sorted query that expects exactly rowLimit rows is a top N', async () => {
  for (const [expect, sorted, issues] of [[{ maxRows: 5 }, true, 0], [{ maxRows: 5 }, false, 1], [{ maxRows: 9 }, true, 1], [{}, true, 1]] as const) {
    const query = { name: 'top', fields: [{ fieldCaption: 'name', ...(sorted && { sortPriority: 1 }) }], options: { rowLimit: 5 }, expect };
    assert.equal((await dryRun([query], async () => ({ data: rows(5) }))).length, issues, JSON.stringify(query));
  }
});

test('separate causes are separate issues', async () => {
  const found = await lines(rows(4, 2).map((r) => ({ ...r, place: null })), { uniqueKey: ['name'], minRows: 10, maxNullRate: 0 });
  assert.equal(found.length, 3, found.join('\n'));
});

test('formatIssues prints 10 issues and counts the rest', () => {
  const text = (n: number) => formatIssues(Array(n).fill({ query: 'q', problem: 'p', fix: 'f' }), 3).split('\n');
  assert.equal(text(10).length, 12);
  const [head, ...rest] = text(12);
  assert.deepEqual([head, rest.slice(0, 10), rest[10], rest.length], ['FAIL tier=3 (dry run): 12 issues', Array(10).fill('- q: p. f.'), '...and 2 more', 12]);
});

test('formatIssues names the tier, and tier 1 can be about any file', () => {
  for (const [tier, name, fix] of [[1, 'static', 'the files named'], [2, 'schema', 'queries.json'], [4, 'reconcile', 'queries.json']] as const)
    assert.equal(formatIssues([{ query: 'src/app.js', problem: 'p', fix: 'f' }], tier), `FAIL tier=${tier} (${name}): 1 issue\n- src/app.js: p. f.\nFix ${fix} and save. Chart work waits until this passes.`);
});
