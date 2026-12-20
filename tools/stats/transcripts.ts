// Parse Claude Code transcript JSONL files (main session + subagents) into usage records.
//
// Layout (Claude Code, 2026): ~/.claude/projects/<project>/<sessionId>.jsonl is the main transcript;
// subagents live in <sessionId>/subagents/agent-<agentId>.jsonl with a sibling agent-<agentId>.meta.json
// ({"agentType": "...", "toolUseId": "...", ...}). One API response is often split over several JSONL
// lines (one per content block) that all repeat the same message.id and usage, so we dedupe on message.id.

import * as fs from 'node:fs';
import * as path from 'node:path';

export type AgentRole = 'coordinator' | 'scout' | 'researcher' | 'detective' | 'builder' | 'critic';

export interface UsageRecord {
  messageId: string;
  agent: AgentRole;
  rawAgentType: string | null;
  file: string;
  model: string | null;
  timestamp: number | null; // epoch ms
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
}

export interface FileTimes {
  file: string;
  agent: AgentRole;
  timestamps: number[]; // every entry with a timestamp, epoch ms, sorted
  /** A subagent's jobs: its start, then each time the coordinator continued it. Empty for the main session. */
  jobs: { start: number; turns: number }[];
}

export interface ParsedTranscript {
  records: UsageRecord[];
  times: FileTimes;
  /** Agent/Task tool_use id -> subagent_type, from the main transcript. */
  agentToolUses: Map<string, string>;
  sessionId: string | null;
}

export function normalizeAgent(type: string | null | undefined): AgentRole {
  const t = (type ?? '').toLowerCase();
  if (t.includes('scout')) return 'scout'; // only in runs from before the Scout was merged into the Builder
  if (t.includes('researcher')) return 'researcher';
  if (t.includes('detective')) return 'detective';
  if (t.includes('builder')) return 'builder';
  if (t.includes('critic')) return 'critic';
  return 'coordinator'; // the main session, and any other helper agent it spawned
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function parseTs(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const ms = Date.parse(v);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Parse one transcript's text. `defaultType` is the agent type for the whole file (null for the main
 * session). Bad lines are skipped, never thrown.
 */
export function parseTranscriptText(text: string, file: string, defaultType: string | null): ParsedTranscript {
  const byId = new Map<string, UsageRecord>();
  const timestamps: number[] = [];
  const agentToolUses = new Map<string, string>();
  let sessionId: string | null = null;
  const jobs: { start: number; ids: Set<string> }[] = [];

  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let e: any;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (!e || typeof e !== 'object') continue;
    if (!sessionId && typeof e.sessionId === 'string') sessionId = e.sessionId;
    const ts = parseTs(e.timestamp);
    if (ts !== null && e.type !== 'attachment') timestamps.push(ts); // a subagent's copies of the main session's attachments keep their old times

    const msg = e.message;
    if (!msg || typeof msg !== 'object') continue;
    // A message from the coordinator starts a new job, which gets its own maxTurns. One API response is one turn.
    if (defaultType && ts !== null && (!jobs.length || (e.type === 'user' && e.origin?.kind === 'coordinator'))) jobs.push({ start: ts, ids: new Set() });

    // Record which subagent type each Agent/Task tool call started (main transcript).
    if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block?.type === 'tool_use' && (block.name === 'Agent' || block.name === 'Task') && typeof block.id === 'string') {
          const st = block.input?.subagent_type ?? block.input?.name;
          if (typeof st === 'string') agentToolUses.set(block.id, st);
        }
      }
    }

    if (e.type !== 'assistant' || !msg.usage) continue;
    const u = msg.usage;
    const id: string = typeof msg.id === 'string' ? msg.id : typeof e.uuid === 'string' ? e.uuid : `${file}:${timestamps.length}`;
    // Sidechain entries inline in a main transcript (older layout) carry their own agent attribution.
    const type: string | null =
      defaultType ?? (e.isSidechain && typeof e.attributionAgent === 'string' ? e.attributionAgent : null);
    const cacheWrite = num(u.cache_creation_input_tokens);
    const w1h = num(u.cache_creation?.ephemeral_1h_input_tokens);
    jobs.at(-1)?.ids.add(id);
    const rec: UsageRecord = {
      messageId: id,
      agent: normalizeAgent(type),
      rawAgentType: type,
      file,
      model: typeof msg.model === 'string' ? msg.model : null,
      timestamp: ts,
      input: num(u.input_tokens),
      output: num(u.output_tokens),
      cacheRead: num(u.cache_read_input_tokens),
      cacheWrite1h: Math.min(w1h, cacheWrite),
      cacheWrite5m: Math.max(0, cacheWrite - w1h),
    };
    const prev = byId.get(id);
    // Streamed chunks repeat usage; the latest/largest output count is the final one.
    if (!prev || rec.output >= prev.output) {
      if (prev && prev.timestamp !== null && (rec.timestamp === null || prev.timestamp < rec.timestamp)) {
        rec.timestamp = prev.timestamp; // keep the time the response started
      }
      byId.set(id, rec);
    }
  }

  timestamps.sort((a, b) => a - b);
  return {
    records: [...byId.values()],
    times: { file, agent: normalizeAgent(defaultType), timestamps, jobs: jobs.map((j) => ({ start: j.start, turns: j.ids.size })) },
    agentToolUses,
    sessionId,
  };
}

export interface SessionFiles {
  main: string;
  subagents: { file: string; meta: string | null }[];
}

/** Find the subagent transcripts that sit beside a main transcript: <dir>/<sessionId>/subagents/*.jsonl */
export function findSessionFiles(mainTranscript: string): SessionFiles {
  const dir = path.dirname(mainTranscript);
  const base = path.basename(mainTranscript, '.jsonl');
  const subDir = path.join(dir, base, 'subagents');
  const subagents: SessionFiles['subagents'] = [];
  if (fs.existsSync(subDir)) {
    for (const name of fs.readdirSync(subDir).sort()) {
      if (!name.endsWith('.jsonl')) continue;
      const meta = path.join(subDir, name.replace(/\.jsonl$/, '.meta.json'));
      subagents.push({ file: path.join(subDir, name), meta: fs.existsSync(meta) ? meta : null });
    }
  }
  return { main: mainTranscript, subagents };
}

function readMeta(metaPath: string | null): { agentType?: string; toolUseId?: string } {
  if (!metaPath) return {};
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {
    return {};
  }
}

export interface Collected {
  records: UsageRecord[];
  times: FileTimes[];
  mainTimes: number[];
}

/**
 * Parse a set of sessions (main transcript + its subagents each). Records are deduped across all
 * files by message id, so re-copied or resumed transcripts are not double counted.
 */
export function collectSessions(sessions: SessionFiles[], log: (m: string) => void = () => {}): Collected {
  const byId = new Map<string, UsageRecord>();
  const times: FileTimes[] = [];
  const mainTimes: number[] = [];

  for (const s of sessions) {
    let mainParsed: ParsedTranscript | null = null;
    try {
      mainParsed = parseTranscriptText(fs.readFileSync(s.main, 'utf8'), s.main, null);
    } catch (err) {
      log(`could not read ${s.main}: ${(err as Error).message}`);
    }
    if (mainParsed) {
      mainParsed.records.forEach((r) => byId.set(r.messageId, r));
      times.push(mainParsed.times);
      mainTimes.push(...mainParsed.times.timestamps);
    }
    for (const sub of s.subagents) {
      const meta = readMeta(sub.meta);
      const type =
        meta.agentType ?? (meta.toolUseId ? mainParsed?.agentToolUses.get(meta.toolUseId) : undefined) ?? 'unknown-subagent';
      try {
        const p = parseTranscriptText(fs.readFileSync(sub.file, 'utf8'), sub.file, type);
        p.records.forEach((r) => byId.set(r.messageId, r));
        times.push(p.times);
      } catch (err) {
        log(`could not read ${sub.file}: ${(err as Error).message}`);
      }
    }
  }
  mainTimes.sort((a, b) => a - b);
  return { records: [...byId.values()], times, mainTimes };
}
