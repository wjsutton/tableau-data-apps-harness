// Is a loop's work the app that was tested, and did the Builder finish the loop? The coordinator runs this before it
// believes READY FOR CRITIC.
//   npx tsx tools/tested-check.ts --run <run-id> --loop <NN>
// Contract: harness/contracts/publishing.md "Live tests". Exit codes: 0 yes; 1 not the tested app, with the reason;
// 2 tested, but the Builder left the loop unfinished: notes.md not updated, or words changed after the humanizer pass.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { buildStart, unhumanized } from './humanized.ts';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { lastPublish, liveTests } from './lib/live-tests.ts';
import { appHash } from './lib/queries.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';
import { twbxHash } from './lib/twbx-hash.ts';

/** Why not, or null if it is. */
export function untestedWork(runDir: string, loop: string): string | null {
  const live = lastPublish(runDir);
  if (live?.loop !== loop) return live ? `the last publish was loop ${live.loop ?? '(none)'}, at ${live.at}` : 'publishes.jsonl has no publish';
  if (!live.app_hash) return `the publish at ${live.at} has no app_hash, so nothing says which app was published`;
  const test = liveTests(runDir, loop).at(-1);
  if (!test) return `it was published at ${live.at} and never tested`;
  if (!test.finished) return `the last test, at ${test.at}, didn't finish`;
  if (test.app_hash !== live.app_hash) return `it was published at ${live.at}, and the last test (${test.at}) looked at another app`;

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

/** What the Builder left undone in a loop, once it is tested. */
export const unfinished = (runDir: string, loop: string): string[] =>
  [staleNotes(runDir, loop), unhumanized(runDir, loop)].filter((w): w is string => w !== null);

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
  console.log(`loop ${a.loop}: the app that was published is the app that was tested`);
  return 0;
});
