// Write runs/<id>/loop-log.md: speed, interaction tests and the VizCritique Pro review of every loop, side by side.
//   npx tsx tools/loop-log.ts --run <run-id>
// Rebuilt from performance-NN.json, critique-NN.json and screenshots/loop-NN/manifest.json each time, so it is safe to
// rerun and never edited by hand. Contract: harness/contracts.md "Loop log".
//   npx tsx tools/loop-log.ts --run <run-id> --moves
// Writes nothing: prints the Art Director's moves already tried and what became of them. It is for the Art Director, so it has no score.
//   npx tsx tools/loop-log.ts --run <run-id> --best
// Writes nothing: prints which loop to publish, why, and the small regressions to repair first.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { runMain } from './lib/cli.ts';
import { readConfig } from './lib/config.ts';
import { readText } from './lib/files.ts';
import { percentile } from './lib/perf-metrics.ts';

/** Unlike lib/files.ts's, stops at a broken file: a loop must not look unmeasured. */
const readJson = (file: string): any => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const NONE = 'not measured';

/** The Art Director's move offered to a loop, and what became of it if the Builder's log or the next review says. Null: none. */
export function moveOf(runDir: string, loop: string): string | null {
  const art = (n: number) => readJson(path.join(runDir, `art-${String(n).padStart(2, '0')}.json`));
  const move = art(Number(loop) - 1)?.biggest_move?.what;
  if (!move) return null;
  const log = (readText(path.join(runDir, 'build-log.md')) ?? '').split(/^## /m).filter((s) => s.startsWith(`Loop ${loop}`)).join('\n');
  const back = /Move put back:\s*(.+)/.exec(log)?.[1].trim();
  const after = { keep: 'kept', undo: 'the Art Director wants it undone' }[art(Number(loop))?.last_move as string];
  return `${move}${back ? ` (put back: ${back})` : after ? ` (${after})` : ''}`;
}

/** Every move a loop with pictures was given, without scores. */
export function movesTried(runDir: string): string {
  const shots = path.join(runDir, 'screenshots');
  const loops = (fs.existsSync(shots) ? fs.readdirSync(shots) : []).flatMap((f) => /^loop-(\d\d)$/.exec(f)?.[1] ?? []).sort();
  return loops.flatMap((loop) => moveOf(runDir, loop)?.replace(/^/, `Loop ${loop}: `) ?? []).join('\n') || 'No move tried yet';
}

interface Best { loop: string; repair: string[]; why: string[] }

/** The loop to publish. Only medium regressions are repaired: told to mend a low one too, a Builder undid the loop's best change. A regression rules a loop out only if it is high: a smaller one is repaired before the publish, because on
 *  28 Dec 2026 the better of two loops was dropped for one missing hint on a phone. */
export function bestLoop(runDir: string, noise: number): Best | null {
  const read = (loop: string) => {
    const c = readJson(path.join(runDir, `critique-${loop}.json`));
    const shots: any[] = readJson(path.join(runDir, 'screenshots', `loop-${loop}`, 'manifest.json')) ?? [];
    const has = (list: any[], severity: string) => (list ?? []).filter((x) => x.severity === severity);
    return { loop, mean: (c.panel_mean ?? c.score) as number, capped: !!c.ethics_cap_applied, highFix: has(c.fixes, 'high').length > 0,
      highRegression: has(c.regressions, 'high').length > 0, medium: has(c.regressions, 'medium'),
      failed: new Map(shots.map((s) => [s.file as string, (s.checks ?? []).filter((k: any) => !k.ok).length as number])) };
  };
  const loops = fs.readdirSync(runDir).flatMap((f) => /^critique-(\d\d)\.json$/.exec(f)?.[1] ?? []).sort().map(read);
  if (!loops.length) return null;
  type Loop = (typeof loops)[number];
  const why: string[] = [];
  /** Failed checks in the pictures both loops have: a last loop run with --all has more of them. */
  const moreFailed = (l: Loop, e: Loop) => [...l.failed].reduce((n, [file, count]) => n + (e.failed.has(file) ? count - e.failed.get(file)! : 0), 0) > 0;
  const sound = loops.filter((l) => {
    const worse = loops.find((e) => e.loop < l.loop && moreFailed(l, e));
    const no = l.capped ? 'ethics cap' : l.highRegression ? 'a high regression' : worse ? `more failed checks than loop ${worse.loop}` : '';
    if (no) why.push(`loop ${l.loop} is out: ${no}`);
    return !no;
  });
  // An open high fix rules a loop out only if another has none.
  const clean = sound.filter((l) => !l.highFix);
  const pool = clean.length ? clean : sound.length ? sound : loops;
  if (clean.length) for (const l of sound) if (l.highFix) why.push(`loop ${l.loop} is out: an open high fix`);
  if (!sound.length) why.push('no loop is without one of these, so the highest panel mean counts');
  const top = Math.max(...pool.map((l) => l.mean));
  // The benefit of the doubt is for a loop that lost nothing: with a medium regression it must be the top one.
  const best = pool.filter((l) => l.mean >= top - (sound.length && !l.medium.length ? noise : 0)).at(-1)!;
  why.push(`loop ${best.loop}: panel mean ${best.mean.toFixed(1)}, the highest left is ${top.toFixed(1)}`);
  return { loop: best.loop, repair: best.medium.map((r) => r.description as string), why };
}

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
    const titles: number[] = (perf?.samples ?? []).map((s: any) => s.metrics.tableau_load + s.metrics.app_title).filter(Number.isFinite);
    const checks: any[] = (shots ?? []).flatMap((s) => (s.checks ?? []).map((c: any) => ({ ...c, file: s.file })));
    const failed = checks.filter((c) => !c.ok);
    rows.push(`| ${[
      perf?.warnings.length ? `${loop}*` : loop,
      critique ? `${critique.score}${critique.ethics_cap_applied ? ' (ethics cap)' : ''}` : 'no critique',
      timed(p75('query_time'), config.target_query_s),
      timed(titles.length ? percentile(titles, 0.75) : undefined),
      timed(p75('data_ready')),
      timed(ownTimes.length ? percentile(ownTimes, 0.75) : undefined, config.target_app_s),
      shots ? `${failed.length} of ${checks.length}` : 'not tested',
    ].join(' | ')} |`);

    const lines = [`## Loop ${loop}`, ''];
    const move = moveOf(runDir, loop);
    if (move) lines.push(`**Art Director's move offered to this loop:** ${move}`, '');
    if (critique) {
      const bySeverity = (items: any[]) => ['high', 'medium', 'low'].map((sev) => `${items.filter((i) => i.severity === sev).length} ${sev}`).join(', ');
      lines.push(
        `**Score:** ${critique.score}, ${critique.band}, ${critique.panel_mean === undefined ? '' : `panel mean ${critique.panel_mean.toFixed(1)}, `}${critique.ethics_cap_applied ? 'ethics cap applied' : 'no ethics cap'}. **Open fixes:** ${bySeverity(critique.fixes)}. **Regressions:** ${bySeverity(critique.regressions)}.`,
        '',
      );
      lines.push(`**Domains (out of 10):** ${critique.domains.map((d: any) => `${d.domain_name} ${d.score}`).join(', ')}`, '');
      for (const f of critique.fixes) lines.push(`- Fix ${[f.id, ...(f.also ?? []).map((o: any) => o.id)].join(', ')} (${f.severity}, ${f.area}): ${f.issue}`);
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
    `Written by \`tools/loop-log.ts\`; don't edit it. Targets: score ${config.pass_threshold}, query ${config.target_query_s} s, app's share ${config.target_app_s} s. Times are p75 of cold loads, from page start. "Title seen" is when the reader has something to read. "App's share" is data drawn minus Tableau's own load, the part the app can change. A missed speed target is reported, but doesn't cause another loop. * = a timing warning below says how far to trust the times.`,
    '',
    "| Loop | Score | Query | Title seen | Data drawn | App's share | Failed checks |",
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
    sections.join('\n\n'),
    '',
  ].join('\n');
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, moves: { type: 'boolean' }, best: { type: 'boolean' } } });
  const runDir = path.join('runs', a.run ?? '');
  if (!a.run || !fs.existsSync(runDir)) throw new Error('--run needs the ID of an existing run');
  if (a.moves) return movesTried(runDir);
  if (a.best) {
    const best = bestLoop(runDir, readConfig().score_noise);
    if (!best) throw new Error('no loop has a critique');
    return [`best: ${best.loop}`, ...best.why.map((w) => `- ${w}`), ...(best.repair.length ? ['Final repair, before the publish:', ...best.repair.map((r) => `- ${r}`)] : [])].join('\n');
  }
  fs.writeFileSync(path.join(runDir, 'loop-log.md'), loopLog(runDir, readConfig()));
  return `wrote ${runDir.replaceAll('\\', '/')}/loop-log.md`;
});
