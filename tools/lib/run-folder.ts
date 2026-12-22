// Finds a run's folder, and reads which run is in progress and which sessions built it.
import * as path from 'node:path';
import { fail } from './cli.ts';
import { readText } from './files.ts';

export const RUN_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** The folder of the run that --run names. */
export function runFolder(run: string | undefined, root = process.cwd()): string {
  if (!run || !RUN_ID_RE.test(run)) fail('--run <run-id> is required');
  return path.join(root, 'runs', run);
}

/** The ID in runs/.current, or null if no run is in progress. */
export function readCurrentRun(repoRoot: string): string | null {
  const id = readText(path.join(repoRoot, 'runs', '.current'))?.trim();
  return id && RUN_ID_RE.test(id) ? id : null;
}

/** Sessions the build ran in (written by tools/run.ts), or null for a run from before sessions.txt. */
export function readSessions(runDir: string): string[] | null {
  return readText(path.join(runDir, 'sessions.txt'))?.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) ?? null;
}
