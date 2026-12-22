import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closest, matchesShown, matchesValue, numbersIn } from '../tools/lib/numbers.ts';

const values = (s: string) => numbersIn(s).map((n) => n.value);

test('finds the numbers in a text', () => {
  for (const [text, found] of [
    ['(2708 men and 4,607 women started; 413 men did not finish.)', [2708, 4607, 413]],
    ['1,234,567 rows, 26.2 miles, .5 and 7\u202f748', [1234567, 26.2, 0.5, 7748]],
    ['£1.2k, $3.4m, US$5bn, 3.4 million, 12 thousand, 2 trillion', [1200, 3.4e6, 5e9, 3.4e6, 12000, 2e12]],
    ['2:09:08 at 4:56/mile, then 1:43.5', [7748, 296, 103.5]],
    ['1st of 111, 22nd, 3rd, 152nd.', [1, 111, 22, 3, 152]],
    ['January 14, 2012 and 2012-01-14', [14, 2012, 2012, 1, 14]],
    ['Miles 1,2,3 and 16:9', [1, 2, 3, 16, 9]],
    ['42.2 km, 6.8 mph, 17°C, 日本2012年', [42.2, 6.8, 17, 2012]],
    // A dash is a minus only where a minus would be.
    ['-5, −12%, (–3) and +14 s', [-5, -12, -3, 14]],
    ['miles 14–26, 15-17°C, miles 1–13 — 227 slowed', [14, 26, 15, 17, 1, 13, 227]],
    // Numbers inside names, codes and addresses are left alone.
    ['COVID-19, Covid-19, H2O, Q3, v1.1.0, F-16, 3D, 5G, Book6_519', []],
    ['https://x.test/a/12?b=3 f0010f3b-d39f-4ede-8763-50133087587d 2026-12-15-001-marathon-mile-splits', []],
    ['Q3 2012, sub-3 runners, top-10', [2012, 3, 10]],
  ] as [string, number[]][]) assert.deepEqual(values(text), found, text);
});

test('one unit covers both ends of a range', () => {
  for (const [text, found] of [
    ['10–12%', [[10, 'percent', 1], [12, 'percent', 1]]],
    ['$3–5m', [[3e6, '$', 1], [5e6, '$', 1]]],
    ['900–1.2k', [[900, null, 1], [1200, null, 1]]],
    ['5 to 10 minutes', [[5, 'time', 60], [10, 'time', 60]]],
    ['of 13 – 12% slower', [[13, null, 1], [12, 'percent', 1]]],
  ] as const) assert.deepEqual(numbersIn(text).map((n) => [n.value, n.measure, n.factor]), found, text);
});

/** Each row: a value, its unit, the ways to show it that state it, and the ways that don't. */
function check(...rows: [value: number, unit: string | null, right: string[], wrong: string[]][]) {
  for (const [value, unit, right, wrong] of rows)
    for (const shown of [...right, ...wrong]) {
      const [n, ...more] = numbersIn(shown);
      assert.equal(more.length, 0, `"${shown}" is one number`);
      assert.equal(matchesValue(n, value, unit), right.includes(shown), `"${shown}" for ${value} ${unit ?? 'with no unit'}`);
    }
}

test('a time matches in every usual form, and only with a unit of time', () => check(
  [7748, 'seconds',
    ['7748', '7,748', '2:09:08', '129 min', '2.2 h', '2.15 hours', '7,748 seconds', '7.7k'],
    ['7749', '2:09:09', '130 min', '128 min', '2.1 h', '2 h', '2.2', '129', '7,748 min', '7748%', '£7,748', '7,700', '2:09']],
  [295.7, 'seconds per mile', ['4:56'], []], [7748 / 60, 'minutes', ['2:09:08'], []], [540, 'seconds', ['9 min'], []],
  [7748, null, [], ['2:09:08']], [7748, 'runners', [], ['2:09:08']],
));

test('percentages need a percent sign on one side and the unit on the other', () => check(
  [0.12, '%', ['12%', '12 %', '12 per cent', '12 percent', '12.0%'], ['12', '0%', '0.1%', '13%', '120%']],
  [12, '%', ['12%'], ['12']], [0.1234, '%', ['12%'], []], [11.6, '%', ['12%'], []], [-0.12, '%', ['−12%'], []], [1, '%', ['100%'], []],
  [111, 'runners', [], ['111%']], [0.12, null, [], ['12%']],
));

test('money matches its own currency, or a value with no unit', () => check(
  [1_234_567, 'USD', ['$1.2m'], []], [12345.4, null, ['£12,345'], []], [100, 'euros', ['100 €'], []],
  [12345, 'USD', [], ['£12,345']], [111, 'runners', [], ['$111']],
));

test('rounding is to the places shown, and a small whole number must be exact', () => check(
  [26.1875, 'miles', ['26.2'], []], [334.71, null, ['335'], []], [0, null, ['0'], []],
  [1234, null, ['1.2k'], []], [1251, null, [], ['1.2k']],
  [9.6, null, [], ['10']], [2.7, null, [], ['3']], [99.2, null, [], ['99']], [26.2, null, [], ['26']], [112, null, [], ['111']],
  [0.2, null, [], ['0']], [0.04, null, [], ['0.0']],
));

test('a sign that is shown has to be right', () => check(
  [-5, null, ['5', '−5'], ['+5']],
  [5, null, [], ['−5']],
));

test('two texts state the same number', () => {
  for (const [shown, known, same] of [
    ['129 min', '2:09:08', true],
    ['42.2', '42.195', true],
    ['42.195', '42.2', false], // more exact than what is known
    ['23%', '23.4 per cent', true],
    ['23 runners', '23%', false],
    ['40%', '0.4%', false],
    ['413', '26', false],
  ] as const) assert.equal(matchesShown(numbersIn(shown)[0], numbersIn(known)[0]), same, `${shown} for ${known}`);
});

test('the closest number, in the unit asked for', () => {
  assert.equal(closest(numbersIn('7,000 runners took 2:09:18 on 14 January'), 7748, 'seconds')?.text, '2:09:18');
  assert.equal(closest([], 1), undefined);
});
