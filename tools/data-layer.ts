// Put the harness's own files into the app: dataLayer.js, and queries.json as a script (a packaged app can't fetch its own files).
//   npx tsx tools/data-layer.ts install --run <run-id>
// Contract: harness/contracts.md "queries.json".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { contentDir } from './lib/content-dir.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

const SOURCE = fileURLToPath(new URL('app/dataLayer.js', import.meta.url));
const lf = (s: string) => s.replace(/\r\n/g, '\n'); // git may check files out with CRLF on Windows

/** Write src/queries.js from queries.json, only if it would change. Throws if queries.json is missing or not JSON. */
export function syncQueries(content: string): void {
  const queries = JSON.parse(fs.readFileSync(path.join(content, 'queries.json'), 'utf8'));
  const script = `// Written from queries.json by the harness. Edit that file, not this one.\nwindow.DATA_APP_QUERIES = ${JSON.stringify(queries, null, 1).replaceAll('<', '\\u003c')};\n`;
  const file = path.join(content, 'src', 'queries.js');
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === script) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, script);
}

/** Is the app's dataLayer.js the harness's own? */
export function dataLayerState(content: string): 'ok' | 'missing' | 'changed' {
  const file = path.join(content, 'src', 'dataLayer.js');
  if (!fs.existsSync(file)) return 'missing';
  return lf(fs.readFileSync(file, 'utf8')) === lf(fs.readFileSync(SOURCE, 'utf8')) ? 'ok' : 'changed';
}

export function install(content: string): string {
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'src', 'dataLayer.js'), lf(fs.readFileSync(SOURCE, 'utf8')));
  if (!fs.existsSync(path.join(content, 'queries.json'))) return 'installed src/dataLayer.js; write queries.json next, and run this again';
  syncQueries(content);
  return 'installed src/dataLayer.js and src/queries.js';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values: a, positionals } = parseArgs({ allowPositionals: true, options: { run: { type: 'string' } } });
    if (positionals.join() !== 'install' || !a.run || !RUN_ID_RE.test(a.run)) throw new Error('usage: data-layer.ts install --run <run-id>');
    console.log(install(contentDir(path.join('runs', a.run))));
  } catch (err) {
    console.error(`[data-layer] ${(err as Error).message}`);
    process.exitCode = 1;
  }
}
