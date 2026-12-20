import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CannotTranslate, findExtract, HyperEngine, toSql } from '../tools/lib/hyper-query.ts';
import { tmpDir } from './helpers.ts';

const TABLE = { table: '"Extract"."Extract"', columns: [{ name: 'runner', type: 'TEXT' }, { name: 'secs', type: 'BIG_INT' }, { name: 'ran_on', type: 'DATE' }, { name: 'started', type: 'TIMESTAMP' }] };
const sql = (query: object, options?: object) => toSql(query, options, TABLE);
const f = (fieldCaption: string, fn?: string) => ({ fieldCaption, ...(fn && { function: fn }) });

test('a query becomes one grouped SELECT, or a plain one with disaggregate', () => {
  const fields = [f('runner'), { ...f('secs', 'SUM'), fieldAlias: 'total' }];
  assert.equal(sql({ fields }), 'SELECT "runner" AS "runner", SUM("secs") AS "total" FROM "Extract"."Extract" GROUP BY "runner"');
  assert.equal(sql({ fields }, { disaggregate: true }), 'SELECT "runner" AS "runner", "secs" AS "total" FROM "Extract"."Extract"');
});

test('what it cannot translate is reported, never dropped', () => {
  const runner = [f('runner')];
  const filter = (o: object) => ({ fields: runner, filters: [{ field: f('runner'), ...o }] });
  for (const [why, query, options] of [
    ['calculation', { fields: [{ fieldCaption: 'pace', calculation: 'SUM([secs])/26.2' }] }],
    ['function YEAR', { fields: [f('ran_on', 'YEAR')] }],
    ['TIMESTAMP', { fields: [f('started')] }],
    ['"maxDecimalPlaces"', { fields: [{ ...f('secs', 'AVG'), maxDecimalPlaces: 1 }] }],
    ['"parameters"', { fields: runner, parameters: [] }],
    ['more than one TOP filter', { fields: runner, filters: [1, 2].map(() => ({ field: f('runner'), filterType: 'TOP', howMany: 3, fieldToMeasure: f('secs', 'SUM') })) }],
    ['MATCH filter', filter({ filterType: 'MATCH', contains: 'a' })],
    ['DATE filter', { fields: runner, filters: [{ field: f('ran_on'), filterType: 'DATE', periodType: 'YEARS' }] }],
    ['COUNT of "secs" with disaggregate', { fields: [f('secs', 'COUNT')] }, { disaggregate: true }],
  ] as [string, object, object?][])
    assert.throws(() => sql(query, options), (e: Error) => e instanceof CannotTranslate && e.message.startsWith("can't check locally: ") && e.message.includes(why), why);
});

test('what Tableau refuses is an error here too, not "can\'t check locally"', () => {
  const refused = (query: object, why: RegExp, options?: object) =>
    assert.throws(() => sql(query, options), (e: Error) => !(e instanceof CannotTranslate) && why.test(e.message), String(why));
  refused({ fields: [f('runer')] }, /unknown field "runer"; the extract has runner, secs/);
  refused({ fields: [f('runner')] }, /unknown option "maxRows": queryAsync takes only disaggregate and rowLimit/, { maxRows: 10 });
  refused({ fields: [] }, /no fields/);
});

// Everything below needs the Hyper API (pip install tableauhyperapi).
const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;
const opened: HyperEngine[] = [];
async function engineOn(csv: string): Promise<HyperEngine> {
  const tdsx = path.join(tmpDir('hyper-'), 'data.tdsx');
  const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', csv, tdsx], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  opened.push(await HyperEngine.open(tdsx));
  return opened.at(-1)!;
}
after(() => Promise.all(opened.map((e) => e.close())));

/** Rows as text with the columns in one order. Floats are compared to 12 digits: the two engines add up in different orders. */
const lines = (data: object[]) => data.map((r) => JSON.stringify(Object.entries(r).sort().map(([k, v]) => [k, typeof v === 'number' ? Number(v.toPrecision(12)) : v])));

const { cases } = JSON.parse(fs.readFileSync('tests/fixtures/hyper-parity/answers.json', 'utf8'));
let marathon: HyperEngine;
before(async () => { if (!noHyper) marathon = await engineOn('tests/fixtures/hyper-parity/splits.csv'); });
for (const c of cases)
  test(`Hyper gives Tableau's recorded answer: ${c.name}`, { skip: noHyper }, async () => {
    const [ours, theirs] = [lines((await marathon.query(c.query, c.options)).data), lines(c.data)];
    const sorted = c.query.fields.some((x: any) => x.sortPriority !== undefined);
    assert.deepEqual(sorted ? ours : ours.sort(), sorted ? theirs : theirs.sort()); // Tableau's order means nothing without a sort
  });

test('dates, nulls, quotes and other alphabets', { skip: noHyper }, async () => {
  const csv = path.join(tmpDir('hyper-'), 'in.csv');
  fs.writeFileSync(csv, 'runner,secs,ran_on\nO\'Brien,10,2012-01-14\n"日本 ""J""",20,2012-02-01\n,30,\n');
  const engine = await engineOn(csv);
  const runners = async (filter: object) => (await engine.query({ fields: [{ ...f('runner'), sortPriority: 1 }], filters: [filter] })).data.map((r) => r.runner);
  const set = (values: unknown[], exclude = false) => ({ field: f('runner'), filterType: 'SET', values, exclude });
  const dates = (o: object) => ({ field: f('ran_on'), filterType: 'QUANTITATIVE_DATE', ...o });
  assert.deepEqual(await runners(set(["O'Brien"])), ["O'Brien"]);
  assert.deepEqual(await runners(set(['日本 "J"'])), ['日本 "J"']);
  assert.deepEqual((await runners(set(["O'Brien"], true))).length, 2, 'excluding a value keeps the empty ones');
  assert.deepEqual(await runners(set([null])), [null]);
  assert.deepEqual(await runners(dates({ quantitativeFilterType: 'RANGE', minDate: '2012-01-01', maxDate: '2012-01-31' })), ["O'Brien"]);
  assert.deepEqual((await runners(dates({ quantitativeFilterType: 'MAX', maxDate: '2012-01-31', includeNulls: true }))).length, 2);
  assert.deepEqual((await engine.query({ fields: [f('ran_on', 'MIN')] })).data, [{ 'MIN(ran_on)': '2012-01-14' }]);
});

test('a query Hyper refuses is one line, and the engine carries on', { skip: noHyper }, async () => {
  await assert.rejects(marathon.query({ fields: [f('name', 'SUM')] }), (e: Error) => !e.message.includes('\n') && !!e.message);
  assert.equal((await marathon.query({ fields: [f('name', 'COUNTD')] })).data[0]['COUNTD(name)'], 6);
});

test('if Hyper dies part-way, a later query says why and close() returns', { skip: noHyper, timeout: 30_000 }, async () => {
  const engine = await engineOn('tests/fixtures/hyper-parity/splits.csv');
  const { child } = engine as unknown as { child: ChildProcess };
  child.kill('SIGKILL');
  await once(child, 'close');
  await assert.rejects(engine.query({ fields: [f('name', 'COUNTD')] }), /Hyper stopped: /);
  await engine.close();
});

test('a missing or wrong extract says so', { skip: noHyper }, async () => {
  const runDir = tmpDir();
  assert.throws(() => findExtract(runDir), /expected one \.tdsx .*found 0.*--engine vds/);
  fs.mkdirSync(path.join(runDir, 'data'));
  fs.writeFileSync(path.join(runDir, 'data', 'x.tdsx'), 'not a zip');
  await assert.rejects(HyperEngine.open(findExtract(runDir)), /Hyper stopped: .*not a zip/);
});
