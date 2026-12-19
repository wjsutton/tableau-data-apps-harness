// May this .twbx be published? Only if the Data Gate passed all four tiers on exactly the files inside it.
//   npx tsx tools/publish-check.ts --run <run-id> --twbx <file>
// Contract: harness/contracts.md "Publish check". Exit codes: 0 yes; 1 no, with the reason.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readReports } from './lib/gate/report.ts';
import { twbxHash } from './lib/twbx-hash.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

/** Why not, or null if it may. Any loop's pass counts: republishing an earlier loop sends the same files again. */
export function refusal(runDir: string, twbx: string): string | null {
  const gate = `npx tsx tools/data-gate.ts --run ${path.basename(runDir)}`;
  if (!fs.existsSync(twbx)) return `there is no file ${twbx}`;
  let hash: string;
  try {
    hash = twbxHash(fs.readFileSync(twbx));
  } catch (err) {
    return `${path.basename(twbx)} can't be read: ${(err as Error).message}`;
  }
  const own = readReports(runDir).filter((r) => r.app_hash === hash);
  if (own.some((r) => r.passed && r.tier === 4)) return null;
  if (own.some((r) => !r.passed)) return `the Data Gate failed this app. Fix what it names, run ${gate}, then package again`;
  return `the Data Gate hasn't passed the app in this .twbx. Run ${gate}, and package after it passes: any change since then makes it a new app`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, twbx: { type: 'string' } } });
  const no = !a.run || !RUN_ID_RE.test(a.run) || !a.twbx ? 'usage: publish-check.ts --run <run-id> --twbx <file>' : refusal(path.join('runs', a.run), a.twbx);
  console.log(no ? `Don't publish: ${no}.` : 'OK to publish: the Data Gate passed this app');
  process.exitCode = no ? 1 : 0;
}
