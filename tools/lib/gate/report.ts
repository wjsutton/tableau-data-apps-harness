// A Gate's record: one JSON report per attempt and one line in log.md. Nothing is overwritten.
// Contract: harness/contracts.md "Data Gate".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { TIER_NAMES, type Issue, type Tier } from '../dry-run.ts';

export interface Report {
  gate: 'data';
  loop: string;
  attempt: number; // only "run" counts
  trigger: 'run' | 'check' | 'save'; // all tiers; fewer, with --tier; the save hook
  at: string;
  app_hash: string;
  passed: boolean;
  tier: Tier; // the last one reached
  issues: Issue[];
  query_hashes: Record<string, string>;
  engine: 'hyper';
  vds_queries: number;
}

/** The reports so far: one loop's, or the whole run's. */
export function readReports(runDir: string, loop = ''): Report[] {
  const dir = path.join(runDir, 'gates');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.startsWith(loop ? `data-${loop}-` : 'data-')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

/** Write the next report of its loop, and its line in log.md. Returns the file's name. */
export function writeReport(runDir: string, report: Report): string {
  const dir = path.join(runDir, 'gates');
  fs.mkdirSync(dir, { recursive: true });
  let name = '';
  for (let n = 1; !name; n++) {
    const file = `data-${report.loop}-${n}.json`;
    try {
      fs.writeFileSync(path.join(dir, file), JSON.stringify(report, null, 1) + '\n', { flag: 'wx' }); // two saves can overlap
      name = file;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
  }
  const { at, loop, trigger, attempt, passed, tier, issues } = report;
  const result = passed ? `passed tier ${tier} (${TIER_NAMES[tier]})` : `FAILED tier ${tier} (${TIER_NAMES[tier]}), ${issues.length} issue${issues.length === 1 ? '' : 's'}: ${[...new Set(issues.map((i) => i.query))].join(', ')}`;
  fs.appendFileSync(path.join(dir, 'log.md'), `- ${at} data loop ${loop} ${trigger === 'run' ? `attempt ${attempt}` : trigger}: ${result} (${name})\n`);
  return name;
}
