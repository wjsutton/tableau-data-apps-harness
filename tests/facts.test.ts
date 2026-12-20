import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Card } from '../tools/lib/card.ts';
import { readFacts, runFactCheck, writeFacts, type Fact } from '../tools/lib/facts.ts';
import { HyperEngine } from '../tools/lib/hyper-query.ts';
import { qualityFacts } from '../tools/quality-facts.ts';
import { readFiltersFile } from '../tools/screenshot.ts';
import { addTruthChecks } from '../tools/truth-checks.ts';
import { tmpDir } from './helpers.ts';

const WIN: Fact = { id: 'F1', kind: 'insight', claim: 'Won in 2:09:08', value: 7748, unit: 'seconds', check: null, caveat: null };
const FACTS: Fact[] = [WIN, { ...WIN, id: 'F2', claim: 'Meb won', value: 'Meb Keflezighi', unit: null }, { ...WIN, id: 'F3', value: 111, unit: null }];

test('facts.json: written and read back, missing or broken', () => {
  const dir = tmpDir();
  assert.equal(readFacts(dir), null);
  writeFacts(dir, FACTS);
  assert.deepEqual(readFacts(dir), FACTS);
  fs.writeFileSync(path.join(dir, 'facts.json'), '[]');
  assert.throws(() => readFacts(dir), /"facts" list/);
});

test('a check returns one cell, or how many rows', async () => {
  const ask = (data: Record<string, unknown>[]) => async () => ({ data });
  const fields = [{ fieldCaption: 'a' }];
  assert.equal(await runFactCheck(ask([{ a: 5 }]), { fields }), 5);
  assert.equal(await runFactCheck(ask([{ a: 5 }, { a: 6 }]), { fields, count: 'rows' }), 2);
  assert.equal(await runFactCheck(ask([]), { fields, count: 'rows' }), 0);
  assert.equal(await runFactCheck(ask([]), { fields }), null);
  await assert.rejects(runFactCheck(ask([{ a: 5 }, { a: 6 }]), { fields }), /one cell, not 2 rows/);
});

test('truth checks: one "facts" entry, replaced each time, the others kept', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'interactions.json');
  assert.throws(() => addTruthChecks(dir, ['F1']), /no facts\.json/);
  writeFacts(dir, FACTS);
  const men = { name: 'men', steps: [{ select: 'Gender', value: 'Men' }], expect: [{ text: '111 men' }] };
  fs.writeFileSync(file, JSON.stringify([{ name: 'facts', expect: [{ text: 'old' }] }, men]));
  addTruthChecks(dir, ['F1', 'F2', 'F3', 'F1']);
  const expected = [men, { name: 'facts', expect: [{ number: 7748, unit: 'seconds' }, { text: 'Meb Keflezighi' }, { number: 111 }] }];
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), expected);
  assert.equal(readFiltersFile(file).length, 2, 'the screenshot tool accepts it');
  assert.throws(() => addTruthChecks(dir, ['F1', 'F9']), /no Fact F9; facts\.json has F1, F2, F3/);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), expected);
  fs.writeFileSync(file, '{oops');
  assert.throws(() => addTruthChecks(dir, ['F1']));
  assert.equal(fs.readFileSync(file, 'utf8'), '{oops', 'a broken file is left for the Builder to fix');
  fs.rmSync(file);
  addTruthChecks(dir, ['F1']);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).length, 1);
});

// Everything below needs the Hyper API (pip install tableauhyperapi).
const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;
const opened: HyperEngine[] = [];
after(() => Promise.all(opened.map((e) => e.close())));
function tdsx(csv: string, out = path.join(tmpDir('facts-'), 'data.tdsx')): string {
  if (!fs.existsSync(csv)) {
    const file = path.join(path.dirname(out), 'in.csv');
    fs.writeFileSync(file, csv);
    csv = file;
  }
  const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', csv, out], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  return out;
}
async function factsOf(csv: string, grain: string[]) {
  const engine = await HyperEngine.open(tdsx(csv));
  opened.push(engine);
  const { facts, skipped } = await qualityFacts(engine, grain);
  assert.deepEqual(facts.map((f) => f.id), facts.map((_, i) => `Q${i + 1}`));
  for (const f of facts) if (f.check) assert.equal(await runFactCheck((q, o) => engine.query(q, o), f.check), f.value, f.claim);
  return { facts, skipped, value: (claim: RegExp) => facts.find((f) => claim.test(f.claim))?.value };
}

test('quality Facts of the marathon extract: every check returns its value', { skip: noHyper }, async () => {
  const { facts, value } = await factsOf('tests/fixtures/hyper-parity/splits.csv', ['name', 'mile_number']);
  assert.deepEqual([facts[0].value, facts[0].unit], [130, 'rows']);
  assert.ok(facts.every((f) => f.kind === 'quality' && f.check));
  assert.equal(value(/^name has/), 6);
  assert.equal(value(/on more than one row/), 0);
  assert.equal(value(/^elapsed_time_seconds is at least/), 291);
  assert.equal(facts.length, 1 + 2 + 1 + 10 + 4 * 3);
});

test('repeated rows, empty values and a column that can\'t be read', { skip: noHyper }, async () => {
  const { facts, value } = await factsOf('runner,mile,secs,note\nA,1,10,\nA,1,11,\nA,2,,\n,2,12.5,\n,2,13,\nB,1,14,\n', ['runner', 'mile']);
  assert.equal(value(/on more than one row/), 2, 'A at mile 1, and nobody at mile 2');
  assert.equal(value(/^The data has/), 6);
  assert.deepEqual(facts[0].check, { fields: [{ fieldCaption: 'mile', function: 'COUNT' }] }, 'runner has empty values, so it can\'t count the rows');
  assert.equal(value(/^secs is filled in on 5 rows and empty on 1$/), 5);
  assert.equal(value(/^secs adds up to 60.5$/), 60.5);
  assert.equal(value(/^note is filled/), 0);
});

test('with a Data card, only what adds up over the whole file gets a total', { skip: noHyper }, async () => {
  const engine = await HyperEngine.open(tdsx('place,year,births,people,rate\nA,2020,5,100,5\nA,2021,6,110,5.5\n'));
  opened.push(engine);
  const of = (kind: 'stock' | 'flow' | 'rate') => ({ kind, unit: 'x' });
  const card: Card = { source: { status: 'unknown' }, changes: [], grain: ['place', 'year'], time: { field: 'year' }, measures: { births: of('flow'), people: of('stock'), rate: of('rate') } };
  const totals = async (c: Card | null) => (await qualityFacts(engine, ['place', 'year'], c)).facts.filter((f) => /adds up to/.test(f.claim)).map((f) => f.claim);
  assert.deepEqual(await totals(card), ['births adds up to 11']);
  assert.deepEqual(await totals({ ...card, levels: { field: 'place', total: 'A', adds_up: 'rest' } }), []);
  assert.equal((await totals(null)).length, 4);
});

test('when every column has empty values, the script says how the rows were counted', { skip: noHyper }, async () => {
  const { facts } = await factsOf('a,b\nx,1\nx,1\n,2\ny,\n', ['a', 'b']);
  const byScript = facts.filter((f) => !f.check);
  assert.deepEqual(byScript.map((f) => f.value), [4, 1]);
  assert.match(byScript[0].script!, /quality-facts\.ts.*every column has empty values/);
});

test('a wrong grain is refused; the CLI keeps insight Facts and replaces quality ones', { skip: noHyper }, async () => {
  await assert.rejects(factsOf('a,b\nx,1\n', ['c']), /can't use c as the grain; the extract has a, b/);
  const root = tmpDir('facts-cli-');
  const run = path.join(root, 'runs', 'r1');
  fs.mkdirSync(path.join(run, 'data'), { recursive: true });
  tdsx('a,b\nx,1\ny,2\n', path.join(run, 'data', 'data.tdsx'));
  writeFacts(run, [{ ...WIN, id: 'Q9', kind: 'quality' }, WIN]);
  const { pathToFileURL } = await import('node:url');
  const tsx = pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href;
  const cli = spawnSync(process.execPath, ['--import', tsx, path.resolve('tools/quality-facts.ts'), '--run', 'r1', '--grain', 'a'], { cwd: root, encoding: 'utf8' });
  assert.deepEqual([cli.status, cli.stdout], [0, 'wrote 8 quality Facts to facts.json and kept 1 insight Facts\n'], cli.stderr);
  const facts = readFacts(run)!;
  assert.deepEqual([facts.length, facts.at(-1), facts.some((f) => f.id === 'Q9')], [9, WIN, false]);
});
