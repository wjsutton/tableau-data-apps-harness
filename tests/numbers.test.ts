import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closest, matchesShown, matchesValue, numbersIn } from '../tools/lib/numbers.ts';

const texts = (s: string) => numbersIn(s).map((n) => n.text);
const values = (s: string) => numbersIn(s).map((n) => n.value);
const states = (shown: string, value: number, unit?: string | null) => {
  const all = numbersIn(shown);
  assert.equal(all.length, 1, `"${shown}" is one number`);
  return matchesValue(all[0], value, unit);
};

test('finds the numbers in a text', () => {
  assert.deepEqual(values('(2708 men and 4,607 women started; 413 men did not finish.)'), [2708, 4607, 413]);
  assert.deepEqual(values('1,234,567 rows, 26.2 miles, .5 and 7\u202f748'), [1234567, 26.2, 0.5, 7748]);
  assert.deepEqual(values('£1.2k, $3.4m, US$5bn, 3.4 million, 12 thousand, 2 trillion'), [1200, 3.4e6, 5e9, 3.4e6, 12000, 2e12]);
  assert.deepEqual(values('2:09:08 at 4:56/mile, then 1:43.5'), [7748, 296, 103.5]);
  assert.deepEqual(values('1st of 111, 22nd, 3rd, 152nd.'), [1, 111, 22, 3, 152]);
  assert.deepEqual(values('January 14, 2012 and 2012-01-14'), [14, 2012, 2012, 1, 14]);
  assert.deepEqual(values('Miles 1,2,3 and 16:9'), [1, 2, 3, 16, 9]);
  assert.deepEqual(values('42.2 km, 6.8 mph, 17°C, 日本2012年'), [42.2, 6.8, 17, 2012]);
});

test('a dash is a minus only where a minus would be', () => {
  assert.deepEqual(values('-5, −12%, (–3) and +14 s'), [-5, -12, -3, 14]);
  assert.deepEqual(values('miles 14–26, 15-17°C, miles 1–13 — 227 slowed'), [14, 26, 15, 17, 1, 13, 227]);
});

test('one unit covers both ends of a range', () => {
  assert.deepEqual(numbersIn('10–12%').map((n) => n.measure), ['percent', 'percent']);
  assert.deepEqual(numbersIn('$3–5m').map((n) => [n.value, n.measure]), [[3e6, '$'], [5e6, '$']]);
  assert.deepEqual(values('900–1.2k'), [900, 1200]);
  assert.deepEqual(numbersIn('5 to 10 minutes').map((n) => n.factor), [60, 60]);
  assert.deepEqual(numbersIn('of 13 – 12% slower').map((n) => n.measure), [null, 'percent']);
});

test('numbers inside names, codes and addresses are left alone', () => {
  for (const s of ['COVID-19', 'Covid-19', 'H2O', 'Q3', 'v1.1.0', 'F-16', '3D', '5G', 'Book6_519', 'https://x.test/a/12?b=3', 'f0010f3b-d39f-4ede-8763-50133087587d', '2026-12-15-001-marathon-mile-splits'])
    assert.deepEqual(texts(`the ${s} one`), [], s);
  assert.deepEqual(values('Q3 2012, sub-3 runners, top-10'), [2012, 3, 10]);
});

test('every usual form of a time matches', () => {
  for (const s of ['7748', '7,748', '2:09:08', '129 min', '2.2 h', '2.15 hours', '7,748 seconds', '7.7k']) assert.ok(states(s, 7748, 'seconds'), s);
  for (const s of ['7749', '2:09:09', '130 min', '128 min', '2.1 h', '2 h', '2.2', '129', '7,748 min', '7748%', '£7,748', '7,700', '2:09']) assert.ok(!states(s, 7748, 'seconds'), s);
  assert.ok(states('4:56', 295.7, 'seconds per mile'));
  assert.ok(states('2:09:08', 7748 / 60, 'minutes'));
  assert.ok(states('9 min', 540, 'seconds'));
  assert.ok(!states('2:09:08', 7748), 'without a unit, a clock time means nothing');
  assert.ok(!states('2:09:08', 7748, 'runners'));
});

test('percentages need a percent sign on one side and the unit on the other', () => {
  for (const v of [0.12, 12, 0.1234, 11.6]) assert.ok(states('12%', v, '%'), String(v));
  for (const s of ['12 %', '12 per cent', '12 percent', '12.0%', '−12%']) assert.ok(states(s, s[0] === '−' ? -0.12 : 0.12, '%'), s);
  for (const [s, v] of [['12', 12], ['12', 0.12], ['0%', 0.12], ['0.1%', 0.12], ['13%', 0.12], ['120%', 0.12]] as const) assert.ok(!states(s, v, '%'), s);
  assert.ok(!states('111%', 111, 'runners'));
  assert.ok(!states('12%', 0.12), 'no unit');
  assert.ok(states('100%', 1, '%'));
});

test('money matches its own currency, or a value with no unit', () => {
  assert.ok(states('$1.2m', 1_234_567, 'USD'));
  assert.ok(states('£12,345', 12345.4));
  assert.ok(states('100 €', 100, 'euros'));
  assert.ok(!states('£12,345', 12345, 'USD'));
  assert.ok(!states('$111', 111, 'runners'));
});

test('rounding is to the places shown, and a small whole number must be exact', () => {
  assert.ok(states('26.2', 26.1875, 'miles'));
  assert.ok(states('1.2k', 1234));
  assert.ok(!states('1.2k', 1251));
  assert.ok(states('335', 334.71));
  for (const [s, v] of [['10', 9.6], ['3', 2.7], ['99', 99.2], ['26', 26.2], ['0', 0.2], ['0.0', 0.04], ['111', 112]] as const) assert.ok(!states(s, v), `${s} is not ${v}`);
  assert.ok(states('0', 0));
});

test('a sign that is shown has to be right', () => {
  assert.ok(states('5', -5));
  assert.ok(states('−5', -5));
  assert.ok(!states('−5', 5));
  assert.ok(!states('+5', -5));
});

test('two texts state the same number', () => {
  const same = (a: string, b: string) => matchesShown(numbersIn(a)[0], numbersIn(b)[0]);
  assert.ok(same('129 min', '2:09:08'));
  assert.ok(same('42.2', '42.195'));
  assert.ok(same('23%', '23.4 per cent'));
  assert.ok(!same('42.195', '42.2'), 'more exact than what is known');
  assert.ok(!same('23 runners', '23%'));
  assert.ok(!same('40%', '0.4%'));
  assert.ok(!same('413', '26'));
});

test('the closest number, in the unit asked for', () => {
  assert.equal(closest(numbersIn('7,000 runners took 2:09:18 on 14 January'), 7748, 'seconds')?.text, '2:09:18');
  assert.equal(closest([], 1), undefined);
});
