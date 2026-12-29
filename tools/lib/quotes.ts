// The words of real people: what the Researcher found (runs/<id>/quotes.json), and whether the page says exactly that.
// Why: famous lines are often remembered wrongly, and a made-up quote is the worst thing a story about a real person can hold.
import * as path from 'node:path';
import { readText } from './files.ts';

export interface Quote { id: string; words: string; speaker: string; kind: 'said' | 'role'; credit: string; url: string; opened: boolean; answers: string; checked?: string }
export interface ShownQuote { id: string; words: string; credit: string }

/** A run's quotes.json. No file means no quotes; a file that can't be read is an error, or its quotes would go unchecked. */
export function readQuotes(runDir: string): { quotes: Quote[]; dropped: (Quote & { why: string })[] } {
  const text = readText(path.join(runDir, 'quotes.json'));
  if (text === null) return { quotes: [], dropped: [] };
  let list: any;
  try {
    list = JSON.parse(text);
  } catch (err) {
    throw new Error(`quotes.json isn't valid JSON: ${(err as Error).message}`);
  }
  if (!Array.isArray(list?.quotes)) throw new Error('quotes.json has no "quotes" list');
  return { quotes: list.quotes, dropped: list.dropped ?? [] };
}

/** Curly or straight quotation marks, long or short dashes, one character or three for an ellipsis, spaces and the marks round the whole line don't change what was said. */
const plain = (s: string) => (s ?? '').normalize('NFC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―]/g, '-').replace(/…/g, '...').replace(/\s+/g, ' ').trim().replace(/^"(.*)"$/, '$1');
const count = (s: string) => plain(s).split(' ').filter(Boolean).length;

const ENTITIES: Record<string, string> = { quot: '"', apos: "'", nbsp: ' ', amp: '&', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: '...', mdash: '-', ndash: '-', szlig: 'ß', aelig: 'æ', AElig: 'Æ', oelig: 'œ', OElig: 'Œ', oslash: 'ø', Oslash: 'Ø', lstrok: 'ł', Lstrok: 'Ł', eth: 'ð', ETH: 'Ð', thorn: 'þ', THORN: 'Þ', inodot: 'ı', pound: '£', euro: '€', cent: '¢', yen: '¥', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', iexcl: '¡', iquest: '¿', laquo: '«', raquo: '»', ensp: ' ', emsp: ' ', thinsp: ' ', lt: '<', gt: '>' };
/** An accented letter's entity is the letter and the name of its accent: &eacute;, &Uuml;. */
const ACCENTS: Record<string, string> = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', macr: '\u0304', breve: '\u0306', dot: '\u0307', uml: '\u0308', ring: '\u030a', dblac: '\u030b', caron: '\u030c', cedil: '\u0327', ogon: '\u0328' };
function entity(all: string, name: string): string {
  const [, letter, accent] = /^([A-Za-z])([a-z]+)$/.exec(name) ?? [];
  return ENTITIES[name] ?? (ACCENTS[accent] ? (letter + ACCENTS[accent]).normalize('NFC') : all);
}
/** Are these exact words on this web page? Capitals and marks count; tags, entities and the shape of quotation marks and dashes don't. */
export function onPage(html: string, words: string): boolean {
  const text = html.replace(/<(script|style)\b[^]*?<\/\1>/gi, ' ').replace(/<\/?(?:em|i|b|strong|a|span)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10) || 32)).replace(/&(\w+);/g, entity);
  return plain(text).includes(plain(words));
}

/** What is wrong with quotes.json itself. */
export function quoteProblems(quotes: Quote[], most: number): string[] {
  const ids = quotes.map((q) => q.id);
  return quotes.flatMap((q) => [
    ...(/^V\d+$/.test(q.id) && ids.indexOf(q.id) === ids.lastIndexOf(q.id) ? [] : [`"${q.id}": number quotes V1, V2..., each once`]),
    ...(q.words?.trim() ? [] : [`${q.id} has no words`]),
    ...(count(q.words) > most ? [`${q.id} is ${count(q.words)} words, over ${most}: choose a shorter one, don't cut it`] : []),
    ...(['said', 'role'].includes(q.kind) ? [] : [`${q.id}: "kind" is said or role`]),
    ...(q.kind === 'role' && !/^As .+ in .+\d{4}/.test(q.credit ?? '') ? [`${q.id} is a line from a role: its credit starts "As <character> in <film>, <year>"`] : []),
    ...(q.kind === 'said' && !(q.speaker && q.credit?.includes(q.speaker)) ? [`${q.id}: its credit doesn't name the speaker`] : []),
    ...(q.opened === true && /^https?:/.test(q.url ?? '') && !/wikipedia\.org|wikiquote\.org|brainyquote|goodreads|azquotes|quotefancy/.test(q.url) ? [] : [`${q.id} needs a page you opened that isn't Wikipedia or a list of quotes`]),
  ]);
}

/** What is wrong with the quotes on the page. */
export function shownProblems(shown: ShownQuote[], loose: string[], known: Quote[], most: number): string[] {
  return [
    ...loose.map((t) => `"${t.slice(0, 50)}" is set as a quote outside .kit-quote, so nobody can check it`),
    ...shown.flatMap((s) => {
      const q = known.find((k) => k.id === s.id);
      if (!q) return [`"${s.words.slice(0, 50)}" (${s.id || 'no data-quote'}) isn't in quotes.json`];
      return [
        ...(plain(s.words) === plain(q.words) ? [] : [`${s.id} says "${s.words}", but the source has "${q.words}"`]),
        ...(plain(s.credit) === plain(q.credit) ? [] : [`${s.id} is credited "${s.credit}", not "${q.credit}"`]),
      ];
    }),
    ...(new Set(shown.map((s) => s.id)).size > most ? [`${new Set(shown.map((s) => s.id)).size} quotes, over ${most}`] : []),
  ];
}
