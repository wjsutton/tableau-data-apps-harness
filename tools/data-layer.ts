// Put the harness's own files into the app: dataLayer.js, and queries.json as a script (a packaged app can't fetch its own files).
//   npx tsx tools/data-layer.ts install --run <run-id>
// Run it straight after the scaffold, before queries.json: it also makes index.html load Tableau's library, src/queries.js and
// src/dataLayer.js in that order, and moves the scaffold's starter script (which queries Tableau itself) to runs/<id>/tmp/starter/,
// leaving a stub, so the Data Gate's save hook never stops on code the Builder didn't write. Running it again is harmless.
// Contract: harness/contracts.md "queries.json".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';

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

const LIBRARY = /(^|\/)tableau\.extensions[^/]*\.js$/; // Tableau's own, from the scaffold
const OURS = ['src/queries.js', 'src/dataLayer.js'];
const SCRIPT_TAG = /<script\b([^>]*)>[\s\S]*?<\/script>/gi;
const srcOf = (attributes: string) => attributes.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)?.[1].replace(/^\.\//, '');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Does this script ask Tableau for data itself, as the scaffold's starter does? Comments don't count. */
export const queriesTableau = (code: string) => /\b(queryAsync|readMetadataAsync)\b/.test(code.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/[^\n]*/g, '$1'));
export const STUB = "// The scaffold's starter queried Tableau itself, which only src/dataLayer.js may. tools/data-layer.ts moved it out of the app.\n// Write the app here, and get its data with: const rows = await getData(\"<query name>\");\n";

/**
 * With `stash`, move each script index.html loads that queries Tableau itself (the scaffold's starter) to that folder, and leave a
 * stub. Then make index.html load Tableau's library, src/queries.js and src/dataLayer.js, in that order. What it did, a line each.
 */
function prepareApp(content: string, stash?: string): string[] {
  const file = path.join(content, 'index.html');
  if (!fs.existsSync(file)) return [];
  const done: string[] = [];
  let html = fs.readFileSync(file, 'utf8');
  const tags = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(SCRIPT_TAG)].map((m) => ({ tag: m[0], src: srcOf(m[1]) }));
  for (const { src } of tags) {
    if (!stash || !src || LIBRARY.test(src) || OURS.includes(src)) continue;
    const script = path.resolve(content, src);
    if (!script.startsWith(path.resolve(content) + path.sep) || !fs.existsSync(script)) continue;
    const code = fs.readFileSync(script, 'utf8');
    if (!queriesTableau(code)) continue;
    let to = path.join(stash, src);
    for (let n = 2; fs.existsSync(to); n++) to = path.join(stash, `${src}.${n}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, code);
    fs.writeFileSync(script, STUB);
    done.push(`moved ${src} out of the app, because it queried Tableau itself, and left a stub (the old one: ${to.replaceAll('\\', '/')})`);
  }
  const loaded = tags.flatMap((t) => t.src ?? []);
  const library = tags.find((t) => t.src && LIBRARY.test(t.src));
  if (!library || loaded[0] !== library.src) return [...done, "index.html doesn't load Tableau's library before its other scripts: load it, then src/queries.js and src/dataLayer.js, then the app's own"];
  if (loaded.slice(0, 3).join() === [library.src, ...OURS].join()) return done;
  for (const { tag, src } of tags) if (src && OURS.includes(src)) html = html.replace(new RegExp(`[^\\S\\n]*${escape(tag)}[^\\S\\n]*\\r?\\n?`), '');
  const start = html.indexOf(library.tag), end = start + library.tag.length;
  const indent = html.slice(html.lastIndexOf('\n', start) + 1, start).match(/^\s*/)![0];
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(file, html.slice(0, end) + OURS.map((s) => `${eol}${indent}<script src="${s}"></script>`).join('') + html.slice(end));
  return [...done, "index.html now loads src/queries.js and src/dataLayer.js straight after Tableau's library"];
}

/** `stash`: where the scaffold's starter script goes (runs/<id>/tmp/starter/ from the command). Without it, scripts are left alone. */
export function install(content: string, stash?: string): string {
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'src', 'dataLayer.js'), lf(fs.readFileSync(SOURCE, 'utf8')));
  const done = prepareApp(content, stash);
  const json = fs.existsSync(path.join(content, 'queries.json'));
  if (json) syncQueries(content);
  return [
    json ? 'installed src/dataLayer.js and src/queries.js' : 'installed src/dataLayer.js; write queries.json next (the Data Gate writes src/queries.js from it)',
    ...done,
  ].join('\n');
}

runMain(import.meta.url, () => {
  const { values: a, positionals } = parseArgs({ allowPositionals: true, options: { run: { type: 'string' } } });
  if (positionals.join() !== 'install' || !a.run || !RUN_ID_RE.test(a.run)) throw new Error('usage: data-layer.ts install --run <run-id>');
  const runDir = path.join('runs', a.run);
  return install(contentDir(runDir), path.join(runDir, 'tmp', 'starter'));
});
