// Was this file started as a command, or only imported? Plain JavaScript, because CI runs scripts/ci with node alone.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Call with import.meta.url. Compares real paths, so it also holds when the repo is opened through a junction or symlink. */
export function isMain(url) {
  const started = process.argv[1];
  if (!started) return false;
  try {
    return realpathSync.native(started) === realpathSync.native(fileURLToPath(url));
  } catch {
    return false; // argv[1] isn't a file, such as under node --eval
  }
}
