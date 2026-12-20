// The Data Gate: check the app's queries against the run's own data before it may be published.
//   npx tsx tools/data-gate.ts --run <run-id> [--loop NN] [--tier 1|2|3|4] [--trigger save]
// Four tiers, cheapest first: 1 static (reads the files), 2 schema (field names, types and the Data card), 3 dry run (each query, its rows
// against "expect"), 4 reconcile (totals against the source's own). Stops at the first that fails, and prints only its issues.
// Runs on the published extract in a local Hyper; a query that can't be translated costs one Tableau query.
// Every attempt is kept in runs/<id>/gates/. Contract: harness/contracts.md "Data Gate".
// Exit codes: 0 passed; 1 error, which is not an attempt; 3 failed.
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { syncQueries } from './data-layer.ts';
import { readCard } from './lib/card.ts';
import { contentDir } from './lib/content-dir.ts';
import { dryRun, formatIssues, type Issue, type Tier } from './lib/dry-run.ts';
import { readFacts } from './lib/facts.ts';
import { reconcile } from './lib/gate/reconcile.ts';
import { buildLoop, lastLoopAdvice, readReports, stopMessage, writeReport } from './lib/gate/report.ts';
import { checkSchema } from './lib/gate/schema.ts';
import { GateSource, openVds, type Connect } from './lib/gate/source.ts';
import { checkStatic, readQueries } from './lib/gate/static.ts';
import { appHash, queryHash, type AppQuery } from './lib/queries.ts';
import { scrub } from './lib/secrets.ts';
import { recordVds } from './lib/vds-log.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log as (m: string) => void, connect = openVds as Connect } = {}): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' }, loop: { type: 'string' }, tier: { type: 'string', default: '4' }, trigger: { type: 'string', default: 'run' } } });
  if (!a.run || !RUN_ID_RE.test(a.run)) throw new Error('--run <run-id> is required');
  if (a.loop !== undefined && !/^\d\d$/.test(a.loop)) throw new Error('--loop is two digits, such as 02');
  if (!/^[1-4]$/.test(a.tier)) throw new Error('--tier is 1, 2, 3 or 4');
  if (a.trigger !== 'run' && a.trigger !== 'save') throw new Error('--trigger is save, or left out');
  const save = a.trigger === 'save';
  // Only a full run is an attempt at the Gate. Trying tier 3 while writing the queries must not use them up.
  const trigger = save ? 'save' : a.tier === '4' ? 'run' : 'check';
  const runDir = path.join(root, 'runs', a.run);
  const content = contentDir(runDir);
  const loop = a.loop ?? buildLoop(runDir);
  const last = Math.min(Number(a.tier), save ? 2 : 4) as Tier;

  const { file } = readQueries(content);
  if (file !== undefined) syncQueries(content); // before hashing: it is part of what ships
  let source: GateSource | undefined; // opened after tier 1, which is what checks that there is a datasource.luid
  const open = () => (source ??= new GateSource(runDir, file.datasource.luid, connect));
  const checks: Record<Tier, () => Issue[] | Promise<Issue[]>> = {
    1: () => checkStatic(runDir, content, { scripts: !save }),
    2: async () => checkSchema(file, await open().columns(), readCard(runDir)),
    3: () => dryRun(file.queries, open().ask),
    4: () => reconcile(file.queries, open().ask, readFacts(runDir)),
  };

  let tier: Tier = 1;
  let issues: Issue[] = [];
  let passed = false;
  try {
    for (tier of ([1, 2, 3, 4] as Tier[]).slice(0, last)) {
      issues = await checks[tier]();
      if (source?.broken) throw source.broken;
      if (issues.length) break;
    }
    passed = !issues.length;
    const secret = (await source?.secret()) ?? '';
    issues = issues.map((i) => ({ ...i, problem: scrub(i.problem, [secret]) }));
  } finally {
    await source?.close(passed && tier === 4);
    recordVds(runDir, { tool: 'data-gate', loop, queries: source?.queries ?? 0 });
  }

  const earlier = readReports(runDir, loop).filter((r) => r.trigger === 'run');
  const queries: AppQuery[] = Array.isArray(file?.queries) ? file.queries.filter((q: any) => q?.name) : [];
  writeReport(runDir, {
    gate: 'data', loop, attempt: earlier.length + (trigger === 'run' ? 1 : 0), trigger, at: new Date().toISOString(), app_hash: appHash(content),
    passed, tier, issues, query_hashes: Object.fromEntries(queries.map((q) => [q.name, queryHash(q)])), engine: 'hyper', vds_queries: source?.queries ?? 0,
  });

  if (passed) {
    say(`PASS tier=${tier}: ${queries.length} quer${queries.length === 1 ? 'y' : 'ies'}, ${source?.queries ?? 0} sent to Tableau${tier < 4 && !save ? '. Run it without --tier before you publish' : ''}`);
    return 0;
  }
  say(formatIssues(issues, tier));
  const failures = earlier.filter((r) => !r.passed).length + 1;
  const stop = trigger === 'run' ? stopMessage(failures, loop) : null;
  if (stop) say(stop);
  const advice = trigger === 'run' && !stop ? lastLoopAdvice(runDir, loop) : null;
  if (advice) say(advice);
  return 3;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (err: Error) => {
    console.error(`[data-gate] ${scrub(err.message)}`);
    process.exitCode = 1;
  });
}
