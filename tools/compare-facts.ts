// Compare the Facts of two runs on the same dataset. For Will only: no agent in a build reads another run.
//   npx tsx tools/compare-facts.ts <run-a> <run-b>
// Two Facts are the same claim if they ask the same query. Without one in common, the value and the words give a possible match.
// Contract: harness/contracts.md "facts.json". Reads two files and writes nothing.
// Exit codes: 0 compared, whatever the differences; 1 bad input.
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readFacts, type Fact } from './lib/facts.ts';
import { matchesValue, numbersIn, type ShownNumber } from './lib/numbers.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

// How alike the words must be, 0 to 1. Set by eye on three runs on the marathon data. Two runs seldom hit on 7,748 by chance, but often on 10.
const ALIKE = { sameLongValue: 0.1, sameValue: 0.25, differentValue: 0.6 };
const isLong = (value: Fact['value']) => `${value}`.replace(/\D/g, '').replace(/^0+|0+$/g, '').length >= 4;
const COMMON = new Set('a an and are as at by each for from had has have in is it its of on only or than that the their this to was were who with'.split(' '));

type Pair = [a: Fact, b: Fact];

/** Keys sorted, and what says nothing left out. */
const tidy = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(tidy);
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).filter(([k, x]) => x != null && !(x === false && ['exclude', 'context', 'disaggregate'].includes(k))).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, tidy(x)]));
};
const sorted = (list: unknown[]) => list.map((x) => JSON.stringify(tidy(x))).sort();

/** The same for two checks that ask the same thing, however they are written. */
export function queryKey({ fields, filters = [], options = {}, count }: NonNullable<Fact['check']>): string {
  const limited = 'rowLimit' in options; // then the order decides which row is kept
  return JSON.stringify([
    sorted(fields.map(({ fieldAlias, sortDirection, sortPriority, ...f }) => (limited ? { ...f, sortDirection, sortPriority } : f))),
    sorted(filters.map((f) => {
      const { quantitativeFilterType: kind, min, max, ...rest } = f;
      const one = kind === 'RANGE' && min !== undefined && min === max && !f.includeNulls; // 26.2 to 26.2 is the set of 26.2
      if (one) return { ...rest, includeNulls: null, filterType: 'SET', values: sorted([min]) };
      return Array.isArray(f.values) ? { ...f, values: sorted(f.values) } : f;
    })),
    tidy(options),
    count,
  ]);
}

const said = (f: Fact) => `${f.value}${f.unit ? ` ${f.unit}` : ''}`;

/** The Fact's value as a number shown on a screen, so numbers.ts can compare it. */
function shown(f: Fact): ShownNumber | undefined {
  if (typeof f.value !== 'number') return undefined;
  const plain = f.value.toLocaleString('en-GB', { maximumFractionDigits: 20, useGrouping: false }); // never 1e-7
  const n = numbersIn(`${plain} ${f.unit ?? ''}`)[0];
  return n && { ...n, signed: true };
}

/** Equal at the places of the one with fewer, by the rules in numbers.ts. */
export function sameValue(a: Fact, b: Fact): boolean {
  const [x, y] = [shown(a), shown(b)];
  if (!x || !y) return a.value === b.value;
  if (a.unit && b.unit && x.measure !== y.measure) return false;
  return matchesValue(x, b.value as number, b.unit) || matchesValue(y, a.value as number, a.unit);
}

/** The numbers in a claim other than its value, and its words. */
function wording(f: Fact): { numbers: Set<string>; terms: Set<string> } {
  const others = numbersIn(f.claim).filter((n) => typeof f.value !== 'number' || !matchesValue(n, f.value, f.unit));
  const numbers = new Set(others.map((n) => `${n.value}`));
  const text = (typeof f.value === 'string' ? f.claim.replaceAll(f.value, ' ') : f.claim).toLowerCase().replace(/['’]s\b/g, '');
  const words = (text.match(/\p{L}+/gu) ?? []).filter((w) => !COMMON.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
  return { numbers, terms: new Set([...words, ...numbers]) };
}

/** Pairs that may be one claim, the likeliest first, each Fact used once. */
function possiblePairs(as: Fact[], bs: Fact[]): { pair: Pair; same: boolean }[] {
  const within = (x: Set<string>, y: Set<string>) => [...x].every((n) => y.has(n));
  const found = as.flatMap((a) => bs.flatMap((b) => {
    const [x, y] = [wording(a), wording(b)];
    const alike = (2 * [...x.terms].filter((t) => y.terms.has(t)).length) / (x.terms.size + y.terms.size || 1);
    const same = sameValue(a, b);
    // "Of 111 men" and "of 186 women" are different claims, and so are 12% and 12 runners.
    const comparable = shown(a)?.measure === shown(b)?.measure && (within(x.numbers, y.numbers) || within(y.numbers, x.numbers));
    const enough = !same ? ALIKE.differentValue : isLong(a.value) && isLong(b.value) ? ALIKE.sameLongValue : ALIKE.sameValue;
    return alike >= enough && (same || comparable) ? [{ pair: [a, b] as Pair, same, alike }] : [];
  }));
  const used = new Set<Fact>();
  return found.sort((p, q) => Number(q.same) - Number(p.same) || q.alike - p.alike).filter(({ pair }) => {
    if (pair.some((f) => used.has(f))) return false;
    pair.forEach((f) => used.add(f));
    return true;
  });
}

/** Is it the same data, going by the quality Facts? */
function compareData(a: Fact[], b: Fact[], differing: Pair[]): string {
  const about = (facts: Fact[]) => {
    const quality = facts.filter((f) => f.kind === 'quality');
    const counts = quality.filter((f) => f.check?.fields.length === 1 && f.check.fields[0].function === 'COUNT' && !f.check.filters?.length);
    return { any: quality.length > 0, rows: quality.find((f) => /^The data has .* rows$/.test(f.claim))?.value, fields: [...new Set(counts.map((f) => `${f.check!.fields[0].fieldCaption}`))] };
  };
  const [x, y] = [about(a), about(b)];
  const without = [!x.any && 'A', !y.any && 'B'].filter(Boolean);
  if (without.length) return `can't tell if it is the same: ${without.join(' and ')} ${without.length > 1 ? 'have' : 'has'} no quality Facts`;
  const [onlyA, onlyB] = [x.fields.filter((f) => !y.fields.includes(f)), y.fields.filter((f) => !x.fields.includes(f))];
  const totals = differing.filter((p) => p.every((f) => f.kind === 'quality')).length;
  const differs = [
    x.rows !== y.rows && `A has ${x.rows ?? 'an unknown number of'} rows, B has ${y.rows ?? 'an unknown number'}.`,
    onlyA.length && `Fields only in A: ${onlyA.join(', ')}.`,
    onlyB.length && `Fields only in B: ${onlyB.join(', ')}.`,
    totals && `${totals} quality Fact${totals > 1 ? 's' : ''} asked by both ${totals > 1 ? 'have' : 'has'} another value.`,
  ].filter(Boolean);
  return differs.length ? `DIFFERS. ${differs.join(' ')} So a different value may only mean different data.` : `looks the same (${x.rows} rows, ${x.fields.length} fields, and every quality Fact asked by both agrees)`;
}

export function compareFacts(a: Fact[], b: Fact[]): string {
  const byQuery: Pair[] = [];
  const keys = (facts: Fact[]) => {
    const found = new Map<string, Fact[]>();
    for (const f of facts) if (f.check) found.set(queryKey(f.check), [...(found.get(queryKey(f.check)) ?? []), f]);
    return found;
  };
  const theirs = keys(b);
  for (const [key, mine] of keys(a)) {
    const other = theirs.get(key) ?? [];
    // A run may ask one query twice (the row count and a full column), the other once.
    if (other.length) for (let i = 0; i < Math.max(mine.length, other.length); i++) byQuery.push([mine[i] ?? mine.at(-1)!, other[i] ?? other.at(-1)!]);
  }
  const matched = new Set(byQuery.flat());
  // Quality Facts are worded alike whatever they are about, so one with a query is matched by that alone.
  const left = (facts: Fact[]) => facts.filter((f) => !matched.has(f) && !(f.kind === 'quality' && f.check));
  const possible = possiblePairs(left(a), left(b));
  for (const { pair } of possible) pair.forEach((f) => matched.add(f));

  const differing = byQuery.filter(([x, y]) => !sameValue(x, y));
  const agreeing = byQuery.filter((p) => !differing.includes(p));
  const ofQuality = agreeing.filter(([x]) => x.kind === 'quality').length;
  const maybe = (same: boolean) => possible.filter((p) => p.same === same).map((p) => p.pair);
  const pairs = (title: string, list: Pair[]) => [`${title}: ${list.length}`, ...list.map(([x, y]) => `  A ${x.id}: ${said(x)} | ${x.claim}\n  B ${y.id}: ${said(y)} | ${y.claim}`)].join('\n');
  const single = (title: string, facts: Fact[]) => {
    const list = facts.filter((f) => !matched.has(f));
    return [`${title}: ${list.length}`, ...list.map((f) => `  ${f.id}: ${f.claim}`)].join('\n');
  };
  return [
    `Data: ${compareData(a, b, differing)}\nAgree: ${agreeing.length} by the same query (${ofQuality} of them quality Facts), and ${maybe(true).length} possible, by value and wording (listed last)`,
    pairs('Same query, different value', differing),
    pairs('Possibly the same claim, different value (wording only, check by eye)', maybe(false)),
    single('Only in A', a),
    single('Only in B', b),
    pairs('Possibly the same claim, same value (no query in common, check by eye)', maybe(true)),
  ].join('\n\n');
}

function load(root: string, run: string): Fact[] {
  let facts: Fact[] | null;
  try {
    facts = readFacts(path.join(root, 'runs', run));
  } catch (err) {
    throw new Error(`${run}: ${(err as Error).message}`);
  }
  if (!facts) throw new Error(`${run} has no facts.json`);
  const broken = facts.find((f) => typeof f?.claim !== 'string' || !['number', 'string'].includes(typeof f.value) || (f.check && !Array.isArray(f.check.fields)));
  if (broken !== undefined) throw new Error(`${run}: Fact ${broken?.id ?? '(no ID)'} needs a claim, a value and, in its check, a list of fields`);
  return facts;
}

export function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log as (m: string) => void } = {}): void {
  const { positionals: runs } = parseArgs({ args: argv, allowPositionals: true });
  if (runs.length !== 2 || !runs.every((r) => RUN_ID_RE.test(r))) throw new Error('usage: compare-facts.ts <run-a> <run-b>');
  if (runs[0] === runs[1]) throw new Error('that is the same run twice');
  const [a, b] = runs.map((run) => load(root, run));
  say(`A: ${runs[0]} (${a.length} Facts)\nB: ${runs[1]} (${b.length} Facts)\n${compareFacts(a, b)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`[compare-facts] ${(err as Error).message.replace(/\s+/g, ' ')}`);
    process.exitCode = 1;
  }
}
