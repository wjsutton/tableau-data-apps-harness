// Check that a finished run's record is complete and its own: after save-stats, before the commit.
//   npx tsx tools/check-run.ts --run <run-id>
// Prints one line per problem and exits 1, or "run record is complete" and exits 0. Contract: harness/contracts.md "Run tools".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runMain } from './lib/cli.ts';
import { readJson, readLines, readText } from './lib/files.ts';
import { readSessions, RUN_ID_RE } from './lib/run-folder.ts';
import { FROM_LOOP, laterLoop } from './run.ts';
import { notShot } from './screenshot.ts';
import { parsePhasesLog, phaseSpans, TOOL_PHASES } from './stats/phases.ts';
import { untestedWork } from './tested-check.ts';

// run.json: every contract field must be there. These must also hold a value; the others may be null.
const ALWAYS = ['run_id', 'inbox_id', 'week', 'status', 'stop_reason', 'started_at', 'finished_at', 'harness_version', 'model', 'models'];
const PUBLISHED = ['detective', 'route', 'route_reason', 'source', 'loops', 'best_loop', 'critic_scores', 'published_url', 'published_at', 'vizcritique_version', 'mcp_versions'];

const SHORTEST_PHASE_S = 5; // no phase is this quick: START and END were both written after the work

export function checkRun(runDir: string, tested = untestedWork): { problems: string[]; notes: string[] } {
  const problems: string[] = [];
  const notes: string[] = [];
  const at = (...p: string[]) => path.join(runDir, ...p);

  const sessions = readSessions(runDir) ?? [];
  if (!sessions.length) problems.push('sessions.txt is missing or empty, so the stats may come from other sessions');
  const counted: unknown = readJson(at('stats.json'))?.sessions;
  for (const s of sessions) {
    if (!fs.existsSync(at('logs', `${s}.jsonl`))) problems.push(`logs/${s}.jsonl is missing: this build session's transcript was not copied`);
    if (!Array.isArray(counted) || !counted.includes(s)) problems.push(`session ${s} is not counted in stats.json`);
  }

  const run = readJson(at('run.json'));
  const skipped = run?.status === 'skipped';
  const blocked = run?.status === 'blocked'; // no loop ever passed the Gates, so nothing was published
  if (!run) problems.push('run.json is missing or not valid JSON');
  else {
    const needValue = [...ALWAYS, ...(skipped || blocked ? ['skip_reason'] : PUBLISHED)];
    const missing = [...ALWAYS, 'skip_reason', ...PUBLISHED].filter((f) => (needValue.includes(f) ? run[f] == null : !(f in run)));
    if (missing.length) problems.push(`run.json has no ${missing.join(', ')}`);
    if (run.finished_at != null && Number.isNaN(Date.parse(run.finished_at))) problems.push(`run.json finished_at is "${run.finished_at}", not a time: run "npx tsx tools/run.ts stamp"`);
    if (run.status != null && !skipped && !blocked && run.status !== 'published') problems.push(`run.json status is "${run.status}", not published, blocked or skipped`);
  }
  if (run?.status === 'published' && run.published_at != null && run.best_loop != null) {
    const loop = String(run.best_loop).padStart(2, '0');
    const last = readLines(at('publishes.jsonl')).filter((p) => p?.loop === loop).at(-1);
    if (!last) problems.push(`run.json published_at can't be checked: publishes.jsonl has no publish of loop ${loop}`);
    else if (Date.parse(run.published_at) !== Date.parse(last.at)) problems.push(`run.json published_at is ${run.published_at}, but loop ${loop} was last published at ${last.at} (publishes.jsonl)`);
  }
  if (run?.detective != null && !['used', 'off', 'failed'].includes(run.detective)) problems.push(`run.json detective is "${run.detective}", not used, off or failed`);
  if (run?.detective === 'used' && !fs.existsSync(at('story', '06_story_brief.md'))) problems.push('run.json says the detective was used, but story/06_story_brief.md is missing');
  if (skipped) return { problems, notes };

  const phases = phaseSpans(parsePhasesLog(readText(at('phases.log')) ?? ''), 0);
  if (!phases.length) problems.push('phases.log is missing or empty, so no phase was timed');
  for (const p of phases) {
    const name = p.loop === null ? p.phase : `${p.phase} ${String(p.loop).padStart(2, '0')}`;
    const seconds = (p.end - p.start) / 1000;
    if (p.open) problems.push(`phases.log: ${name} has a START but no END`);
    else if (seconds < SHORTEST_PHASE_S && !TOOL_PHASES.includes(p.phase)) problems.push(`phases.log: ${name} took ${seconds} s, so START was not written before the work`);
  }
  const lastPhase = Math.max(...phases.map((p) => p.end));
  if (phases.length && Date.parse(run?.finished_at) < lastPhase) problems.push(`run.json finished_at is before the last phase in phases.log ended: run "npx tsx tools/run.ts stamp"`);
  const untimed = fs.readdirSync(runDir).flatMap((f) => f.match(/^critique-(\d\d)\.json$/)?.[1] ?? []).filter((loop) => !phases.some((p) => p.phase === 'critique' && p.loop === Number(loop)));
  if (phases.length && untimed.length) problems.push(`phases.log has no ${untimed.map((loop) => `"critique ${loop}"`).join(', ')}, so the Critic's time is counted as another phase's`);
  for (const f of blocked ? ['handover.md'] : ['handover.md', 'handover-check.md']) if (!fs.existsSync(at(f))) problems.push(`${f} is missing`);
  if (blocked) return { problems, notes };

  const final = readJson(at('screenshots', 'final', 'manifest.json'));
  if (!Array.isArray(final)) problems.push('screenshots/final/manifest.json is missing or not valid: take the final screenshots');
  else {
    try {
      const missing = notShot(runDir, final);
      if (missing.length) problems.push(`screenshots/final/ has no ${missing.join(', ')}, so the published app never had a full live run: take final screenshots (screenshot.ts --loop final)`);
    } catch (err) {
      problems.push(`can't tell which final screenshots are needed: ${(err as Error).message}`);
    }

    // run.ts final-from copies the last loop's, when the live app is the one it tested. Any other copy keeps its old taken_at.
    const copied = readJson(at('screenshots', 'final', FROM_LOOP))?.loop;
    if (typeof copied === 'string' && /^\d\d$/.test(copied)) {
      const why = tested(runDir, copied);
      const later = laterLoop(runDir, copied);
      if (run?.best_loop == null || String(run.best_loop).padStart(2, '0') !== copied) problems.push(`screenshots/final/ was copied from loop ${copied}, but best_loop is ${run?.best_loop ?? 'missing'}`);
      if (later) problems.push(`screenshots/final/ was copied from loop ${copied}, but loop ${later} came after it`);
      if (why) problems.push(`screenshots/final/ was copied from loop ${copied}, but the live app may not be the one it tested: ${why}`);
      if (JSON.stringify(final) !== JSON.stringify(readJson(at('screenshots', `loop-${copied}`, 'manifest.json')))) problems.push(`screenshots/final/manifest.json is not loop ${copied}'s`);
    } else {
      const loopTimes = fs
        .readdirSync(at('screenshots'))
        .filter((d) => d.startsWith('loop-'))
        .flatMap((d) => readJson(at('screenshots', d, 'manifest.json')) ?? [])
        .map((e: any) => Date.parse(e.taken_at))
        .filter(Number.isFinite);
      const latest = Math.max(0, ...loopTimes);
      const old = final.filter((e) => !(Date.parse(e.taken_at) > latest)).map((e) => e.file);
      if (old.length) problems.push(`final screenshots not taken after the loops' (copied, or no taken_at): ${old.join(', ')}`);
    }

    const all: any[] = final.flatMap((e) => e.checks ?? []);
    const isNumbers = (c: any) => c.check?.numbers_are_facts === true;
    for (const c of all.filter((c) => isNumbers(c) && !c.ok)) problems.push(`the published app states numbers ${c.found}`);
    const checks = all.filter((c) => !isNumbers(c));
    const failed = checks.filter((c) => !c.ok).length;
    if (failed) notes.push(`${failed} of ${checks.length} final interaction checks failed`);
  }

  // Often on purpose, to mend something for one story: but a fix to the kit since then never reached this app.
  const lf = (f: string) => readText(f)?.replaceAll('\r\n', '\n');
  const kits = fs.existsSync(at('app')) ? fs.readdirSync(at('app'), { recursive: true, encoding: 'utf8' }).filter((f) => /[\\/]src[\\/]kit\.js$/.test(f) && !f.includes('node_modules')) : [];
  if (kits.some((f) => lf(at('app', f)) !== lf(fileURLToPath(new URL('./app/kit/kit.js', import.meta.url))))) notes.push("the app's kit.js differs from tools/app/kit/kit.js: say in build-log.md what was changed and why, or copy the kit's again");

  if (!fs.readdirSync(runDir).some((f) => f.endsWith('.twbx'))) problems.push('no .twbx in the run folder');
  if (!fs.existsSync(at('app')) || !fs.readdirSync(at('app')).length) problems.push('app/ is missing or empty');
  return { problems, notes };
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' } } });
  const runDir = path.join('runs', a.run ?? '');
  if (!a.run || !RUN_ID_RE.test(a.run) || !fs.existsSync(runDir)) throw new Error('--run needs the ID of an existing run');
  const { problems, notes } = checkRun(runDir);
  for (const n of notes) console.log(`note: ${n}`);
  for (const p of problems) console.log(p);
  if (!problems.length) console.log('run record is complete');
  return problems.length ? 1 : 0;
});
