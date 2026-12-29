// Opens each quote's page and looks for its exact words, before anybody designs with it.
//   npx tsx tools/check-quotes.ts --run <run-id>
// Found: the quote gets `checked` (the date). Not found, or the page won't open: it moves to `dropped` with the reason.
// Why: the Researcher's web tool gives it a summary of a page, so it can't be sure of the words itself.
// Exit codes: 0 done, whatever was dropped; 1 error, such as a quotes.json that isn't valid JSON.
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { runMain } from './lib/cli.ts';
import { writeJson } from './lib/files.ts';
import { onPage, readQuotes, type Quote } from './lib/quotes.ts';
import { runFolder } from './lib/run-folder.ts';

/** Only a public web address: the list was written by an agent that reads strangers' pages. */
export const isPublic = (url: string) => { try { const u = new URL(url); return u.protocol === 'https:' && !u.port && /\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|localhost|internal|test)$/i.test(u.hostname); } catch { return false; } };

/** What windows-1252 has at 0x80 to 0x9f. Node 20 reads it as Latin-1, which has control characters there; the five spaces are bytes it leaves undefined. */
const CP1252 = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ';
/** A page's text, in the encoding its header or its own first lines name. Old pages are often windows-1252, whose curly marks UTF-8 can't read. */
export function decodePage(bytes: Uint8Array, contentType: string | null): string {
  const named = /charset\s*=\s*["']?([\w-]+)/i;
  const label = (named.exec(contentType ?? '') ?? named.exec(/<meta\b[^>]*charset[^>]*>/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 4096)))?.[0] ?? ''))?.[1] ?? 'utf-8';
  let decoder: TextDecoder;
  try { decoder = new TextDecoder(label); } catch { decoder = new TextDecoder(); } // a name nobody knows
  const text = decoder.decode(bytes);
  return decoder.encoding === 'windows-1252' ? text.replace(/[\x80-\x9f]/g, (c) => CP1252[c.charCodeAt(0) - 0x80]) : text;
}

async function read(url: string): Promise<string> {
  let at = url;
  for (let hop = 0; hop < 6; hop++) {
    if (!isPublic(at)) throw new Error('not a public https address');
    const r = await fetch(at, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; quote-check/1.0)' }, signal: AbortSignal.timeout(25_000) });
    const next = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && next) { at = new URL(next, at).href; continue; }
    if (!r.ok) throw new Error(`the page answered ${r.status}`);
    return decodePage(new Uint8Array(await r.arrayBuffer()), r.headers.get('content-type'));
  }
  throw new Error('too many redirects');
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' } } });
  const runDir = runFolder(a.run);
  const file = path.join(runDir, 'quotes.json');
  const { quotes, dropped } = readQuotes(runDir);
  if (!quotes.length) { console.log('no quotes to check'); return 0; }
  const pages = new Map([...new Set(quotes.map((q) => q.url))].map((u) => [u, read(u).then((text) => ({ text, why: '' }), (e: Error) => ({ text: '', why: e.message }))]));
  const kept: Quote[] = [];
  for (const q of quotes) {
    const page = await pages.get(q.url)!;
    if (page.text && onPage(page.text, q.words)) kept.push({ ...q, checked: new Date().toISOString().slice(0, 10) });
    else dropped.push({ ...q, why: page.why || 'the page does not hold these exact words' });
  }
  writeJson(file, { quotes: kept, ...(dropped.length && { dropped }) });
  console.log(`quotes.json: ${kept.length} found word for word on their page${dropped.length ? `, ${dropped.length} dropped` : ''}`);
  for (const d of dropped) console.log(`- ${d.id}: ${d.why} (${d.url})`);
  return 0;
}

runMain(import.meta.url, () => main());
