// How the command-line tools start and end: run main only if the file was started as a command, then report how it went.
import { basename } from 'node:path';
import { isMain } from './is-main.mjs';
import { scrub } from './secrets.ts';

/** An error whose message says it all, so perf.ts and screenshot.ts show no stack trace for it. */
export function fail(msg: string): never {
  throw Object.assign(new Error(msg), { userFacing: true });
}

/** Call with import.meta.url. Prints a string main returns; a number is the exit code. An error goes to stderr as "[tool] why", and exits 1. */
export async function runMain(url: string, main: () => unknown): Promise<void> {
  if (!isMain(url)) return;
  try {
    const result = await main();
    if (typeof result === 'string') console.log(result);
    if (typeof result === 'number') process.exitCode = result;
  } catch (err) {
    console.error(`[${basename(url, '.ts')}] ${scrub((err as Error).message)}`);
    process.exitCode = 1;
  }
}

/** For perf.ts and screenshot.ts: exits at once, whatever the browser left open, and reports an error with the tool's own say and debug. */
export function runLiveMain(url: string, main: () => Promise<number>, say: (m: string) => void, debug: (m: string) => void): void {
  if (!isMain(url)) return;
  main().then((code) => process.exit(code)).catch((err) => {
    say(`error: ${err.message}`);
    if (!err.userFacing) debug(err.stack ?? '');
    process.exit(1);
  });
}
