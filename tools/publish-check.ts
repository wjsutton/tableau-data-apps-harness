// May this .twbx be published? Only if the Data Gate (all four tiers) and the Accessibility Gate passed exactly the files inside it,
// and its loop (tmp/loop-NN/ in the path) can still test it.
//   npx tsx tools/publish-check.ts --run <run-id> --twbx <file>
//   npx tsx tools/publish-check.ts --hash --twbx <file>      only prints the app's hash, for log-publish.mjs
// Contract: harness/contracts.md "Publish check". Exit codes: 0 yes; 1 no, with the reason.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { runMain } from './lib/cli.ts';
import { readA11yReports, readReports } from './lib/gate/report.ts';
import { tooLate } from './lib/live-tests.ts';
import { RUN_ID_RE } from './lib/run-folder.ts';
import { twbxHash } from './lib/twbx-hash.ts';

/** Why not, or null if it may. Any loop's pass counts: republishing an earlier loop sends the same files again. */
export function refusal(runDir: string, twbx: string): string | null {
  if (!fs.existsSync(twbx)) return `there is no file ${twbx}`;
  let hash: string;
  try {
    hash = twbxHash(fs.readFileSync(twbx));
  } catch (err) {
    return `${path.basename(twbx)} can't be read: ${(err as Error).message}`;
  }
  const gates = [
    { name: 'Data Gate', tool: 'data-gate.ts', reports: readReports(runDir).map((r) => ({ ...r, passed: r.passed && r.tier === 4, failed: !r.passed })) },
    { name: 'Accessibility Gate', tool: 'a11y-gate.ts', reports: readA11yReports(runDir).map((r) => ({ ...r, failed: !r.passed })) },
  ];
  for (const { name, tool, reports } of gates) {
    const own = reports.filter((r) => r.app_hash === hash);
    if (own.some((r) => r.passed)) continue;
    const run = `npx tsx tools/${tool} --run ${path.basename(runDir)}`;
    if (own.some((r) => r.failed)) return `the ${name} failed this app. Fix what it names, run ${run}, then package again`;
    return `the ${name} hasn't passed the app in this .twbx. Run ${run}, and package after it passes: any change since then makes it a new app`;
  }
  // tmp/loop-NN/final/ holds the last repair before the publish: `--loop final` tests it, so the loop's own tests don't bind it.
  const loop = path.resolve(twbx).replaceAll('\\', '/').match(/\/tmp\/loop-(\d\d)\/(?!final\/)/)?.[1];
  return loop ? tooLate(runDir, loop, () => hash) : null;
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, twbx: { type: 'string' }, hash: { type: 'boolean' } } });
  if (a.hash) return twbxHash(fs.readFileSync(a.twbx ?? ''));
  const no = !a.run || !RUN_ID_RE.test(a.run) || !a.twbx ? 'usage: publish-check.ts --run <run-id> --twbx <file>' : refusal(path.join('runs', a.run), a.twbx);
  console.log(no ? `Don't publish: ${no}.` : 'OK to publish: both Gates passed this app');
  return no ? 1 : 0;
});
