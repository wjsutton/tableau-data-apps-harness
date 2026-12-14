import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStates } from '../tools/public-image.ts';

const parse = (v: unknown) => parseStates(JSON.stringify(v));

test('parseStates accepts pixel and text targets, and makes file-safe names', () => {
  const steps = [{ click: [790, 565] }, { click: 'Female' }];
  assert.deepEqual(parse([{ name: 'Women only', steps }]), [{ name: 'women-only', steps }]);
});

test('parseStates rejects entries that would do nothing or overwrite another image', () => {
  assert.throws(() => parse([]), /at least one/);
  assert.throws(() => parse([{ name: 'a', steps: [] }]), /needs a "name" and "steps"/);
  assert.throws(() => parse([{ name: 'a', steps: [{ hover: [1] }] }]), /needs a "name" and "steps"/);
  const hover = [{ hover: [1, 2] }];
  assert.throws(() => parse([{ name: 'a b', steps: hover }, { name: 'A-B', steps: hover }]), /already used/);
});
