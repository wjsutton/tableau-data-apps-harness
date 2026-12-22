import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { checkPng } from '../tools/lib/blank-check.ts';
import { loopDirName, slug } from '../tools/screenshot.ts';
import { parseViewUrl } from '../tools/lib/tableau-rest.ts';

type Px = (x: number, y: number) => [number, number, number];

function png(w: number, h: number, px: Px): Buffer {
  const p = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = px(x, y);
      const i = (y * w + x) * 4;
      p.data[i] = r; p.data[i + 1] = g; p.data[i + 2] = b; p.data[i + 3] = 255;
    }
  return PNG.sync.write(p);
}

const WHITE: [number, number, number] = [255, 255, 255];
const rand = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** A fake bar chart: white background, coloured bars across the full width, axis line, some text-ish noise. */
const chart: Px = (x, y) => {
  const W = 400, H = 300;
  if (y === H - 20) return [60, 60, 60];
  const bar = Math.floor(x / 25);
  const top = 40 + ((bar * 37) % 200);
  if (x % 25 > 4 && y > top && y < H - 20) return [(bar * 50) % 255, 120, 200 - ((bar * 30) % 150)];
  if (y < 20 && x < 200 && (x + y) % 3 === 0) return [30, 30, 30];
  return WHITE;
};

test('tells a blank or half-drawn image from a finished one', () => {
  const rnd = rand(42);
  const cases: [what: string, px: Px, want: { blank?: boolean; half_drawn?: boolean; ok: boolean }][] = [
    ['all white', () => WHITE, { blank: true, ok: false }],
    ["Tableau's grey placeholder", () => [240, 240, 240], { blank: true, ok: false }],
    ['only a tiny header on a white page', (x, y) => (y < 12 && x < 120 && (x + y) % 2 === 0 ? [20, 20, 20] : WHITE), { ok: false }],
    ['a finished chart', chart, { blank: false, half_drawn: false, ok: true }],
    ['a chart drawn only in the top half', (x, y) => (y < 120 ? chart(x, y * 2) : WHITE), { blank: false, half_drawn: true, ok: false }],
    ['noise, like a photo', () => [rnd() * 255, rnd() * 255, rnd() * 255], { ok: true }],
  ];
  for (const [what, px, want] of cases) {
    const got = checkPng(png(400, 300, px));
    assert.deepEqual({ ...got, ...want }, got, what);
  }
  assert.ok(checkPng(png(400, 300, cases[4][1])).largest_blank_band > 0.45);
});

test('screenshot CLI helpers', () => {
  assert.equal(loopDirName('1'), 'loop-01');
  assert.equal(loopDirName('02'), 'loop-02');
  assert.equal(loopDirName('final'), 'final');
  assert.throws(() => loopDirName('x'));
  assert.equal(slug('Region = East!'), 'region-east');
});

test('parseViewUrl handles Tableau Cloud URL forms', () => {
  const want = { site: 'tilpulsebeta', workbook: 'MarathonSplits', sheet: 'Dashboard1' };
  assert.deepEqual(parseViewUrl('https://prod-uk-a.online.tableau.com/#/site/tilpulsebeta/views/MarathonSplits/Dashboard1?:iid=1'), want);
  assert.deepEqual(parseViewUrl('https://prod-uk-a.online.tableau.com/t/tilpulsebeta/views/MarathonSplits/Dashboard1'), want);
  assert.deepEqual(parseViewUrl('https://x.example.com/views/WB/Sheet%201'), { site: null, workbook: 'WB', sheet: 'Sheet 1' });
  assert.throws(() => parseViewUrl('https://x.example.com/projects/1'));
});
