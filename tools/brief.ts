// The Builder's first call in a loop: where things are and what to fix, so a new Builder starts work in one turn instead
// of ten (ls, Glob, refused cd, a Read per file). Each loop's Builder is a new agent; scratchpad/notes.md is its memory.
//   npx tsx tools/brief.ts --run <run-id> --loop <NN>
// Prints: the loop, the publish name, live tests left, the app's files with the line of each top-level function, the last
// critique's gaps by what each is worth, the Art Director's move, its fixes and regressions pointed at those lines (a fix open for a second loop is marked REPEAT), build-log.md's last line (the anchor to append with Edit), and
// what to read next (in loop 01, harness/first-build.md too). Writes nothing.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fail, runMain } from './lib/cli.ts';
import { isSmokeLoop, readConfig } from './lib/config.ts';
import { latestCritique } from './lib/critiques.ts';
import { contentDir } from './lib/content-dir.ts';
import { readJson, readText } from './lib/files.ts';
import { lastPublish, liveTests } from './lib/live-tests.ts';
import { runFolder } from './lib/run-folder.ts';
import { scriptsOf, storyDir, storyFiles } from './lib/story-source.ts';
import { WEIGHTS } from './merge-critiques.ts';

// Starter and generated files the Builder never edits.
const SKIP = /(^|\/)(queries\.js|dataLayer\.js|kit\.(?:js|css)|story\.(?:js|css)|fonts\.css|tableau\.extensions[^/]*\.js)$/;

/** Top-level functions in a script: `function name(`, `const name = (...) =>` or `= function`, at two spaces' indent or less. */
export function outline(src: string): { name: string; line: number }[] {
  const re = /^ {0,2}(?:export\s+)?(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>))/;
  return src.split(/\r?\n/).flatMap((l, i) => {
    const m = re.exec(l);
    return m ? [{ name: m[1] ?? m[2], line: i + 1 }] : [];
  });
}

/** One file for the Builder's list: its lines, and where each top-level function starts. */
function listed(dir: string, rel: string): string {
  const src = fs.readFileSync(path.join(dir, rel), 'utf8');
  const fns = /\.(svelte|m?js)$/.test(rel) ? outline(scriptsOf(rel, src)) : [];
  return `  ${rel}, ${src.split(/\r?\n/).length} lines${fns.length ? `: ${fns.map((x) => `${x.name} ${x.line}`).join(', ')}` : ''}`;
}

/** The app's files, relative to content/. */
function files(content: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      const rel = path.relative(content, full).split(path.sep).join('/');
      if (e.isDirectory()) walk(full);
      else if (/\.(html|js|css|json)$/.test(e.name) && !SKIP.test(rel)) out.push(rel);
    }
  };
  walk(content);
  return out.sort((a, b) => a.localeCompare(b));
}

/** A critique's `location` ("app/.../content/src/app.js:renderGrid", "index.html:120", "story/Chart.svelte:standsOut") as a file and line. */
export function pointAt(location: string, content: string | null): string {
  const slashed = location.replace(/\\/g, '/');
  const inStory = /(?:^|\/|\s)story\/(?=[\w.-])/.exec(slashed);
  const named = inStory ? slashed.slice(inStory.index + inStory[0].length) : slashed.replace(/^.*\/content\//, '');
  const m = /([\w.-]+(?:\/[\w.-]+)*\.(?:html|svelte|m?js|css|json))(?:(?::|\s+)([#.]?[\w$-]+(?:-\d+)?))?/.exec(named);
  if (!m || !content) return location;
  const [, rel, at] = m;
  const story = storyDir(content);
  // A name without its folder is looked for in the built app first, then among the story's own files.
  const inApp = inStory ? [] : [rel, path.posix.join('src', path.posix.basename(rel))].map((r) => ({ shown: r, file: path.join(content, r) }));
  const inSource = story ? [rel, ...storyFiles(story).filter((f) => path.posix.basename(f) === rel)].map((r) => ({ shown: `story/${r}`, file: path.join(story, r) })) : [];
  const hit = [...inApp, ...inSource].find((f) => fs.existsSync(f.file));
  if (!hit) return location;
  const { shown, file } = hit;
  if (!at || /^\d+(-\d+)?$/.test(at)) return at ? `${shown}:${at}` : shown;
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split(/\r?\n/);
  const first = (test: (l: string) => boolean) => lines.findIndex(test) + 1;
  const name = at.replace(/\(.*$/, '');
  const line = at.startsWith('#')
    ? first((l) => l.includes(`id="${at.slice(1)}"`) || l.includes(`id='${at.slice(1)}'`) || (shown.endsWith('.css') && l.trimStart().startsWith(at)))
    : at.startsWith('.')
      ? first((l) => new RegExp(`^\\s*${at.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s,{:]`).test(l))
      : outline(scriptsOf(shown, src)).find((f) => f.name === name)?.line ?? 0;
  return line ? `${shown}:${line} (${name})` : `${shown} (${name}: Grep for it)`;
}

interface Fix { id: string; severity: string; location?: string; issue?: string; seen_by?: number; also?: Fix[] }
interface Regression { description: string; severity: string }
interface Domain { domain_id: number; domain_name: string; score: number | string; ten_looks_like?: string }

/** Where the points are: each domain below 10, by what closing its gap is worth, with what a 10 looks like. */
export function gaps(domains: Domain[]): string[] {
  return domains.flatMap((d) => (typeof d.score === 'number' && d.score < 10 ? [{ d, worth: ((10 - d.score) * WEIGHTS[d.domain_id]) / 10 }] : []))
    .sort((a, b) => b.worth - a.worth)
    .map(({ d, worth }) => `  ${d.domain_name} ${d.score}, ${worth.toFixed(1)} points left. A 10: ${d.ten_looks_like ?? 'not said'}`);
}

export function brief(runDir: string, loop: string): string {
  const cfg = readConfig() as ReturnType<typeof readConfig> & { cloud_project?: string };
  const test = fs.existsSync(path.join(runDir, 'test-mode'));
  const out: string[] = [];
  const n = Number(loop);
  const smoke = isSmokeLoop(loop);
  if (n >= 1 && n <= cfg.local_loops) out.push(`Loop ${loop} of ${String(cfg.max_loops).padStart(2, '0')}, a local loop: publish nothing${smoke ? ' but the live smoke' : ''}. Both Gates, save-loop, package, then local-shots.ts.`);
  else out.push(`Loop ${loop} of ${String(cfg.max_loops).padStart(2, '0')}${n === cfg.max_loops ? ' (the last: screenshot.ts --all)' : ''}. Publish as \`${test ? 'Data App test' : 'Data App'}\` to project \`${cfg.cloud_project ?? '?'}\` (projectId: your prompt).`);
  if (smoke) out.push('Live smoke this loop: publish once as `Data App test`, screenshot.ts once, fix what only breaks in Tableau, then local-shots.ts (your instructions, "Live smoke").');
  const used = liveTests(runDir, loop).filter((t) => t.finished).length;
  const live = lastPublish(runDir);
  if (n > cfg.local_loops) out.push(`Live tests used this loop: ${used} of ${cfg.test_attempts}. Live app: ${live ? `loop ${live.loop}, published ${live.at}` : 'none yet'}.${cfg.test_attempts > 1 ? " Keep the last one for the readers' repairs." : ''}`);

  let content: string | null = null;
  try {
    content = contentDir(runDir);
  } catch {
    out.push('App: not built yet. Scaffold it (build-data-app step 1).');
  }
  if (content) {
    out.push(`App folder (quote it): "${path.relative(process.cwd(), content).split(path.sep).join('/')}"`);
    out.push(...files(content).map((f) => listed(content, f)));
  }

  if (n === 1) out.push('First build: read harness/first-build.md before any app code, and fill in its table in build-log.md.');

  const story = content && storyDir(content);
  if (story) out.push(`Built with Svelte: read .claude/skills/svelte-story/SKILL.md. Write the app here, never in src/story.js: "${path.relative(process.cwd(), story).split(path.sep).join('/')}"`, ...storyFiles(story).filter((f) => !f.startsWith('lib/')).map((f) => listed(story, f)));

  const before = String(n - 1).padStart(2, '0');
  const prev = latestCritique(runDir, loop) ?? before;
  if (prev !== before) out.push(`Loop ${before} ended without a critique, so what follows is loop ${prev}'s: its fixes are still open.`);
  const critique = path.join(runDir, `critique-${prev}.json`);
  const toRead = ['scratchpad/notes.md', 'style-guide.md'];
  if (fs.existsSync(path.join(runDir, 'direction.md'))) toRead.unshift('direction.md');
  if (fs.existsSync(path.join(runDir, 'user-asks.md'))) toRead.unshift('user-asks.md');
  const art = path.join(runDir, `art-${prev}.json`);
  if (fs.existsSync(art)) {
    const j = JSON.parse(fs.readFileSync(art, 'utf8')) as { verdict?: string; biggest_move?: { what?: string } | null; cut?: string[] };
    out.push(`Art Director: ${j.verdict ?? '?'}. ${j.biggest_move?.what ? `The one move: ${j.biggest_move.what}` : 'No move worth the risk.'}${j.cut?.length ? ` Cut: ${j.cut.join('; ')}` : ''}`);
    toRead.push(`art-${prev}.json`);
  }
  if (fs.existsSync(path.join(runDir, 'interactions.json'))) toRead.push('interactions.json');
  if (fs.existsSync(critique)) {
    const c = JSON.parse(fs.readFileSync(critique, 'utf8')) as { score?: number; fixes?: Fix[]; regressions?: Regression[]; domains?: Domain[]; panel?: number[] };
    // Still open after a Builder had it: a small fix has already failed.
    const older = readJson(path.join(runDir, `critique-${latestCritique(runDir, prev) ?? '00'}.json`)) as { fixes?: Fix[] } | null;
    const had = new Set((older?.fixes ?? []).map((f) => f.id));
    const place = (f: Fix) => (f.location ? pointAt(f.location, content) : 'no location');
    const line = (f: Fix) => `  ${f.id} ${f.severity}${(f.seen_by ?? 1) > 1 ? ` (${f.seen_by} Critics)` : ''}: ${place(f)}. ${(f.issue ?? '').split(/(?<=\.)\s/)[0].slice(0, 160)}${/\[\[(ANSWER[^]*?)\]\]/.exec(f.issue ?? '')?.[1].replace(/^/, ' ') ?? ''}${f.also?.length ? ` The same fault: ${f.also.map((o) => `${o.id} at ${place(o)}`).join(', ')}.` : ''}${[f, ...(f.also ?? [])].some((o) => had.has(o.id)) ? ' REPEAT: the last fix failed, change the approach.' : ''}`;
    if (c.domains?.length) out.push(`Where the points are (the score is their weighted sum; fixes alone rarely close a gap):`, ...gaps(c.domains));
    out.push(`critique-${prev}.json, score ${c.score ?? '?'}${c.panel ? ` (panel ${c.panel.join(', ')})` : ''}. Fixes (issue and suggested fix there):`, ...(c.fixes ?? []).map(line));
    out.push(c.regressions?.length ? 'Regressions:' : 'Regressions: none.', ...(c.regressions ?? []).map((r) => `  ${r.severity}: ${r.description}`));
    const plan = readText(path.join(runDir, `fix-plan-${prev}.md`));
    if (plan !== null) {
      out.push(`Work from fix-plan-${prev}.md${/^## whole piece/im.test(plan) ? ': `whole piece` first, then' : ','} beat by beat. Prove each fix in fixes-${loop}.md.`);
      toRead.push(`fix-plan-${prev}.md`);
    }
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
