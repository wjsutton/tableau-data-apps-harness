import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as path from 'node:path';
import { PNG } from 'pngjs';
import { parseStates, saveStates, viewUrl, type State } from '../tools/public-image.ts';
import { tmpDir } from './helpers.ts';

const parse = (v: unknown) => parseStates(JSON.stringify(v));

test('the view to open comes from the viz URL, not from its title', () => {
  assert.equal(viewUrl('https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits'), 'https://public.tableau.com/views/Book6_519/USA2012OlympicMarathon1MileSplits');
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

test('once the live view fails to load, the states after it are not tried', async () => {
  const out = tmpDir('public-image-');
  fs.writeFileSync(path.join(out, 'full.png'), PNG.sync.write(new PNG({ width: 100, height: 100 })));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify([{ file: 'tile-01.png', filters: null }]));
  let loads = 0;
  // The first load works, but not its step: no mouse goes there, which fails at once, where text that isn't there takes 15 s. The second load is cut off.
  const server = createServer((req, res) => {
    if (!req.url!.startsWith('/views/')) return void res.writeHead(404).end();
    if (++loads === 1) res.writeHead(200, { 'Content-Type': 'text/html' }).end('<div class="tab-zone">Men</div>');
    else req.socket.destroy();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  try {
    const state = (name: string): State => ({ name, steps: [{ hover: [Infinity, 0] }] });
    const failed = await saveStates(`http://127.0.0.1:${(server.address() as AddressInfo).port}/views/a/b`, out, ['a', 'b', 'c', 'd'].map(state));
    assert.equal(failed, 4, 'those not tried count as failed');
    assert.ok(loads === 2 || loads === 3, `a step that fails goes on to the next state, a load that fails stops: ${loads} loads`); // Chromium may retry a cut connection once
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).map((e: any) => e.file), ['tile-01.png']);
  } finally {
    server.close();
  }
});
