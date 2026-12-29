// Turn a loop's blind critiques into the one the loop is steered by.
//   npx tsx tools/merge-critiques.ts --run <run-id> --loop NN
// Reads critique-NN-a.json, -b, -c... and writes critique-NN.json: each domain is the Critic's whose score is the median (its words
// and its number together), the score is worked out from those, and every fix is kept, with how many Critics saw it.
// Why: on one unchanged build four blind Critics gave 82 to 86, and two that had read the last critique gave 90 and 91 (25 Dec 2026).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { fail, runMain } from './lib/cli.ts';
import { critiquedBefore, highestFix, unfold } from './lib/critiques.ts';
import { runFolder } from './lib/run-folder.ts';

export const WEIGHTS: Record<number, number> = { 1: 12, 2: 12, 3: 18, 4: 18, 5: 12, 6: 14, 7: 14 };
const TIERS: [number, string][] = [[90, 'Showcase-Ready'], [80, 'Vizzy Good'], [70, 'On the Right Track'], [60, 'Work in Progress'], [50, 'Needs a Rework'], [0, 'Back to the Drawing Board']];
const RANK = ['high', 'medium', 'low'];
const VALIDATOR = fileURLToPath(new URL('../vendor/vizcritique-pro/scripts/validate-critique.mjs', import.meta.url));

/** The words that carry a fix's meaning. */
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]{4,}|\d+/g) ?? []);
function alike(a: any, b: any): boolean {
  const [x, y] = [words(a.issue), words(b.issue)];
  const shared = [...x].filter((w) => y.has(w)).length;
  const place = String(a.location).split(':').pop() === String(b.location).split(':').pop();
  // Two Critics file one fault under different domains, so another area only asks for closer words (tried on loop 02 of a test build).
  const needed = a.area === b.area ? (place ? 0.3 : 0.5) : place ? 0.45 : 0.55;
  return shared / Math.min(x.size, y.size) >= needed;
}

/** One critique's score out of 100, not rounded: its domain scores by weight. A domain with no number is left out. */
export function weighted(domains: any[]): number {
  const known = domains.filter((d) => typeof d.score === 'number');
  return (known.reduce((s, d) => s + d.score * WEIGHTS[d.domain_id], 0) * 10) / known.reduce((s, d) => s + WEIGHTS[d.domain_id], 0);
}

/** The lower middle of an even number, so a score is always one a Critic gave. */
const middle = <T>(all: T[], value: (t: T) => number): T => [...all].sort((a, b) => value(a) - value(b))[Math.floor((all.length - 1) / 2)];

/** How much an old fix nobody else raised still matters: the lower of what it was and what the verifying Critic says is left. */
const left = (old: string, v: any) => (v.status === 'partial' && RANK.indexOf(v.severity) > RANK.indexOf(old) ? v.severity : old);

/** `previous`: the last critique's fixes. One the verifying Critic found still open stays open, under its old ID. */
export function merge(critiques: any[], firstId: number, verified: any = {}, previous: any[] = []): any {
  const n = critiques.length;
  const scored = (d: any) => (typeof d.score === 'number' ? d.score : -1);
  const domains = critiques[0].domains.map((_: any, i: number) => middle(critiques.map((c) => c.domains[i]), scored));
  const raw = Math.round(weighted(domains) + 1e-9);
  // An ethics cap needs most Critics to agree; one alone becomes a high fix, so nobody loses sight of it.
  const capped = critiques.filter((c) => c.ethics_cap_applied);
  const base = capped.length * 2 > n ? middle(capped, (c) => c.score) : middle(critiques, (c) => c.score);
  const agreed = capped.length * 2 > n;
  const ethics = agreed ? base.ethics_violations : (base.ethics_violations ?? []).filter((v: any) => v.severity === 'Info');
  const cap = agreed ? base.ethics_cap : { triggered: false, cap_ceiling: null, raw_overall_score: raw };
  const score = agreed ? Math.min(raw, base.ethics_cap.cap_ceiling) : raw;

  const fixes: any[] = [];
  for (const [at, c] of critiques.entries()) for (const f of c.fixes ?? []) {
    const same = fixes.find((g) => !g.from.includes(at) && alike(g, f));
    if (!same) fixes.push({ ...f, from: [at] });
    else {
      same.from.push(at);
      if (RANK.indexOf(f.severity) < RANK.indexOf(same.severity)) same.severity = f.severity;
    }
  }
  if (!agreed) for (const c of capped) for (const v of c.ethics_violations.filter((x: any) => x.severity !== 'Info'))
    fixes.push({ severity: 'high', area: 'Ethics and Privacy', location: 'app/', issue: `One Critic of ${n} would cap the score for this: ${v.description ?? v.evidence ?? v.code ?? JSON.stringify(v)}`, suggested_fix: v.fix ?? v.recommendation ?? 'Check it; if it is right, fix it first.', from: [critiques.indexOf(c)] });
  for (const v of verified.previous_fixes_verified ?? []) {
    const old = v.status === 'fixed' ? null : previous.find((f) => f.id === v.id);
    if (!old) continue;
    const same = fixes.find((g) => !g.keep && alike(g, old));
    if (same) same.keep = old.id;
    // Half fixed, it costs the reader less than it did. Never more: a fault that got worse is a regression.
    else fixes.push({ ...old, severity: left(old.severity, v), keep: old.id, from: [], issue: `${old.issue.split(' (still open: ')[0]} (still open: ${v.evidence})` });
  }
  fixes.sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity) || b.from.length - a.from.length);

  let next = firstId;
  const tier = TIERS.find(([min]) => score >= min)![1];
  return {
    ...base, domains, fixes: fixes.map(({ from, keep, ...f }) => ({ ...f, id: keep ?? `F${next++}`, seen_by: from.length })),
    score, overall_score: score, raw_overall_score: raw, band: tier, tier, ethics_violations: ethics, ethics_cap: agreed ? { ...cap, raw_overall_score: raw } : cap, ethics_cap_applied: agreed,
    previous_fixes_verified: verified.previous_fixes_verified ?? [], regressions: verified.regressions ?? [],
    panel: critiques.map((c) => c.score),
    // What loops and builds are compared on: medians can add up to more than any one Critic gave, and vary more.
    panel_mean: Math.round((critiques.reduce((s, c) => s + weighted(c.domains), 0) / n) * 10) / 10,
    notes: `Blind panel of ${n}: ${critiques.map((c) => c.score).join(', ')}. Each domain is the median Critic's.\n${critiques.map((c, i) => `Critic ${'abcdefgh'[i]}: ${c.notes ?? ''}`).join('\n')}`,
  };
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' }, unverified: { type: 'boolean' } } });
  if (!/^\d\d$/.test(a.loop ?? '')) fail('usage: merge-critiques.ts --run <run-id> --loop <NN> [--unverified]');
  const dir = runFolder(a.run);
  const files = fs.readdirSync(dir).filter((f) => new RegExp(`^critique-${a.loop}-[a-h]\\.json$`).test(f)).sort();
  const good = files.filter((f) => spawnSync(process.execPath, [VALIDATOR, path.join(dir, f)]).status === 0);
  if (!good.length) fail(`no valid critique-${a.loop}-a.json (or -b, -c) in ${dir}`);
  const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const names = critiquedBefore(dir, a.loop!).map((l) => `critique-${l}.json`);
  const earlier = names.map(read);
  const aside = earlier.flatMap((c) => c.set_aside ?? []);
  const last = names.at(-1);
  const previous: any[] = earlier.at(-1)?.fixes ?? [];
  // Without the verifying Critic's word every earlier fix would vanish, and the loop would look free of regressions.
  let verified: any = { previous_fixes_verified: previous.map((f) => ({ id: f.id, status: 'not_fixed', evidence: 'nobody checked it' })) };
  if (previous.length && !a.unverified) {
    const file = `verify-${a.loop}.json`;
    try {
      verified = read(file);
    } catch {
      fail(`${file} is missing or isn't JSON, and ${last} has fixes to verify`);
    }
    const told = new Set((verified.previous_fixes_verified ?? []).map((v: any) => v.id));
    const missing = previous.filter((f) => !told.has(f.id)).map((f) => f.id);
    if (missing.length) fail(`${file} says nothing about ${missing.join(', ')} from ${last}`);
    const unrated = verified.previous_fixes_verified.filter((v: any) => v.status === 'partial' && !RANK.includes(v.severity)).map((v: any) => v.id);
    if (unrated.length) fail(`${file}: ${unrated.join(', ')} is partial with no severity. Give what is left high, medium or low`);
  }
  const out = merge(good.map(read), highestFix(earlier) + 1, verified, previous);
  // Triage set this fault aside, and a new blind panel has raised it again: triage should know.
  for (const f of out.fixes) {
    const before = aside.find((x: any) => unfold(x).some((y) => alike(y, f)));
    if (before) f.set_aside_before = `${before.id}: ${before.triage?.verdict}, ${before.triage?.why}`;
  }
  const file = path.join(dir, `critique-${a.loop}.json`);
  const draft = path.join(dir, `merge-${a.loop}.tmp`);
  fs.writeFileSync(draft, `${JSON.stringify(out, null, 1)}\n`);
  const check = spawnSync(process.execPath, [VALIDATOR, draft], { encoding: 'utf8' });
  if (check.status !== 0) {
    fs.rmSync(draft);
    fail(`the merged critique isn't valid:\n${check.stderr}`);
  }
  fs.renameSync(draft, file);
  const dropped = files.filter((f) => !good.includes(f));
  return `critique-${a.loop}.json: score ${out.score} (panel ${out.panel.join(', ')}, mean ${out.panel_mean.toFixed(1)}), ${out.domains.map((d: any) => d.score).join(' ')}; ${out.fixes.length} fixes, ${out.fixes.filter((f: any) => f.seen_by > 1).length} seen by more than one Critic${dropped.length ? `; left out as not valid: ${dropped.join(', ')}` : ''}`;
});
