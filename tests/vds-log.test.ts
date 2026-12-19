// Counting VizQL Data Service queries. Every host here is fake and answered by page.route; nothing talks to Tableau.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { countVds, readVds, recordVds } from '../tools/lib/vds-log.ts';
import { tmpDir } from './helpers.ts';

let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

const VDS = '/api/v1/vizql-data-service';
const post = (...paths: string[]) => paths.map((p) => `await fetch('${p}', { method: 'POST', body: '{}' }).catch(() => {});`).join('');

test('counts each query-datasource POST, in frames too, and nothing else', async () => {
  for (const on of ['page', 'context'] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    let n = 0;
    countVds(on === 'page' ? page : context, () => n++);
    await context.route('**/*', (r) => {
      const { hostname, pathname } = new URL(r.request().url());
      if (pathname !== '/') return pathname.endsWith('/refused') ? r.abort() : r.fulfill({ json: { data: [] } });
      const script = hostname === 'app.test'
        ? `${post(`${VDS}/query-datasource`, `${VDS}/query-datasource?x=1`, `${VDS}/read-metadata`, '/vizql/sessions/1/api-get-data-schema-pres-model', `${VDS}/query-datasource/other`, '/log?for=/vizql-data-service/query-datasource')}
           await fetch('${VDS}/query-datasource'); parent.postMessage('done', '*');`
        : `addEventListener('message', async () => { ${post(`${VDS}/query-datasource`)} document.title = 'done'; });`;
      return r.fulfill({ contentType: 'text/html', body: `<script type="module">${script}</script>${hostname === 'app.test' ? '' : '<iframe src="http://app.test/"></iframe>'}` });
    });
    await page.goto('http://embed.test/');
    await page.waitForFunction(() => document.title === 'done');
    assert.equal(n, 3, `${on}: two from the app's frame, one from the page`);
    await context.close();
  }
});

test('a query Tableau refuses still counts', async () => {
  const page = await browser.newPage();
  let n = 0;
  countVds(page, () => n++);
  await page.route('**/*', (r) => r.request().method() === 'POST' ? r.abort() : r.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('http://app.test/');
  await page.evaluate((url) => fetch(url, { method: 'POST' }).catch(() => {}), `${VDS}/query-datasource`);
  assert.equal(n, 1);
  await page.close();
});

test('recordVds appends one line per run of a tool, and nothing for 0 queries', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'vds-queries.jsonl');
  recordVds(dir, { tool: 'screenshot', loop: '01', queries: 0 });
  assert.ok(!fs.existsSync(file));
  recordVds(dir, { tool: 'screenshot', loop: '01', queries: 14 });
  recordVds(dir, { tool: 'perf', loop: null, queries: 5 });
  const rows = fs.readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map(({ at, ...rest }) => rest), [{ tool: 'screenshot', loop: '01', queries: 14 }, { tool: 'perf', loop: null, queries: 5 }]);
  for (const { at } of rows) assert.equal(new Date(at).toISOString(), at);
});

test('readVds sums the same tool and loop, and skips broken lines', () => {
  const dir = tmpDir();
  recordVds(dir, { tool: 'screenshot', loop: '01', queries: 14 });
  recordVds(dir, { tool: 'perf', loop: '01', queries: 5 });
  fs.appendFileSync(path.join(dir, 'vds-queries.jsonl'), '{"tool": "perf", "lo\n\nnull\n{"tool": "perf", "loop": "01", "queries": "5"}\n');
  recordVds(dir, { tool: 'screenshot', loop: '01', queries: 6 });
  recordVds(dir, { tool: 'screenshot', loop: 'final', queries: 2 });
  recordVds(dir, { tool: 'perf', loop: null, queries: 1 });
  assert.deepEqual(readVds(dir), {
    total: 28,
    by_tool: [
      { tool: 'screenshot', loop: '01', queries: 20 },
      { tool: 'perf', loop: '01', queries: 5 },
      { tool: 'screenshot', loop: 'final', queries: 2 },
      { tool: 'perf', loop: null, queries: 1 },
    ],
  });
});

test('nothing measured is null, not 0', () => {
  const dir = tmpDir();
  assert.equal(readVds(dir), null);
  fs.writeFileSync(path.join(dir, 'vds-queries.jsonl'), 'broken\n');
  assert.equal(readVds(dir), null);
});
