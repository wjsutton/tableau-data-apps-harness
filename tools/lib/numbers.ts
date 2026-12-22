// The numbers in a text, and whether a number as shown states a given value. Contract: harness/contracts.md "facts.json".
// Strict on purpose: a wrong number that passes is worse than a false alarm.

/** percent, time, a currency sign, "other" (a unit such as runners, only from a Fact), or null when no unit is given. */
type Measure = 'percent' | 'time' | '$' | '£' | '€' | '¥' | 'other' | null;

interface Known {
  value: number; // in its own unit, so 129 for "129 min"
  measure: Measure;
  factor: number; // seconds in one unit of time, otherwise 1
}

export interface ShownNumber extends Known {
  text: string;
  at: number; // where it starts in the text
  signed: boolean; // shown with + or −
  step: number; // the size of its last digit: 0.1 for 2.2, 100 for 1.2k
  rounds: boolean; // may stand for a value that isn't exactly it
}

const LATIN = '\\p{Script=Latin}';
// Names, not numbers: H2O, Q3, v1.1.0, COVID-19, F-16, 3D, 5G.
const NAMES = `(?<![${LATIN}\\d_])(?:[${LATIN}_][${LATIN}\\d_]*\\d[${LATIN}\\d_]*(?:\\.\\d+)*|(?:\\p{Lu}+|[Cc]ovid)-\\d+|[234]D|[345]G)(?![${LATIN}\\d])`;
const CLOCK = '\\d{1,3}:[0-5]\\d(?::[0-5]\\d)?(?:\\.\\d+)?(?!\\d|:\\d)';
const DIGITS = '\\d{1,3}(?:[,\\u00a0\\u2009\\u202f]\\d{3})+(?!\\d)(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|(?<!\\d)\\.\\d+';
const NUMBER = new RegExp(`${NAMES}|(?<sign>(?<=^|[\\s(\\["'“‘])[-−–+])?(?<currency>\\p{Lu}{0,3}[$£€¥]\\s?)?(?:(?<clock>${CLOCK})|(?<digits>${DIGITS}))`, 'gu');

const TIME = 's|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?';
const SUFFIX = new RegExp(
  `(?:(?<scale>\\s?(?:thousand|million|billion|trillion|mn|bn|tn)|[kmb])(?![${LATIN}\\d]))?` +
    `(?:(?<percent>\\s?(?:%|(?:per ?cent(?:age points?)?|pp)(?!${LATIN})))|(?<time>[\\s-]?(?:${TIME}))(?![${LATIN}\\d]|-${LATIN})|(?<euro>\\s?€))?`,
  'iuy',
);
const SCALES: Record<string, number> = { t: 1e3, k: 1e3, m: 1e6, b: 1e9 };
const scaleOf = (word: string) => (/^t(r|n)/.test(word) ? 1e12 : SCALES[word[0]]);
const secondsIn = (word: string) => ({ s: 1, m: 60, h: 3600, d: 86400 })[word[0]]!;

const CURRENCIES: [Measure, RegExp][] = [
  ['$', /\$|\b(dollars?|usd|aud|cad|nzd|sgd|hkd)\b/i],
  ['£', /£|\b(gbp|pounds? sterling|pounds)\b/i],
  ['€', /€|\b(eur|euros?)\b/i],
  ['¥', /¥|\b(jpy|yen|cny|yuan)\b/i],
];

// Links, LUIDs and run IDs: their digits state nothing. Blanked, not cut, so positions stay right.
const ADDRESSES = /\bhttps?:\/\/\S+|\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b\d{4}-\d\d-\d\d-\d{3}-[a-z][\w-]*/gi;

export function numbersIn(original: string): ShownNumber[] {
  const text = original.replace(ADDRESSES, (m) => ' '.repeat(m.length));
  const found: (ShownNumber & { digits: number; scale: number; end: number })[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const { sign, currency, clock, digits } = m.groups!;
    if (!clock && !digits) continue; // a name
    let end = m.index + m[0].length;
    let n: number, scale = 1, factor = 1;
    let measure = (currency?.trim().at(-1) ?? null) as Measure;
    if (clock) {
      n = clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
      measure = 'time';
    } else {
      n = Number(digits.replace(/[^\d.]/g, ''));
      SUFFIX.lastIndex = end;
      const s = SUFFIX.exec(text)!; // every part is optional, so it always matches
      const time = s.groups!.time?.replace(/^[\s-]/, '').toLowerCase();
      if (s.groups!.scale) scale = scaleOf(s.groups!.scale.trim().toLowerCase());
      const decade = time === 's' && /^\d{3}0$/.test(digits); // the 1990s
      if (s.groups!.percent) measure = 'percent';
      else if (s.groups!.euro) measure = '€';
      else if (time && !decade) [measure, factor] = ['time', secondsIn(time)];
      end += s[0].length;
    }
    const places = (clock ?? digits).split('.')[1]?.length ?? 0;
    found.push({ text: text.slice(m.index, end), at: m.index, end, digits: n, scale, value: 0, measure, factor, signed: !!sign, step: 10 ** -places, rounds: places > 0 || !!clock });
  }
  // In a range, "10–12%" and "$3–5m", one sign or unit covers both ends.
  found.slice(1).forEach((b, i) => {
    const a = found[i];
    if (!/^(?:[-‑–]|\s+to\s+)$/.test(text.slice(a.end, b.at))) return;
    if (a.scale === 1 && a.digits < b.digits) a.scale = b.scale;
    if (a.measure === null && !b.text.includes(':')) [a.measure, a.factor] = [b.measure, b.factor];
    else if (b.measure === null && a.measure !== 'percent' && a.measure !== 'time') b.measure = a.measure;
  });
  return found.map(({ digits, scale, end, ...n }) => ({
    ...n,
    value: digits * scale * (/^[-−–]/.test(n.text) ? -1 : 1),
    step: n.step * scale,
    // A small whole number has to be exact, or "10" would stand for any average near 10.
    rounds: n.rounds || scale > 1 || n.measure === 'percent' || digits >= 100,
  }));
}

/** Does the number as shown state this value? 7748 seconds is 7748, 7,748, 2:09:08, 129 min and 2.2 h; 0.12 or 12 with unit "%" is 12%. */
export function matchesValue(n: ShownNumber, value: number, unit?: string | null): boolean {
  const { measure, factor } = measureOf(unit);
  if (measure !== 'percent' || Math.abs(value) > 1) return agrees(n, { value, measure, factor });
  // 0.12 is a fraction. It may also mean 0.12%, but then only exactly, or "0%" would do for 12%.
  return agrees(n, { value: value * 100, measure, factor }) || agrees({ ...n, rounds: false }, { value, measure, factor });
}

/** Does it state the same value as a number in another text? */
export const matchesShown = (n: ShownNumber, known: ShownNumber) => agrees(n, known);

/** The shown number nearest to the value, for a useful message. */
export function closest(shown: ShownNumber[], value: number, unit?: string | null): ShownNumber | undefined {
  const { measure, factor } = measureOf(unit);
  const want = measure === 'percent' && Math.abs(value) <= 1 ? value * 100 : value;
  const distance = (n: ShownNumber) => Math.abs(n.measure === 'time' && measure === 'time' ? (n.value * n.factor) / factor - want : n.value - want);
  return shown.reduce<ShownNumber | undefined>((best, n) => (best && distance(best) <= distance(n) ? best : n), undefined);
}

function measureOf(unit?: string | null): { measure: Measure; factor: number } {
  if (!unit?.trim()) return { measure: null, factor: 1 };
  if (/%|\bper ?cent|\bpct\b/i.test(unit)) return { measure: 'percent', factor: 1 };
  const time = unit.trim().toLowerCase().match(new RegExp(`^(?:${TIME})\\b`));
  if (time) return { measure: 'time', factor: secondsIn(time[0]) };
  return { measure: CURRENCIES.find(([, words]) => words.test(unit))?.[0] ?? 'other', factor: 1 };
}

function agrees(n: ShownNumber, known: Known): boolean {
  // "23 runners" must not pass because 23% is right, nor "£111" because 111 runners is.
  if (n.measure === 'percent' || known.measure === 'percent') return n.measure === known.measure && near(n, known.value);
  if (n.measure === null) return near(n, known.value);
  if (n.measure === 'time' && known.measure === 'time') return near(n, (known.value * known.factor) / n.factor);
  if (n.text.includes(':')) return false; // a clock time needs a unit of time
  return (known.measure === null || known.measure === n.measure) && near(n, known.value);
}

/** The same at the places shown. Without a sign, "down 12%" may stand for −12. */
function near(n: ShownNumber, value: number): boolean {
  const off = Math.abs(n.value - (n.signed ? value : Math.sign(n.value) * Math.abs(value)));
  if (n.value === 0) return value === 0;
  const slack = 1e-9 * Math.max(1, Math.abs(value)); // floating point
  return off <= slack || (n.rounds && off <= n.step / 2 + slack);
}
