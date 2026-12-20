// A Gate's record: one JSON report per attempt and one line in log.md. Nothing is overwritten.
// Contract: harness/contracts.md "Data Gate" and "Accessibility Gate".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { parsePhasesLog } from '../../stats/phases.ts';
import { TIER_NAMES, type Issue, type Tier } from '../dry-run.ts';
import type { A11yIssue } from './a11y.ts';

interface Attempt {
  loop: string;
  attempt: number; // only "run" counts
  at: string;
  app_hash: string;
  passed: boolean;
}

export interface Report extends Attempt {
  gate: 'data';
  trigger: 'run' | 'check' | 'save'; // all tiers; fewer, with --tier; the save hook
  tier: Tier; // the last one reached
  issues: Issue[];
  query_hashes: Record<string, string>;
  engine: 'hyper';
  vds_queries: number;
}

export interface A11yReport extends Attempt {
  gate: 'a11y';
  trigger: 'run' | 'check'; // a11y-gate.ts; local-app.ts
  interactions_hash: string | null; // of the interactions.json it went through
  issues: A11yIssue[]; // these block
  feedback: A11yIssue[]; // these don't
  states: string[];
  not_reached: string[]; // a step failed, so the state was never seen
  not_checked: string[]; // what no check could measure
  reused: string | null; // the report of the same app that this pass rests on
}

const CONFIG = fileURLToPath(new URL('../../../harness/config.yaml', import.meta.url));

function read<T>(runDir: string, gate: string, loop: string): (T & { file: string })[] {
  const dir = path.join(runDir, 'gates');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.startsWith(loop ? `${gate}-${loop}-` : `${gate}-`)).map((file) => ({ ...JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')), file }));
}

/** The Data Gate's reports so far: one loop's, or the whole run's. */
export const readReports = (runDir: string, loop = '') => read<Report>(runDir, 'data', loop);
/** The Accessibility Gate's. */
export const readA11yReports = (runDir: string, loop = '') => read<A11yReport>(runDir, 'a11y', loop);

/** Write the next report of its loop, and its line in log.md. Returns the file's name. */
export function writeReport(runDir: string, report: Report | A11yReport): string {
  const dir = path.join(runDir, 'gates');
  fs.mkdirSync(dir, { recursive: true });
  let name = '';
  for (let n = 1; !name; n++) {
    const file = `${report.gate}-${report.loop}-${n}.json`;
    try {
      fs.writeFileSync(path.join(dir, file), JSON.stringify(report, null, 1) + '\n', { flag: 'wx' }); // two saves can overlap
      name = file;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
  }
  const { gate, at, loop, trigger, attempt, passed, issues } = report;
  const what = report.gate === 'data' ? ` tier ${report.tier} (${TIER_NAMES[report.tier]})` : report.reused ? `, as in ${report.reused}` : '';
  const named = report.gate === 'data' ? report.issues.map((i) => i.query) : report.issues.map((i) => i.rule);
  const result = passed ? `passed${what}` : `FAILED${what}, ${issues.length} issue${issues.length === 1 ? '' : 's'}: ${[...new Set(named)].join(', ')}`;
  fs.appendFileSync(path.join(dir, 'log.md'), `- ${at} ${gate} loop ${loop} ${trigger === 'run' ? `attempt ${attempt}` : trigger}: ${result} (${name})\n`);
  return name;
}

/** The loop being built: the last `START build NN` in phases.log. */
export function buildLoop(runDir: string): string {
  const file = path.join(runDir, 'phases.log');
  const events = fs.existsSync(file) ? parsePhasesLog(fs.readFileSync(file, 'utf8')) : [];
  const build = events.filter((e) => e.kind === 'START' && e.phase === 'build' && e.loop !== null).at(-1);
  return String(build?.loop ?? 0).padStart(2, '0');
}

/** What to say after this many failed attempts in a loop, if it has used them all. Each Gate has its own count. */
export function stopMessage(failures: number, loop: string): string | null {
  const allowed: number = parse(fs.readFileSync(CONFIG, 'utf8')).gate_attempts;
  return failures < allowed ? null : `STOP: ${failures} failed attempts in loop ${loop}, and a loop gets ${allowed}. Don't publish this loop. Reply with what still fails.`;
}
