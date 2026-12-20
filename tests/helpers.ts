// What more than one test file needs: folders, a browser, and running the harness's tools, hooks and Python scripts.
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { after, before } from 'node:test';
import type { Browser } from 'playwright';

const made: string[] = [];
process.on('exit', () => {
  for (const dir of made) {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    } catch { /* Windows still holds a file: leave it to the temp folder's own clean-up */ }
  }
});

/** A new folder, deleted when the test file ends. */
export function tmpDir(prefix = 'harness-test-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

/** One browser for a whole test file. Call at the top of the file, and the result inside a test. */
export function useBrowser(): () => Browser {
  let browser: Browser;
  before(async () => { browser = await (await import('playwright')).chromium.launch(); }); // loaded here, because most files need no browser
  after(() => browser.close());
  return () => browser;
}

/** Runs tools/<name> as a command, in cwd. */
export const runTool = (name: string, args: string[], { cwd, ...options }: { cwd?: string; env?: NodeJS.ProcessEnv; input?: string } = {}) =>
  spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), path.resolve('tools', name), ...args], { cwd, ...options, encoding: 'utf8' });

/** Runs a command without waiting for it, so that a test can run its cases side by side. */
export const start = (command: string, args: string[], { input = '', ...options }: { input?: string; cwd?: string; env?: NodeJS.ProcessEnv } = {}) =>
  new Promise<{ status: number | null; stdout: string; stderr: string }>((done) => {
    const child = execFile(command, args, options, (_, stdout, stderr) => done({ status: child.exitCode, stdout, stderr }));
    child.stdin!.on('error', () => {}).end(input); // a command that ignores its input may close it first
  });

/** Runs .claude/hooks/<name>.mjs for the repo at root. A string is sent as it is. */
export const runHook = (name: string, root: string, input: object | string, env: NodeJS.ProcessEnv = {}) =>
  spawnSync(process.execPath, [`.claude/hooks/${name}.mjs`], { input: typeof input === 'string' ? input : JSON.stringify(input), env: { ...process.env, CLAUDE_PROJECT_DIR: root, ...env }, encoding: 'utf8' });

/** Why a PreToolUse hook refused the call, or null if it didn't. */
export function denial({ status, stdout, stderr }: { status: number | null; stdout: string; stderr: string }): string | null {
  assert.equal(status, 0, stderr);
  if (!stdout) return null;
  const { permissionDecision, permissionDecisionReason } = JSON.parse(stdout).hookSpecificOutput;
  assert.equal(permissionDecision, 'deny');
  return permissionDecisionReason;
}

/** Runs a Python script that must work, and returns what it printed. */
export function python(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync('python3', ['-B', '-X', 'utf8', ...args], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  return stdout;
}

/** For a test's `skip`: why tests on a real extract can't run here, or false. Call it once per file. */
export const noHyper = () => (spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false);

const MARATHON = 'tests/fixtures/hyper-parity/splits.csv';
let marathon = '';

/** Packages a CSV as an extract at `to`. The marathon's is made once per test file, then copied. */
export function makeTdsx(to = path.join(tmpDir('tdsx-'), 'data.tdsx'), csv = MARATHON): string {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (csv !== MARATHON) python('tools/make_tdsx.py', csv, to);
  else {
    if (!marathon) python('tools/make_tdsx.py', csv, (marathon = path.join(tmpDir('tdsx-'), 'splits.tdsx')));
    fs.copyFileSync(marathon, to);
  }
  return to;
}

/** Packages an unpacked app as a .twbx with Tableau's own script. */
export const packTwbx = (app: string, twbx: string) => python('vendor/tableau-data-app/scripts/package_twbx.py', app, twbx);

export interface AsstOpts {
  id: string;
  ts: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWrite1h?: number;
  model?: string;
  content?: unknown[];
}

/** One assistant JSONL line shaped like a Claude Code transcript entry. */
export function asst(o: AsstOpts): string {
  return JSON.stringify({
    type: 'assistant',
    timestamp: o.ts,
    sessionId: 'sess-1',
    uuid: `u-${o.id}-${o.output ?? 0}`,
    message: {
      model: o.model ?? 'claude-sonnet-5-5',
      id: o.id,
      role: 'assistant',
      content: o.content ?? [{ type: 'text', text: 'hi' }],
      usage: {
        input_tokens: o.input ?? 0,
        output_tokens: o.output ?? 0,
        cache_read_input_tokens: o.cacheRead ?? 0,
        cache_creation_input_tokens: o.cacheWrite ?? 0,
        cache_creation: { ephemeral_5m_input_tokens: (o.cacheWrite ?? 0) - (o.cacheWrite1h ?? 0), ephemeral_1h_input_tokens: o.cacheWrite1h ?? 0 },
      },
    },
  });
}

export function userLine(ts: string, text = 'go'): string {
  return JSON.stringify({ type: 'user', timestamp: ts, sessionId: 'sess-1', message: { role: 'user', content: text } });
}

export function agentCall(ts: string, toolUseId: string, subagentType: string): string {
  return asst({ id: `msg-call-${toolUseId}`, ts, input: 1, output: 1, content: [{ type: 'tool_use', id: toolUseId, name: 'Agent', input: { subagent_type: subagentType, prompt: 'x' } }] });
}

/**
 * Write a fake session: <dir>/sess-1.jsonl and <dir>/sess-1/subagents/agent-<x>.jsonl (+ .meta.json).
 * Returns the main transcript path.
 */
export function writeSession(dir: string, main: string[], subagents: { id: string; meta?: object; lines: string[] }[]): string {
  const mainPath = path.join(dir, 'sess-1.jsonl');
  fs.writeFileSync(mainPath, main.join('\n') + '\n');
  const subDir = path.join(dir, 'sess-1', 'subagents');
  fs.mkdirSync(subDir, { recursive: true });
  for (const s of subagents) {
    fs.writeFileSync(path.join(subDir, `agent-${s.id}.jsonl`), s.lines.join('\n') + '\n');
    if (s.meta) fs.writeFileSync(path.join(subDir, `agent-${s.id}.meta.json`), JSON.stringify(s.meta));
  }
  return mainPath;
}
