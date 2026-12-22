// The Builder's first call in a loop: where things are and what to fix, so a new Builder starts work in one turn instead
// of ten (ls, Glob, refused cd, a Read per file). Each loop's Builder is a new agent; scratchpad/notes.md is its memory.
//   npx tsx tools/brief.ts --run <run-id> --loop <NN>
// Prints: the loop, the publish name, live tests left, the app's files with the line of each top-level function, the last
// critique's fixes and regressions pointed at those lines, build-log.md's last line (the anchor to append with Edit), and
// what to read next. Writes nothing.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fail, runMain } from './lib/cli.ts';
import { readConfig } from './lib/config.ts';
import { contentDir } from './lib/content-dir.ts';
import { readText } from './lib/files.ts';
import { lastPublish, liveTests } from './lib/live-tests.ts';
import { runFolder } from './lib/run-folder.ts';

// Starter and generated files the Builder never edits.
const SKIP = /(^|\/)(queries\.js|dataLayer\.js|tableau\.extensions[^/]*\.js)$/;

/** Top-level functions in a script: `function name(`, `const name = (...) =>` or `= function`, at two spaces' indent or less. */
export function outline(src: string): { name: string; line: number }[] {
  const re = /^ {0,2}(?:export\s+)?(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>))/;
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = re.exec(l);
    return m ? [{ name: m[1] ?? m[2], line: i + 1 }] : [];
  });
}

/** The app's files, relative to content/, each with its line count. */
function files(content: string): { rel: string; lines: number }[] {
  const out: { rel: string; lines: number }[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(content, full).split(path.sep).join('/');
      if (e.isDirectory()) walk(full);
      else if (/\.(html|js|css|json)$/.test(e.name) && !SKIP.test(rel)) out.push({ rel, lines: fs.readFileSync(full, 'utf8').split(/\r?\n/).length });
    }
  };
  walk(content);
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

/** A critique's `location` ("app/.../content/src/app.js:renderGrid", "index.html:120", "src/app.js") as a file and line. */
export function pointAt(location: string, content: string | null): string {
  const m = /([\w.-]+(?:\/[\w.-]+)*\.(?:html|js|css|json))(?:(?::|\s+)([#.]?[\w$-]+(?:-\d+)?))?/.exec(location.replace(/\\/g, '/').replace(/^.*\/content\//, ''));
  if (!m || !content) return location;
  const [, rel, at] = m;
  const file = [rel, path.posix.join('src', path.posix.basename(rel))].map((r) => path.join(content, r)).find((f) => fs.existsSync(f));
  if (!file) return location;
  const shown = path.relative(content, file).split(path.sep).join('/');
  if (!at || /^\d+(-\d+)?$/.test(at)) return at ? `${shown}:${at}` : shown;
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split(/\r?\n/);
  const first = (test: (l: string) => boolean) => lines.findIndex(test) + 1;
  const name = at.replace(/\(.*$/, '');
  const line = at.startsWith('#')
    ? first((l) => l.includes(`id="${at.slice(1)}"`) || l.includes(`id='${at.slice(1)}'`) || (shown.endsWith('.css') && l.trimStart().startsWith(at)))
    : at.startsWith('.')
      ? first((l) => new RegExp(`^\\s*${at.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s,{:]`).test(l))
      : outline(src).find((f) => f.name === name)?.line ?? 0;
  return line ? `${shown}:${line} (${name})` : `${shown} (${name}: Grep for it)`;
}

interface Fix { id: string; severity: string; location?: string; issue?: string }

export function brief(runDir: string, loop: string): string {
  const cfg = readConfig() as ReturnType<typeof readConfig> & { cloud_project?: string };
  const test = fs.existsSync(path.join(runDir, 'test-mode'));
  const out: string[] = [];
  const n = Number(loop);
  out.push(`Loop ${loop} of ${String(cfg.max_loops).padStart(2, '0')}${n === cfg.max_loops ? ' (the last: screenshot.ts --all)' : ''}. Publish as \`${test ? 'Data App test' : 'Data App'}\` to project \`${cfg.cloud_project ?? '?'}\` (projectId: your prompt).`);
  const used = liveTests(runDir, loop).filter((t) => t.finished).length;
  const live = lastPublish(runDir);
  out.push(`Live tests used this loop: ${used} of ${cfg.test_attempts}. Live app: ${live ? `loop ${live.loop}, published ${live.at}` : 'none yet'}.`);

  let content: string | null = null;
  try {
    content = contentDir(runDir);
  } catch {
    out.push('App: not built yet. Scaffold it (build-data-app step 1).');
  }
  if (content) {
    out.push(`App folder (quote it): "${path.relative(process.cwd(), content).split(path.sep).join('/')}"`);
    for (const f of files(content)) {
      const fns = f.rel.endsWith('.js') ? outline(fs.readFileSync(path.join(content, f.rel), 'utf8')) : [];
      out.push(`  ${f.rel}, ${f.lines} lines${fns.length ? `: ${fns.map((x) => `${x.name} ${x.line}`).join(', ')}` : ''}`);
    }
  }

  const prev = String(n - 1).padStart(2, '0');
  const critique = path.join(runDir, `critique-${prev}.json`);
  const toRead = ['scratchpad/notes.md', 'style-guide.md'];
  if (fs.existsSync(path.join(runDir, 'interactions.json'))) toRead.push('interactions.json');
  if (fs.existsSync(critique)) {
    const c = JSON.parse(fs.readFileSync(critique, 'utf8')) as { score?: number; fixes?: Fix[]; regressions?: Fix[] };
    const line = (f: Fix) => `  ${f.id} ${f.severity}: ${f.location ? pointAt(f.location, content) : 'no location'}. ${(f.issue ?? '').split(/(?<=\.)\s/)[0].slice(0, 160)}`;
    out.push(`critique-${prev}.json, score ${c.score ?? '?'}. Fixes (issue and suggested fix there):`, ...(c.fixes ?? []).map(line));
    out.push(c.regressions?.length ? 'Regressions:' : 'Regressions: none.', ...(c.regressions ?? []).map(line));
    toRead.push(`critique-${prev}.json`, 'loop-log.md');
  }
  const log = (readText(path.join(runDir, 'build-log.md')) ?? '').split(/\r?\n/).filter((l) => l.trim()).at(-1);
  out.push(log ? `build-log.md ends: ${JSON.stringify(log)}. Append with Edit: that line as old_string, it plus your section as new_string.` : 'build-log.md: empty or missing. Write it.');
  out.push(`Read next, all in one message: ${toRead.join(', ')}${content ? ', and the code the fixes point at' : ''}. Older loops' logs only if notes.md doesn't answer.`);
  return out.join('\n');
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' } } });
  if (!/^\d\d$/.test(a.loop ?? '')) fail('usage: brief.ts --run <run-id> --loop <NN>');
  return brief(runFolder(a.run), a.loop!);
});
