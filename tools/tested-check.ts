// Is a loop's work the app that was tested, and did the Builder finish the loop? The coordinator runs this before it
// believes READY FOR CRITIC.
//   npx tsx tools/tested-check.ts --run <run-id> --loop <NN>
// Contract: harness/contracts/publishing.md "Live tests". Exit codes: 0 yes; 1 not the tested app, with the reason;
// 2 tested, but the Builder left the loop unfinished: notes.md not updated, words changed after the humanizer pass, a style rule broken, loop history in style-guide.md, or a fix with no proof in fixes-NN.md.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { buildStart, unhumanized } from './humanized.ts';
import { runMain } from './lib/cli.ts';
import { isSmokeLoop, readConfig } from './lib/config.ts';
import { latestCritique } from './lib/critiques.ts';
import { contentDir } from './lib/content-dir.ts';
import { readJson, readText } from './lib/files.ts';
import { lastPublish, liveTests } from './lib/live-tests.ts';
import { appHash } from './lib/queries.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';
import { beatsNotShown } from './lib/story-shots.ts';
import { twbxHash } from './lib/twbx-hash.ts';
import { refusal } from './publish-check.ts';
import { untidy } from './style-check.ts';

/** Written beside a local loop's pictures by local-shots.ts. */
export const LOCAL = 'local.json';

/** A Critic can't score a beat it can't see: on 27 Dec 2026 a last loop had pictures of 1 desktop beat in 8, and the rest was judged from code. */
function noPictures(runDir: string, loop: string, tool = 'screenshot.ts'): string | null {
  const manifest = readJson(path.join(runDir, 'screenshots', `loop-${loop}`, 'manifest.json'));
  if (!Array.isArray(manifest)) return null;
  const missing = [...beatsNotShown(manifest), ...manifest.flatMap((m) => (m.checks ?? []).filter((c: any) => !c.ok && c.check?.every_beat_has_a_picture).map((c: any) => c.found))];
  return missing.length ? `the Critics would have no picture of part of the story (${missing.join(', ')}): run ${tool} again` : null;
}

/** Why not, or null if it is. */
export function untestedWork(runDir: string, loop: string): string | null {
  const live = lastPublish(runDir);
  // A local loop is never published: local-shots.ts says which app its pictures show.
  const local = readJson(path.join(runDir, 'screenshots', `loop-${loop}`, LOCAL));
  if (local?.app_hash && (live?.loop !== loop || Number(loop) <= (readConfig().local_loops ?? 0))) { // loop 01's live smoke is no loop's work
    const saved = path.join(runDir, 'tmp', `loop-${loop}`);
    if (appHash(contentDir(saved)) !== local.app_hash) return `app/ in tmp/loop-${loop}/ isn't the app in its pictures: run "tools/run.ts save-loop ${loop}", package it, then local-shots.ts`;
    const twbx = fs.readdirSync(saved).filter((f) => f.endsWith('.twbx'));
    if (twbx.length !== 1 || twbxHash(fs.readFileSync(path.join(saved, twbx[0]))) !== local.app_hash) return `the .twbx in tmp/loop-${loop}/ isn't the app in its pictures: package it again`;
    return noPictures(runDir, loop, 'local-shots.ts') ?? refusal(runDir, path.join(saved, twbx[0])); // no publish hook runs the Gate check in a local loop, and this app may be the one published at the end
  }
  const smoke = isSmokeLoop(loop); // its publish is a try inside Tableau, never the loop's work
  const isLocal = Number(loop) <= (readConfig().local_loops ?? 0);
  if (isLocal && live?.loop !== loop) return `loop ${loop} is a local loop with no pictures of a working app: run local-shots.ts, and publish nothing`;
  if (live?.loop !== loop) return live ? `the last publish was loop ${live.loop ?? '(none)'}, at ${live.at}` : 'publishes.jsonl has no publish';
  if (!live.app_hash) return `the publish at ${live.at} has no app_hash, so nothing says which app was published`;
  if (isLocal && smoke) return `loop ${loop} is a local loop with no pictures of a working app: run local-shots.ts, and publish nothing`;
  const test = liveTests(runDir, loop).at(-1);
  if (!test) return `it was published at ${live.at} and never tested`;
  if (!test.finished) return `the last test, at ${test.at}, didn't finish`;
  if (test.app_hash !== live.app_hash) return `it was published at ${live.at}, and the last test (${test.at}) looked at another app`;
  const unseen = noPictures(runDir, loop);
  if (unseen) return unseen;

  const saved = path.join(runDir, 'tmp', `loop-${loop}`);
  const changed = (what: string) => `${what} in tmp/loop-${loop}/ isn't the app that was published and tested`;
  if (appHash(contentDir(saved)) !== live.app_hash) return changed('app/'); // what the Critic reads
  const twbx = fs.readdirSync(saved).filter((f) => f.endsWith('.twbx'));
  if (twbx.length !== 1 || twbxHash(fs.readFileSync(path.join(saved, twbx[0]))) !== live.app_hash) return changed('the .twbx');
  return null;
}

const iso = (d: Date) => d.toISOString().replace(/\.\d+Z$/, 'Z');

/** Each loop's Builder is a new agent: notes.md is all it knows of the loops before. Null if this loop's Builder changed it. */
export function staleNotes(runDir: string, loop: string): string | null {
  const start = buildStart(runDir, loop);
  if (!start) return `phases.log has no START build ${loop}, so nothing says when the loop began`;
  const notes = path.join(runDir, 'scratchpad', 'notes.md');
  if (!fs.existsSync(notes)) return 'scratchpad/notes.md is missing';
  const changed = fs.statSync(notes).mtime;
  return changed > start.at ? null : `scratchpad/notes.md was last changed at ${iso(changed)}, before build ${loop} started (${iso(start.at)}). Update it: tried, worked, rejected and why, next ideas, open fixes not closed and why`;
}

/** The fixes of the latest critique before this loop that fixes-NN.md doesn't answer. "Done" with no picture was wrong nine times in one loop. */
export function unproven(runDir: string, loop: string): string | null {
  const last = latestCritique(runDir, loop);
  if (!last) return null;
  const prev = `critique-${last}.json`;
  const ids: string[] = (readJson(path.join(runDir, prev))?.fixes ?? []).map((f: { id: string }) => f.id);
  if (!ids.length) return null;
  const file = `fixes-${loop}.md`;
  const rows = new Map((readText(path.join(runDir, file)) ?? '').split(/\r?\n/).map((l) => l.split('|').map((c) => c.trim())).filter((c) => /^F\d+$/.test(c[1] ?? '')).map((c) => [c[1], c]));
  const start = buildStart(runDir, loop)?.at;
  const taken = (f: string) => {
    const at = path.join(runDir, f);
    return fs.existsSync(at) && (!start || fs.statSync(at).mtime > start);
  };
  const wrong = ids.flatMap((id) => {
    const [, , status = '', pictures = '', why = ''] = rows.get(id) ?? [];
    if (!rows.has(id)) return [`${id} has no row`];
    if (status !== 'fixed') return !['unseen', 'left', 'void'].includes(status) ? [`${id}: "${status}" isn't fixed, unseen, left or void`] : why ? [] : [`${id} is ${status} with no reason`];
    const shots = pictures.match(/[\w./-]+\.png/g) ?? [];
    const gone = shots.filter((f) => !taken(f));
    if (gone.length) return [`${id}: ${gone.join(', ')} isn't a picture from this loop`];
    const missing = ['desktop', 'phone'].filter((d) => !shots.some((f) => path.posix.basename(f).includes(d)));
    return missing.length ? [`${id} is fixed with no ${missing.join(' or ')} picture`] : [];
  });
  return wrong.length ? `${file} doesn't prove every fix in ${prev}: ${wrong.join('; ')}` : null;
}

/** The Critics read style-guide.md blind: which loop this is, or what the last ones said, steers their score. Not a bare F2 (facts have ids too), nor "critics", who may be in the data. */
export function tellsHistory(runDir: string): string | null {
  const text = readText(path.join(runDir, 'style-guide.md')) ?? '';
  const told = text.match(/\b[Ll]oops?[ -]0\d\b|\b(?:art|read|critique|words|damage|verify|plan|fix-plan)-\d\d\b|\b(?:two|three|both|blind) Critics\b|\bCritic [a-c]\b/)?.[0];
  return told ? `style-guide.md says "${told}", and the Critics read it blind. Keep what the piece is, and move how it got there to build-log.md` : null;
}

/** What the Builder left undone in a loop, once it is tested. */
export const unfinished = (runDir: string, loop: string): string[] =>
  [staleNotes(runDir, loop), tellsHistory(runDir), unproven(runDir, loop), unhumanized(runDir, loop), untidy(runDir, appHash(contentDir(path.join(runDir, 'tmp', `loop-${loop}`))))].filter((w): w is string => w !== null);

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' } } });
  let no: string | null;
  let open: string[] = [];
  try {
    no = !a.run || !RUN_ID_RE.test(a.run) || !/^\d\d$/.test(a.loop ?? '') ? 'usage: tested-check.ts --run <run-id> --loop <NN>' : untestedWork(path.join('runs', a.run), a.loop!);
    if (!no) open = unfinished(path.join('runs', a.run!), a.loop!);
  } catch (err) {
    no = (err as Error).message;
  }
  if (no) {
    console.log(`Not ready: ${no}.`);
    return 1;
  }
  if (open.length) {
    console.log(`Tested, but the Builder didn't finish loop ${a.loop}:\n${open.map((w) => `- ${w}.`).join('\n')}`);
    return 2;
  }
  console.log(`loop ${a.loop}: the app that was published (or, in a local loop, saved) is the app that was tested`);
  return 0;
});
