// Shared by the two Data Gate hooks: is this session part of a build, and run one of the harness's tools for it.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const read = (...p) => (existsSync(join(root, ...p)) ? readFileSync(join(root, ...p), 'utf8') : '');

/** The hook's JSON, from stdin. */
export const readInput = () => JSON.parse(readFileSync(0, 'utf8'));

/** The run in progress if this session is in its sessions.txt (subagents share the session's ID), otherwise ''. */
export function buildRun(sessionId) {
  const run = read('runs', '.current').trim();
  return run && read('runs', run, 'sessions.txt').split(/\r?\n/).includes(sessionId) ? run : '';
}

/** Run tools/<name>. It gives up before the hook's own 60 s timeout, because a hook that times out blocks nothing. */
export function runTool(name, ...args) {
  const script = fileURLToPath(new URL(`../../tools/${name}`, import.meta.url));
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), script, ...args], { cwd: root, encoding: 'utf8', timeout: 45_000 });
  return { status, said: (stdout ?? '').trim(), error: (stderr ?? '').trim() };
}
