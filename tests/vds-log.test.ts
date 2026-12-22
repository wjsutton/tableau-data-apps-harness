// Counting VizQL Data Service queries. Every host here is fake and answered by page.route; nothing talks to Tableau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { countVds, readVds, recordVds } from '../tools/lib/vds-log.ts';
import { tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

const VDS = '/api/v1/vizql-data-service';
const post = (...paths: string[]) => paths.map((p) => `await fetch('${p}', { method: 'POST', body: '{}' }).catch(() => {});`).join('');

test('counts each query-datasource POST, in frames too and if Tableau refuses it, and nothing else', async () => {
  await Promise.all((['page', 'context'] as const).map(async (on) => {
    const context = await browser().newContext();
    const page = await context.newPage();
    let n = 0;
    countVds(on === 'page' ? page : context, () => n++);
    await context.route('**/*', (r) => {
      const { hostname, pathname, search } = new URL(r.request().url());
      if (pathname !== '/') return search === '?refused' ? r.abort() : r.fulfill({ json: { data: [] } });
      const script = hostname === 'app.test'
        ? `${post(`${VDS}/query-datasource`, `${VDS}/query-datasource?refused`, `${VDS}/read-metadata`, '/vizql/sessions/1/api-get-data-schema-pres-model', `${VDS}/query-datasource/other`, '/log?for=/vizql-data-service/query-datasource')}
           await fetch('${VDS}/query-datasource'); parent.postMessage('done', '*');`
        : `addEventListener('message', async () => { ${post(`${VDS}/query-datasource`)} document.title = 'done'; });`;
      return r.fulfill({ contentType: 'text/html', body: `<script type="module">${script}</script>${hostname === 'app.test' ? '' : '<iframe src="http://app.test/"></iframe>'}` });
    });
    await page.goto('http://embed.test/');
    await page.waitForFunction(() => document.title === 'done');
    assert.equal(n, 3, `${on}: two from the app's frame, one from the page`);
    await context.close();
  }));
});

test('the log has a line per run of a tool; readVds sums the same tool and loop, and skips broken lines', () => {
  const dir = tmpDir();
  const file = path.join(dir, 'vds-queries.jsonl');
  recordVds(dir, { tool: 'screenshot', loop: '01', queries: 0 });
  assert.ok(!fs.existsSync(file), '0 queries leave no line');
  assert.equal(readVds(dir), null, 'nothing measured is null, not 0');
  fs.writeFileSync(file, '{"tool": "perf", "lo\n\nnull\n{"tool": "perf", "loop": "01", "queries": "5"}\n');
  assert.equal(readVds(dir), null, 'nor is a log with no good line');

  const runs = [['screenshot', '01', 14], ['perf', '01', 5], ['screenshot', '01', 6], ['screenshot', 'final', 2], ['perf', null, 1]] as const;
  for (const [tool, loop, queries] of runs) recordVds(dir, { tool, loop, queries });
  const { at, ...first } = JSON.parse(fs.readFileSync(file, 'utf8').split('\n')[4]);
  assert.deepEqual(first, { tool: 'screenshot', loop: '01', queries: 14 });
  assert.equal(new Date(at).toISOString(), at);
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
