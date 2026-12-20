// Is a loop's work the app that was tested? The coordinator runs this before it believes READY FOR CRITIC.
//   npx tsx tools/tested-check.ts --run <run-id> --loop <NN>
// Contract: harness/contracts.md "Live tests". Exit codes: 0 yes; 1 no, with the reason.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { contentDir } from './lib/content-dir.ts';
import { lastPublish, liveTests } from './lib/live-tests.ts';
import { appHash } from './lib/queries.ts';
import { twbxHash } from './lib/twbx-hash.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' } } });
  let no: string | null;
  try {
    no = !a.run || !RUN_ID_RE.test(a.run) || !/^\d\d$/.test(a.loop ?? '') ? 'usage: tested-check.ts --run <run-id> --loop <NN>' : untestedWork(path.join('runs', a.run), a.loop!);
  } catch (err) {
    no = (err as Error).message;
  }
  console.log(no ? `Not ready: ${no}.` : `loop ${a.loop}: the app that was published is the app that was tested`);
  process.exitCode = no ? 1 : 0;
}
