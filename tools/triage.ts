// Apply a loop's triage: only the fixes worth a Builder's time stay open.
//   npx tsx tools/triage.ts --run <run-id> --loop NN
// Reads triage-NN.json (the Checker's: harness/contracts/critique.md) and moves every parked or rejected fix of critique-NN.json from
// `fixes` to `set_aside`, with the verdict. The rest keep their IDs, in triage's order. brief.ts, tested-check.ts, the verifying Critic
// and loop-log.md read `fixes`, so a fix set aside is never asked for, proved, verified or called a Repeat. The score doesn't change.
// Each `now` fix has an owner: `builder`, or `art-director` when the order, a beat or the layout has to be decided first. What only the
// web or Will can settle is a question, added to claims.json. The Researcher answers there, then
//   npx tsx tools/triage.ts --run <run-id> --loop NN --answers
// writes each answer into the fixes that waited for it, and makes a fix of any other claim on screen that turned out wrong or unsourced.
// One fault raised by several Critics is one verdict, with the other IDs in `same`: they go under that fix's `also`, whole.
// Why: three Critics raised the same eight claims in every loop and nobody was asked to settle them; one fix explained a score wrongly.
// Why: Critics who use the app find more, and one loop can't do it all: 33 fixes, then 29, with 8 of them claimed and not done (27 Dec 2026).
// Why only a low can be parked, never twice, and direction.md is no reason: 11 of the 24 faults in one last critique had been set aside
// in an earlier loop, several because the plan asked for them (27 Dec 2026).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fail, runMain } from './lib/cli.ts';
import { critiquedBefore, highestFix } from './lib/critiques.ts';
import { readJson, writeJson } from './lib/files.ts';
import { runFolder } from './lib/run-folder.ts';

export interface Verdict { id: string; verdict: 'now' | 'park' | 'reject'; why: string; evidence?: string; owner?: 'builder' | 'art-director'; needs?: string[]; same?: string[] }
export interface Question { id: string; for: 'researcher' | 'will'; claim: string; screen?: string; where?: string }
export interface Claim extends Question { verdict: 'open' | 'confirmed' | 'contradicted' | 'not_found' | 'will'; say?: string; sources?: { url: string; opened?: boolean }[] }

const RANK = ['high', 'medium', 'low'];

/** A verdict's fix, with those that say the same folded in: the worst severity, all the Critics who saw it, and their own text in `also`. */
function folded(fixes: any[], v: Verdict, critics = Infinity): any {
  const [first, ...rest] = [v.id, ...(v.same ?? [])].map((id) => fixes.find((f) => f.id === id));
  if (!rest.length) return first;
  const all = [first, ...rest];
  const again = all.find((f) => f.set_aside_before)?.set_aside_before;
  return {
    ...first,
    severity: RANK.find((r) => all.some((f) => f.severity === r)) ?? first.severity,
    seen_by: Math.min(critics, all.reduce((sum, f) => sum + (f.seen_by ?? 1), 0)), // one Critic may have written it down twice
    ...(again && { set_aside_before: again }),
    also: [...(first.also ?? []), ...rest.flatMap(({ also = [], ...f }) => [f, ...also])],
  };
}

/** What is wrong with a triage, or [] if it can be applied. `exists` says if a picture is there. */
export function triageProblems(fixes: any[], verdicts: Verdict[], exists: (file: string) => boolean): string[] {
  const known = new Set(fixes.map((f) => f.id));
  const told = verdicts.flatMap((v) => [v.id, ...(v.same ?? [])]);
  return [
    ...fixes.filter((f) => !told.includes(f.id)).map((f) => `${f.id} has no verdict`),
    ...told.filter((id, i) => told.indexOf(id) !== i).map((id) => `${id} is there twice`),
    ...verdicts.flatMap((v) => {
      const unknown = [v.id, ...(v.same ?? [])].filter((id) => !known.has(id));
      if (unknown.length) return unknown.map((id) => `${id} isn't an open fix`);
      const fix = folded(fixes, v);
      if (!['now', 'park', 'reject'].includes(v.verdict)) return [`${v.id}: "${v.verdict}" isn't now, park or reject`];
      if (!v.why?.trim()) return [`${v.id} has no "why"`];
      if (v.verdict === 'now') return [];
      if (/direction\.md/.test(v.why)) return [`${v.id}: direction.md is no reason to set a fault aside, the plan can be the fault: now, owner art-director`];
      if (v.verdict === 'park') return fix.severity !== 'low' ? [`${v.id} is ${fix.severity}, and only a low can be parked: do it now, or reject it with evidence that it is wrong`]
        : fix.set_aside_before ? [`${v.id} was set aside before and a new panel raised it again: do it now, or reject it with evidence that it is wrong`] : [];
      // Turning a Critic down takes proof: a picture of it working, or a query.
      const pictures = v.evidence?.match(/[\w./-]+\.png/g) ?? [];
      if (!pictures.length && !/\bselect\b/i.test(v.evidence ?? '') && !/\bA\d+\b/.test(v.evidence ?? '')) return [`${v.id} is rejected without "evidence": a picture from use-app.ts, the query, or the ask it goes against (A3)`];
      return pictures.filter((p) => !exists(p)).map((p) => `${v.id}: there is no ${p}`);
    }),
  ];
}

export function applyTriage(critique: any, verdicts: Verdict[]): any {
  const of = (v: Verdict) => ({ ...folded(critique.fixes, v, critique.panel?.length), ...(v.owner && { owner: v.owner }), ...(v.needs?.length && { needs: v.needs }) });
  return {
    ...critique,
    fixes: verdicts.filter((v) => v.verdict === 'now').map(of),
    set_aside: verdicts.filter((v) => v.verdict !== 'now').map((v) => ({ ...of(v), triage: { verdict: v.verdict, why: v.why, ...(v.evidence && { evidence: v.evidence }) } })),
  };
}

/**
 * A loop triaged a second time asks its questions again. `earlier` holds the IDs that the triages of earlier loops asked: any other claim
 * is this loop's own. Those nobody answered are asked afresh; an answer to the same question is kept.
 */
export function askAgain(questions: Question[], claims: Claim[], earlier: Set<string>): { claims: Claim[]; questions: Question[] } {
  const kept = claims.filter((c) => earlier.has(c.id) || !['open', 'will'].includes(c.verdict));
  const answered = (q: Question) => kept.some((c) => !earlier.has(c.id) && c.id === q.id && c.claim === q.claim);
  return { claims: kept, questions: questions.filter((q) => !answered(q)) };
}

/** What is wrong with a triage's questions. An ID in `claims` was asked in an earlier loop: point at it, don't ask it twice. */
export function questionProblems(verdicts: Verdict[], questions: Question[], claims: Claim[]): string[] {
  const ids = [...claims, ...questions].map((q) => q.id);
  return [
    ...questions.flatMap((q) => [
      ...(/^Q\d+$/.test(q.id) ? [] : [`question "${q.id}": number questions Q1, Q2...`]),
      ...(ids.filter((id) => id === q.id).length > 1 ? [`${q.id} is taken: claims.json goes up to Q${Math.max(0, ...claims.map((c) => Number(c.id.slice(1))))}`] : []),
      ...(['researcher', 'will'].includes(q.for) ? [] : [`${q.id}: "for" is researcher or will`]),
      ...(q.claim?.trim() ? [] : [`${q.id} has no "claim"`]),
    ]),
    ...verdicts.flatMap((v) => [
      ...(v.verdict === 'now' && !['builder', 'art-director'].includes(v.owner ?? '') ? [`${v.id} is now: "owner" is builder or art-director`] : []),
      ...(v.needs ?? []).filter((id) => !ids.includes(id)).map((id) => `${v.id} needs ${id}, which nobody asked`),
    ]),
  ];
}

/** What is wrong with the answers. Wikipedia alone confirms nothing. */
export function answerProblems(claims: Claim[]): string[] {
  const solid = (c: Claim) => (c.sources ?? []).some((s) => s.opened && /^https?:/.test(s.url) && !/wikipedia\.org|wikidata\.org/.test(s.url));
  return claims.filter((c) => c.verdict !== 'will').flatMap((c) => {
    if (!['confirmed', 'contradicted', 'not_found'].includes(c.verdict)) return [`${c.id} is "${c.verdict}": confirmed, contradicted or not_found`];
    if (c.verdict !== 'not_found' && !solid(c)) return [`${c.id} is ${c.verdict} without a page you opened that isn't Wikipedia: find one, or say not_found`];
    return c.say?.trim() ? [] : [`${c.id} has no "say": the words that are true, or "as it is"`];
  });
}

/** Answers go into the fixes that waited. A claim on screen that no fix covers, and that can't stand as it is, becomes a fix. `used`: the highest fix number of the loops before. */
export function applyAnswers(critique: any, claims: Claim[], asked: Question[], used = 0): any {
  const told = (c: Claim) => (c.verdict === 'will' ? `${c.id}: only Will can say. Don't state it` : `${c.id} ${c.verdict.replace('_', ' ')}: ${/^as it is\b/i.test(c.say ?? '') ? c.claim : c.say}`);
  const of = new Map(claims.map((c) => [c.id, c]));
  const fixes = critique.fixes.map((f: any) => (f.needs?.length ? { ...f, issue: `${f.issue.replace(/ ?\[\[ANSWER[^]*?\]\]/g, '')} [[ANSWER, which wins over the suggested words: ${f.needs.map((id: string) => told(of.get(id)!)).join('. ')}]]` } : f));
  const covered = new Set(critique.fixes.flatMap((f: any) => f.needs ?? []));
  let next = Math.max(used, highestFix([critique]));
  for (const { id } of asked) {
    const c = of.get(id)!;
    if (covered.has(id) || !c.screen || !['contradicted', 'not_found'].includes(c.verdict) || /^as it is\b/i.test(c.say ?? '')) continue;
    fixes.push({ id: `F${++next}`, severity: c.verdict === 'contradicted' ? 'high' : 'medium', area: 'Message Alignment', location: c.where ?? 'app/', issue: `On screen: "${c.screen}". [[ANSWER: ${told(c)}]]`, suggested_fix: c.say, seen_by: 0, owner: 'builder', needs: [id] });
  }
  return { ...critique, fixes, answered: true };
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' }, answers: { type: 'boolean' } } });
  if (!/^\d\d$/.test(a.loop ?? '')) fail('usage: triage.ts --run <run-id> --loop <NN> [--answers]');
  const dir = runFolder(a.run);
  const file = path.join(dir, `critique-${a.loop}.json`);
  const critique = readJson(file);
  if (!critique) fail(`${file} is missing: run merge-critiques.ts first`);
  const claimsFile = path.join(dir, 'claims.json');
  const claims: Claim[] = readJson(claimsFile)?.claims ?? [];
  const triage = readJson(path.join(dir, `triage-${a.loop}.json`));
  const questions: Question[] = triage?.questions ?? [];
  if (a.answers) {
    if (!critique.set_aside) fail(`triage loop ${a.loop} first`);
    if (critique.answered) fail(`critique-${a.loop}.json has its answers already`);
    const gone = questions.filter((q) => !claims.some((c) => c.id === q.id)).map((q) => `${q.id} is no longer in claims.json: put it back`);
    const bad = [...gone, ...answerProblems(claims)];
    if (bad.length) fail(`claims.json isn't finished:\n${bad.map((w) => `- ${w}`).join('\n')}`);
    const done = applyAnswers(critique, claims, questions, highestFix(critiquedBefore(dir, a.loop!).map((l) => readJson(path.join(dir, `critique-${l}.json`)) ?? {})));
    writeJson(file, done);
    const many = (v: string) => claims.filter((c) => c.verdict === v).length;
    return `claims.json: ${many('confirmed')} confirmed, ${many('contradicted')} contradicted, ${many('not_found')} not found, ${many('will')} for Will. ${done.fixes.length - critique.fixes.length} new fixes in critique-${a.loop}.json`;
  }
  if (critique.set_aside) fail(`critique-${a.loop}.json has been triaged already; merge again to start over`);
  const earlier = new Set(Array.from({ length: Number(a.loop) }, (_, n) => readJson(path.join(dir, `triage-${String(n).padStart(2, '0')}.json`))?.questions ?? []).flat().map((q: Question) => q.id));
  const now = askAgain(questions, claims, earlier);
  const verdicts = triage?.fixes;
  if (!Array.isArray(verdicts)) fail(`triage-${a.loop}.json is missing, or has no "fixes" list`);
  const wrong = [...triageProblems(critique.fixes, verdicts, (p) => fs.existsSync(path.join(dir, p)) || fs.existsSync(p)), ...questionProblems(verdicts, now.questions, now.claims)];
  if (wrong.length) fail(`triage-${a.loop}.json can't be used:\n${wrong.map((w) => `- ${w}`).join('\n')}`);
  const out = applyTriage(critique, verdicts);
  if (questions.length || now.claims.length < claims.length) writeJson(claimsFile, { claims: [...now.claims, ...now.questions.map((q) => ({ ...q, verdict: q.for === 'will' ? 'will' : 'open' }))] });
  writeJson(file, out);
  const n = (verdict: string) => verdicts.filter((v) => v.verdict === verdict).length;
  const twins = verdicts.flatMap((v) => v.same ?? []).length;
  return `critique-${a.loop}.json: ${n('now')} fixes worth doing, ${n('park')} parked, ${n('reject')} rejected${twins ? `, ${twins} folded into the fix they repeat` : ''}. ${questions.filter((q) => q.for === 'researcher').length} questions for the Researcher, ${questions.filter((q) => q.for === 'will').length} for Will, ${out.fixes.filter((f: any) => f.owner === 'art-director').length} points for the Art Director`;
});
