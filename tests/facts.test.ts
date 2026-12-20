import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Card } from '../tools/lib/card.ts';
import { readFacts, runFactCheck, writeFacts, type Fact } from '../tools/lib/facts.ts';
import { HyperEngine } from '../tools/lib/hyper-query.ts';
import { qualityFacts } from '../tools/quality-facts.ts';
import { readFiltersFile } from '../tools/screenshot.ts';
import { addTruthChecks } from '../tools/truth-checks.ts';
import { makeTdsx, noHyper, tmpDir } from './helpers.ts';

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

// Everything below needs the Hyper API (pip install tableauhyperapi). check-facts.test.ts runs the tool itself on the marathon.
const skip = noHyper();

/** Works out the quality Facts of a CSV, and checks that each Fact's check returns its value. */
async function withFacts(csv: string, grain: string[], look: (facts: Fact[], engine: HyperEngine) => void | Promise<void>) {
  const file = path.join(tmpDir('facts-'), 'in.csv');
  fs.writeFileSync(file, csv);
  const engine = await HyperEngine.open(makeTdsx(undefined, file));
  try {
    const { facts } = await qualityFacts(engine, grain);
    assert.deepEqual(facts.map((f) => f.id), facts.map((_, i) => `Q${i + 1}`));
    for (const f of facts) if (f.check) assert.equal(await runFactCheck((q, o) => engine.query(q, o), f.check), f.value, f.claim);
    await look(facts, engine);
  } finally {
    await engine.close();
  }
}

test("quality Facts: repeated rows, empty values, a column that can't be read, and what a Data card lets add up", { skip }, () =>
  withFacts('place,year,births,people,rate,note\nA,1,10,100,5,\nA,1,11,110,5.5,\nA,2,,120,6,\n,2,12.5,130,6,\n,2,13,140,7,\nB,1,14,150,7,\n', ['place', 'year'], async (facts, engine) => {
    const value = (claim: RegExp) => facts.find((f) => claim.test(f.claim))?.value;
    assert.equal(value(/on more than one row/), 2, 'A in year 1, and nobody in year 2');
    assert.equal(value(/^The data has/), 6);
    assert.deepEqual(facts[0].check, { fields: [{ fieldCaption: 'year', function: 'COUNT' }] }, "place has empty values, so it can't count the rows");
    assert.equal(value(/^births is filled in on 5 rows and empty on 1$/), 5);
    assert.equal(value(/^births adds up to 60.5$/), 60.5);
    assert.equal(value(/^note is filled/), 0);

    const of = (kind: 'stock' | 'flow' | 'rate') => ({ kind, unit: 'x' });
    const card: Card = { source: { status: 'unknown' }, changes: [], grain: ['place', 'year'], time: { field: 'year' }, measures: { births: of('flow'), people: of('stock'), rate: of('rate') } };
    const totals = async (c: Card | null) => (await qualityFacts(engine, ['place', 'year'], c)).facts.flatMap((f) => /^(\w+) adds up to/.exec(f.claim)?.[1] ?? []);
    assert.deepEqual(await totals(null), ['year', 'births', 'people', 'rate']);
    assert.deepEqual(await totals(card), ['births']);
    assert.deepEqual(await totals({ ...card, levels: { field: 'place', total: 'A', adds_up: 'rest' } }), []);

    await assert.rejects(qualityFacts(engine, ['c']), /can't use c as the grain; the extract has place, year, births/);
  }));

test('when every column has empty values, the script says how the rows were counted', { skip }, () =>
  withFacts('a,b\nx,1\nx,1\n,2\ny,\n', ['a', 'b'], (facts) => {
    const byScript = facts.filter((f) => !f.check);
    assert.deepEqual(byScript.map((f) => f.value), [4, 1]);
    assert.match(byScript[0].script!, /quality-facts\.ts.*every column has empty values/);
  }));
