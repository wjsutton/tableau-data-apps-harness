// Records that the Builder ran the humanizer over the app's words, and which words they were. The Builder runs it straight after
// each humanizer pass; tools/tested-check.ts fails a loop whose tested app has words the last record doesn't.
//   npx tsx tools/humanized.ts --run <run-id> [--loop <NN>]
// Writes tmp/loop-NN/humanized.json: {loop, at, words_hash, words}. The loop is the last `START build NN` in phases.log.
// What it proves: no visible words changed after the last recorded pass. Not that the pass was any good, nor that one ran
// at all before the record: the Builder could run this alone. lib/app-words.ts says which words count.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { appWords, wordsHash } from './lib/app-words.ts';
import { fail, runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { readText } from './lib/files.ts';
import { runFolder } from './lib/run-folder.ts';

const FILE = 'humanized.json';

/** When `START build NN` was last written to phases.log, or null. With no loop, the last build loop and its start. */
export function buildStart(runDir: string, loop?: string): { loop: string; at: Date } | null {
  const lines = (readText(path.join(runDir, 'phases.log')) ?? '').split(/\r?\n/);
  const found = lines.map((l) => /^(\S+) START build (\d\d)\s*$/.exec(l)).filter((m) => m && (!loop || m[2] === loop)).at(-1);
  return found ? { loop: found[2], at: new Date(found[1]) } : null;
}

/** Why the words in tmp/loop-NN/app/ weren't humanized, or null if the last pass saw these exact words. */
export function unhumanized(runDir: string, loop: string): string | null {
  const record = readText(path.join(runDir, 'tmp', `loop-${loop}`, FILE));
  if (!record) return `no humanizer pass was recorded in loop ${loop}: run the humanizer over the app's words, then tools/humanized.ts`;
  const { at, words_hash, words = [] } = JSON.parse(record) as { at: string; words_hash: string; words?: string[] };
  const now = appWords(contentDir(path.join(runDir, 'tmp', `loop-${loop}`)));
  if (wordsHash(now) === words_hash) return null;
  const seen = new Set(words);
  const fresh = now.filter((w) => !seen.has(w));
  const show = fresh.slice(0, 5).map((w) => `"${w.length > 80 ? `${w.slice(0, 80)}...` : w}"`).join('; ');
  return `the app's words changed after the last humanizer pass (${at})${fresh.length ? `. ${fresh.length} line(s) it never saw, such as ${show}` : ', lines were taken out'}`;
}

runMain(import.meta.url, () => {
  const { values: a } = parseArgs({ options: { run: { type: 'string' }, loop: { type: 'string' } } });
  const runDir = runFolder(a.run);
  if (a.loop !== undefined && !/^\d\d$/.test(a.loop)) fail('--loop is two digits, such as 01');
  const loop = a.loop ?? buildStart(runDir)?.loop;
  if (!loop) fail('phases.log has no START build NN: record a pass during a build loop');
  const words = appWords(contentDir(runDir));
  const dir = path.join(runDir, 'tmp', `loop-${loop}`);
  fs.mkdirSync(dir, { recursive: true });
  const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  fs.writeFileSync(path.join(dir, FILE), `${JSON.stringify({ loop, at, words_hash: wordsHash(words), words }, null, 2)}\n`);
  return `recorded a humanizer pass over ${words.length} lines of the app's words in tmp/loop-${loop}/${FILE}. Change a word after this? Humanize it, then run this again.`;
});
