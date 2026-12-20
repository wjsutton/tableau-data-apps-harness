import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStates, viewUrl } from '../tools/public-image.ts';

const parse = (v: unknown) => parseStates(JSON.stringify(v));

test('the view to open comes from the viz URL, not from its title', () => {
  const want = 'https://public.tableau.com/views/Book6_519/USA2012OlympicMarathon1MileSplits';
  assert.equal(viewUrl('https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits'), want);
  assert.equal(viewUrl(`${want}?:embed=y`), want);
  assert.throws(() => viewUrl('USA 2012 Olympic Marathon 1 Mile Splits'), /Invalid URL/);
});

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
