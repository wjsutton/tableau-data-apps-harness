import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

export function tmpDir(prefix = 'harness-test-'): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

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
