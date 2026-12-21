// Write runs/<id>/loop-log.md: speed, interaction tests and the VizCritique Pro review of every loop, side by side.
//   npx tsx tools/loop-log.ts --run <run-id>
// Rebuilt from performance-NN.json, critique-NN.json and screenshots/loop-NN/manifest.json each time, so it is safe to
// rerun and never edited by hand. Contract: harness/contracts.md "Loop log".
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { runMain } from './lib/cli.ts';
import { readConfig } from './lib/config.ts';
import { percentile } from './lib/perf-metrics.ts';

/** Unlike lib/files.ts's, stops at a broken file: a loop must not look unmeasured. */
const readJson = (file: string): any => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const NONE = 'not measured';

export function loopLog(runDir: string, config: { pass_threshold: number; target_query_s: number; target_app_s: number }): string {
  const loops = [...new Set(fs.readdirSync(runDir).map((f) => f.match(/^(?:performance|critique)-(\d\d|final)\.json$/)?.[1]).filter((l) => l !== undefined))].sort();
  const rows: string[] = [];
  const sections: string[] = [];
  for (const loop of loops) {
    const perf = readJson(path.join(runDir, `performance-${loop}.json`));
    const critique = readJson(path.join(runDir, `critique-${loop}.json`));
    const shots: any[] | null = readJson(path.join(runDir, 'screenshots', loop === 'final' ? 'final' : `loop-${loop}`, 'manifest.json'));

    const p75 = (id: string): number | undefined => perf?.metrics.find((m: any) => m.id === id)?.p75;
    const timed = (s: number | undefined, target = Infinity) => (s === undefined ? NONE : `${s.toFixed(2)} s${s <= target ? '' : ' (missed)'}`);
    const ownTimes: number[] = (perf?.samples ?? []).map((s: any) => s.metrics.data_ready - s.metrics.tableau_load).filter(Number.isFinite);
    const checks: any[] = (shots ?? []).flatMap((s) => (s.checks ?? []).map((c: any) => ({ ...c, file: s.file })));
    const failed = checks.filter((c) => !c.ok);
    rows.push(`| ${[
      perf?.warnings.length ? `${loop}*` : loop,
      critique ? `${critique.score}${critique.ethics_cap_applied ? ' (ethics cap)' : ''}` : 'no critique',
      timed(p75('query_time'), config.target_query_s),
      timed(p75('data_ready')),
      timed(ownTimes.length ? percentile(ownTimes, 0.75) : undefined, config.target_app_s),
      shots ? `${failed.length} of ${checks.length}` : 'not tested',
    ].join(' | ')} |`);

    const lines = [`## Loop ${loop}`, ''];
    if (critique) {
      const bySeverity = (items: any[]) => ['high', 'medium', 'low'].map((sev) => `${items.filter((i) => i.severity === sev).length} ${sev}`).join(', ');
      lines.push(
        `**Score:** ${critique.score}, ${critique.band}, ${critique.ethics_cap_applied ? 'ethics cap applied' : 'no ethics cap'}. **Open fixes:** ${bySeverity(critique.fixes)}. **Regressions:** ${bySeverity(critique.regressions)}.`,
        '',
      );
      lines.push(`**Domains (out of 10):** ${critique.domains.map((d: any) => `${d.domain_name} ${d.score}`).join(', ')}`, '');
      for (const f of critique.fixes) lines.push(`- Fix ${f.id} (${f.severity}, ${f.area}): ${f.issue}`);
      for (const r of critique.regressions) lines.push(`- Regression (${r.severity}): ${r.description}`);
      for (const f of critique.previous_fixes_verified) lines.push(`- Earlier fix ${f.id}: ${f.status.replace('_', ' ')}`);
    }
    for (const c of failed) lines.push(`- Failed check in ${c.file}: ${JSON.stringify(c.check)}, found ${c.found}`);
    if (perf) lines.push(`- Load phases (p75): ${perf.phases.map((p: any) => `${p.id} ${p.p75.toFixed(2)} s`).join(', ')}`);
    for (const w of perf?.warnings ?? []) lines.push(`- Timing warning: ${w}`);
    sections.push(lines.join('\n'));
  }
  return [
    '# Loop log',
    '',
    `Written by \`tools/loop-log.ts\`; don't edit it. Targets: score ${config.pass_threshold}, query ${config.target_query_s} s, app's share ${config.target_app_s} s. Times are p75 of cold loads. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.`,
    '',
    "| Loop | Score | Query | Data drawn | App's share | Failed checks |",
    '|---|---|---|---|---|---|',
    ...rows,
    '',
    sections.join('\n\n'),
    '',
  ].join('\n');
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' } } });
  const runDir = path.join('runs', a.run ?? '');
  if (!a.run || !fs.existsSync(runDir)) throw new Error('--run needs the ID of an existing run');
  fs.writeFileSync(path.join(runDir, 'loop-log.md'), loopLog(runDir, readConfig()));
  return `wrote ${runDir.replaceAll('\\', '/')}/loop-log.md`;
});
