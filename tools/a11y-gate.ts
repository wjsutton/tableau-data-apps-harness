// The Accessibility Gate: the app must meet WCAG 2.2 AA, as far as a machine can tell, before it may be published.
//   npx tsx tools/a11y-gate.ts --run <run-id> [--loop NN]
// Runs the app as tools/local-app.ts does, through the default load and every state in interactions.json, at desktop and
// phone sizes: axe-core on the page, then checks of its own on the charts (contrast of marks and text, names, text
// alternatives, use of colour), target sizes, and the width at 320 px. If local-app.ts has already passed exactly this app,
// that pass counts and nothing is run again. Contract: harness/contracts.md "Accessibility Gate".
// Exit codes: 0 passed; 1 error, which is not an attempt; 3 failed.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { syncQueries } from './data-layer.ts';
import { contentDir } from './lib/content-dir.ts';
import { buildLoop, readA11yReports, stopMessage, writeReport } from './lib/gate/report.ts';
import { appHash } from './lib/queries.ts';
import { scrub } from './lib/secrets.ts';
import { interactionsHash, main as localApp } from './local-app.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log as (m: string) => void } = {}): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' }, loop: { type: 'string' } } });
  if (!a.run || !RUN_ID_RE.test(a.run)) throw new Error('--run <run-id> is required');
  if (a.loop !== undefined && !/^\d\d$/.test(a.loop)) throw new Error('--loop is two digits, such as 02');
  const runDir = path.join(root, 'runs', a.run);
  const content = contentDir(runDir);
  const loop = a.loop ?? buildLoop(runDir);
  if (fs.existsSync(path.join(content, 'queries.json'))) syncQueries(content); // before hashing: it is part of what ships

  const hash = appHash(content), interactions = interactionsHash(runDir);
  const attempts = () => readA11yReports(runDir, loop).filter((r) => r.trigger === 'run');
  const pass = readA11yReports(runDir).find((r) => r.passed && r.app_hash === hash && r.interactions_hash === interactions);
  if (pass) {
    const { file, ...report } = pass;
    writeReport(runDir, { ...report, loop, trigger: 'run', attempt: attempts().length + 1, at: new Date().toISOString(), reused: file });
    say(`PASS accessibility: this app already passed (${file})${report.feedback.length ? `, with ${report.feedback.length} thing${report.feedback.length > 1 ? 's' : ''} worth fixing` : ''}`);
    return 0;
  }
  const before = attempts().length;
  const said: string[] = [];
  await localApp(['--run', a.run], { root, say: (m) => said.push(m), trigger: 'run', loop });
  const report = attempts().length > before ? attempts().find((r) => r.attempt === before + 1) : undefined;
  if (!report) throw new Error(`the app could not be run: ${said.join('\n')}`); // a query is wrong, which is the Data Gate's business
  say(said.slice(said.findIndex((m) => /^(PASS|FAIL) accessibility/.test(m))).join('\n'));
  if (report.passed) return 0;
  const stop = stopMessage(attempts().filter((r) => !r.passed).length, loop);
  if (stop) say(stop);
  return 3;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (err: Error) => {
    console.error(`[a11y-gate] ${scrub(err.message)}`);
    process.exitCode = 1;
  });
}
