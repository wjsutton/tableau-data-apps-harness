// Which app each live test looked at, and how many tests a loop has left. A live test is one run of tools/screenshot.ts on
// the published app; it writes its line in vds-queries.jsonl, and log-publish.mjs writes publishes.jsonl.
// Contract: harness/contracts.md "Live tests".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const CONFIG = fileURLToPath(new URL('../../harness/config.yaml', import.meta.url));

export interface Publish {
  at: string;
  loop: string | null;
  workbook: string | null;
  app_hash: string | null;
}

export interface LiveTest {
  at: string;
  finished: boolean; // it got to the end: a failed check is a finish, an error or a blank app isn't
  app_hash: string | null; // of the app that was live when it started
}

/** Objects of a .jsonl file, without its blank and broken lines. */
export const readLines = (file: string): any[] =>
  fs.existsSync(file)
    ? fs.readFileSync(file, 'utf8').split('\n').flatMap((line) => {
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      })
    : [];

/** The run's last publish, of any loop: the app that is live now. */
export const lastPublish = (runDir: string): Publish | null => readLines(path.join(runDir, 'publishes.jsonl')).at(-1) ?? null;

export const liveTests = (runDir: string, loop: string): LiveTest[] =>
  readLines(path.join(runDir, 'vds-queries.jsonl')).filter((e) => e?.tool === 'screenshot' && e.loop === loop && typeof e.finished === 'boolean');

export const testAttempts = (): number => parse(fs.readFileSync(CONFIG, 'utf8')).test_attempts;

/** Has the loop used its live tests? Then its work is the app the last one looked at. */
export const testsUsed = (runDir: string, loop: string): boolean => liveTests(runDir, loop).filter((t) => t.finished).length >= testAttempts();

/** Why this app can't be a loop's work any more, or null if it can: it would go to the Critic untested. */
export function tooLate(runDir: string, loop: string, hash: () => string): string | null {
  if (!testsUsed(runDir, loop)) return null;
  const tested = liveTests(runDir, loop).at(-1)!.app_hash;
  if (!tested || tested === hash()) return null; // not known: don't stop the best loop being published again
  return `loop ${loop} has used its ${testAttempts()} live tests, and this isn't the app the last one looked at. Publish nothing more in this loop: keep the change for the next one, and reply READY FOR CRITIC`;
}
