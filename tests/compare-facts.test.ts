import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main, queryKey, sameValue } from '../tools/compare-facts.ts';
import { writeFacts, type Fact } from '../tools/lib/facts.ts';
import { tmpDir } from './helpers.ts';

type Check = NonNullable<Fact['check']>;
const total = (fieldCaption: string, fn: string): Check => ({ fields: [{ fieldCaption, function: fn }] });
const only = (fieldCaption: string, ...values: unknown[]) => ({ field: { fieldCaption }, filterType: 'SET', values });
const fact = (id: string, claim: string, value: Fact['value'], unit: string | null = null, check: Fact['check'] = null): Fact =>
  ({ id, kind: id.startsWith('Q') ? 'quality' : 'insight', claim, value, unit, check, caveat: null, ...(!check && { script: 'story/analysis/a.py' }) });
const quality = (rows: number, ...fields: string[]) => [
  fact('Q1', `The data has ${rows} rows`, rows, 'rows', total(fields[0], 'COUNT')),
  ...fields.map((f, i) => fact(`Q${i + 2}`, `${f} is filled in on ${rows} rows, so never empty`, rows, 'rows', total(f, 'COUNT'))),
];

function compare(a: Fact[], b: Fact[]): string {
  const root = tmpDir('compare facts-');
  for (const [run, facts] of [['a', a], ['b', b]] as const) {
    fs.mkdirSync(path.join(root, 'runs', run), { recursive: true });
    writeFacts(path.join(root, 'runs', run), facts);
  }
  const said: string[] = [];
  main(['a', 'b'], { root, say: (m) => said.push(m) });
  return said.join('\n');
}

test('one query written two ways has one key; a query that asks something else has another', () => {
  const men = only('gender', 'Male');
  const key = (filters: Record<string, unknown>[], more: Partial<Check> = {}) => queryKey({ ...total('time', 'MIN'), filters, ...more });
  const finish = { field: { fieldCaption: 'mile' }, filterType: 'QUANTITATIVE_NUMERICAL', quantitativeFilterType: 'RANGE', min: 26.2, max: 26.2 };
  const base = key([men, finish]);
  assert.equal(key([{ ...only('mile', 26.2), exclude: false }, { values: ['Male'], filterType: 'SET', field: { fieldCaption: 'gender' } }]), base);
  assert.equal(key([men, finish], { options: {}, fields: [{ function: 'MIN', fieldCaption: 'time', fieldAlias: 'Best', sortPriority: 1 }] }), base);
  assert.equal(key([only('mile', 1, 2)]), key([only('mile', 2, 1)]));
  assert.equal(key([]), queryKey(total('time', 'MIN')));
  const others = [key([men]), key([{ ...men, exclude: true }, finish]), key([men, { ...finish, max: 27 }]), key([men, { ...finish, includeNulls: true }]), key([men, finish], { count: 'rows' }), queryKey({ ...total('time', 'MAX'), filters: [men, finish] })];
  assert.equal(new Set([base, ...others]).size, others.length + 1);
});

test('values agree at the places shown, in the same kind of unit', () => {
  const same = (a: [Fact['value'], (string | null)?], b: [Fact['value'], (string | null)?]) => {
    const [x, y] = [fact('F1', '', ...a), fact('F2', '', ...b)];
    assert.equal(sameValue(x, y), sameValue(y, x));
    return sameValue(x, y);
  };
  for (const [a, b] of [[[23.4, '%'], [23.42, '%']], [[0.234, '%'], [23.4, '%']], [[7748, 'seconds'], [129, 'minutes']], [[345.5, 'seconds'], [345.5, 'seconds per mile']], [[0.00000012], [0.00000012]], [['Meb'], ['Meb']], [[-5], [-5]]] as const) assert.ok(same([...a], [...b]), `${a} and ${b}`);
  for (const [a, b] of [[[23.4, '%'], [23.5, '%']], [[10, 'runners'], [11, 'runners']], [[20, '%'], [20, 'runners']], [[10, 'seconds'], [10, 'runners']], [['Meb'], ['Ryan']], [['5'], [5]], [[5], [-5]]] as const) assert.ok(!same([...a], [...b]), `${a} and ${b}`);
});

test('the same query matches whatever the ID and wording; other claims belong to one run', () => {
  const men = { ...total('name', 'COUNTD'), filters: [only('gender', 'Male')] };
  const said = compare(
    [...quality(100, 'name'), fact('F1', '111 men started', 111, 'runners', men), fact('F2', 'The lead changed 4 times', 4, 'times')],
    [...quality(100, 'name'), fact('F7', 'The field had 112 male runners', 112, 'runners', { ...men, filters: [{ ...men.filters[0], exclude: false }] }), fact('F8', 'Mile 25 was slowest, at 388.5 seconds', 388.5, 'seconds')],
  );
  assert.match(said, /^Data: looks the same \(100 rows, 1 fields/m);
  assert.match(said, /^Agree: 2 by the same query \(2 of them quality Facts\), and 0 possible/m);
  assert.match(said, /^Same query, different value: 1\n {2}A F1: 111 runners \| 111 men started\n {2}B F7: 112 runners \| The field had 112 male runners$/m);
  assert.match(said, /^Only in A: 1\n {2}F2: The lead changed 4 times$/m);
  assert.match(said, /^Only in B: 1\n {2}F8: Mile 25 was slowest/m);
});

test('without a shared query, value and wording give possible matches only', () => {
  const said = compare(
    [
      fact('F1', "The men's race was won in 2:09:08 (7,748 seconds)", 7748, 'seconds'),
      fact('F2', '23.4% of the 111 male starters did not finish', 23.4, '%'),
      fact('F3', '27 of the 60 who stopped did so between mile 16 and mile 20', 27, 'runners'),
      fact('F4', 'Finishers slowed by 21.7 seconds a mile in the second half', 21.7, 'seconds'),
    ],
    [
      fact('F1', '18.3% of the 186 female starters did not finish', 18.3, '%'),
      fact('F2', "The men's race was won in 7,748 seconds", 7748, 'seconds', total('time', 'MIN')),
      fact('F3', '23 of the 60 who stopped did so between mile 16 and mile 19', 23, 'runners'),
      fact('F4', 'In the second half finishers slowed by 25 seconds a mile', 25, 'seconds'),
    ],
  );
  assert.match(said, /^Agree: 0 by the same query \(0 of them quality Facts\), and 1 possible/m);
  assert.match(said, /^Same query, different value: 0$/m);
  assert.match(said, /^Possibly the same claim, different value[^\n]*: 1\n {2}A F4: 21\.7 seconds .*\n {2}B F4: 25 seconds /m);
  assert.match(said, /^Only in A: 2\n {2}F2: .*\n {2}F3: /m); // another group, another range of miles
  assert.match(said, /^Only in B: 2\n {2}F1: .*\n {2}F3: /m);
  assert.match(said, /^Possibly the same claim, same value[^\n]*: 1\n {2}A F1: .*\n {2}B F2: /m);
});

test('data that differs is said before any Fact', () => {
  const said = compare(quality(100, 'name', 'mile'), quality(90, 'name', 'pace'));
  assert.match(said.split('\n')[2], /^Data: DIFFERS\. A has 100 rows, B has 90\. Fields only in A: mile\. Fields only in B: pace\./);
  const sum = (n: number) => fact('Q9', `mile adds up to ${n}`, n, null, total('mile', 'SUM'));
  assert.match(compare([...quality(100, 'mile'), sum(5)], [...quality(100, 'mile'), sum(6)]), /^Data: DIFFERS\. 1 quality Facts? /m);
  assert.match(compare(quality(100, 'name'), [fact('F1', '3 won', 3)]), /^Data: can't tell if it is the same: B has no quality Facts/m);
});

test('bad input is one line and exit 1; differences are exit 0', () => {
  const root = tmpDir();
  for (const [run, text] of [['a', '{"facts": []}'], ['b', '{"facts": [\n{"id": "Q1", }\n]}'], ['c', '{"facts": [{"id": "F1"}]}'], ['d', '{"facts": []}']]) {
    fs.mkdirSync(path.join(root, 'runs', run), { recursive: true });
    fs.writeFileSync(path.join(root, 'runs', run, 'facts.json'), text);
  }
  const go = (...args: string[]) => spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), path.resolve('tools/compare-facts.ts'), ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(go('a', 'd').status, 0);
  for (const [args, message] of [[['a'], /usage/], [['a', '../b'], /usage/], [['a', 'a'], /same run/], [['a', 'none'], /none has no facts\.json/], [['a', 'b'], /b: .*JSON/], [['a', 'c'], /c: .*F1/], [['a', 'd', '--x'], /--x/]] as const) {
    const { status, stderr, stdout } = go(...args);
    assert.equal(status, 1, stderr);
    assert.match(stderr, message);
    assert.equal(stderr.trim().split('\n').length, 1, stderr);
    assert.equal(stdout, '');
  }
});
