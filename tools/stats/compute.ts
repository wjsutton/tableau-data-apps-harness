// Pure stats computation: usage records + phase spans -> stats.json shape (harness/contracts.md).

import { AGENTS, type AgentRole, type Collected, type UsageRecord } from './transcripts.ts';
import { loopAt, loopWindows, type PhaseSpan } from './phases.ts';

export interface Price {
  input: number; // USD per million tokens
  output: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
}

// Anthropic list prices, USD per MTok, as of 2026-12-22 (platform.claude.com/docs/en/about-claude/pricing; prompt-caching
// economics: 5m writes 1.25x input, 1h writes 2x input). API-equivalent ESTIMATE only, not a bill.
// Matched by model-id prefix, longest first; anything unmatched is priced as the current Sonnet.
export const PRICES: Record<string, Price> = {
  'claude-opus-5-6': { input: 4, output: 20, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2 }, // the Opus Critic; matches the cost Claude Code gave on 2026-12-28
  'claude-sonnet-5-6': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
  'claude-sonnet-5': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.2 },
  'claude-sonnet-4-6': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
};
export const DEFAULT_PRICE_MODEL = 'claude-sonnet-5-5';
export const ESTIMATE_NOTE = 'API-equivalent cost at list prices; an estimate, not a bill';

export function priceFor(model: string | null): Price {
  const keys = Object.keys(PRICES).sort((a, b) => b.length - a.length);
  const k = model ? keys.find((key) => model.startsWith(key)) : undefined;
  return PRICES[k ?? DEFAULT_PRICE_MODEL];
}

export function costOf(r: UsageRecord): number {
  const p = priceFor(r.model);
  return (
    (r.input * p.input + r.output * p.output + r.cacheWrite5m * p.cacheWrite5m + r.cacheWrite1h * p.cacheWrite1h + r.cacheRead * p.cacheRead) /
    1e6
  );
}

export interface TokenTotals {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number; // the two below, added up
  cache_write_5m_tokens: number;
  cache_write_1h_tokens: number;
  est_cost_usd: number;
}

export interface AgentRow extends TokenTotals {
  agent: AgentRole;
  loop: number | null;
  elapsed_s: number;
  // Not for the coordinator.
  restarts?: number; // times one of these agents was continued after it had stopped, not counting the first job of the loop
  most_turns?: number; // in one job
  max_turns?: number | null; // the limit on that, from its .claude/agents file
}

export interface Stats {
  run_id: string;
  model: string;
  model_ids: string[];
  /** Model ids each role really ran on, from the transcripts. */
  models: Partial<Record<AgentRole, string[]>>;
  estimate_note: string;
  totals: TokenTotals & { cache_hit_rate: number; elapsed_s: number };
  by_agent: AgentRow[];
  by_phase: { phase: string; loop: number | null; elapsed_s: number }[];
}

const empty = (): TokenTotals => ({ input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, cache_write_5m_tokens: 0, cache_write_1h_tokens: 0, est_cost_usd: 0 });

function add(t: TokenTotals, r: UsageRecord): void {
  t.input_tokens += r.input;
  t.output_tokens += r.output;
  t.cache_read_tokens += r.cacheRead;
  t.cache_write_tokens += r.cacheWrite5m + r.cacheWrite1h;
  t.cache_write_5m_tokens += r.cacheWrite5m;
  t.cache_write_1h_tokens += r.cacheWrite1h;
  t.est_cost_usd += costOf(r);
}

export function cacheHitRate(t: TokenTotals): number {
  const denom = t.input_tokens + t.cache_read_tokens + t.cache_write_tokens;
  return denom > 0 ? t.cache_read_tokens / denom : 0;
}

const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const secs = (ms: number) => Math.round(ms / 1000);

export function computeStats(runId: string, modelAlias: string, data: Collected, spans: PhaseSpan[], maxTurns: Record<string, number | null> = {}): Stats {
  const windows = loopWindows(spans);
  const rows = new Map<string, AgentRow>();
  const row = (agent: AgentRole, loop: number | null): AgentRow => {
    const k = `${agent}|${loop ?? ''}`;
    let r = rows.get(k);
    if (!r) rows.set(k, (r = { agent, loop, ...empty(), elapsed_s: 0 }));
    return r;
  };

  const totals = empty();
  const models = new Set<string>();
  const byRole: Partial<Record<AgentRole, string[]>> = {};
  for (const rec of data.records) {
    add(totals, rec);
    add(row(rec.agent, loopAt(rec.timestamp, windows)), rec);
    if (rec.model && !rec.model.startsWith('<')) {
      models.add(rec.model);
      // Other helper agents count as 'coordinator' for tokens, but they aren't the coordinator's model.
      if (rec.agent !== 'coordinator' || !rec.rawAgentType) {
        const used = (byRole[rec.agent] ??= []);
        if (!used.includes(rec.model)) used.push(rec.model);
      }
    }
  }

  // Elapsed per (agent, loop): per file, the span of its entries that fall in that loop; summed over files.
  for (const ft of data.times) {
    const groups = new Map<number | null, number[]>();
    for (const ts of ft.timestamps) {
      const l = loopAt(ts, windows);
      if (!groups.has(l)) groups.set(l, []);
      groups.get(l)!.push(ts);
    }
    for (const [l, list] of groups) row(ft.agent, l).elapsed_s += secs(list.at(-1)! - list[0]);
  }

  for (const ft of data.times) {
    const seen = new Set<number | null>();
    for (const job of ft.jobs) {
      const l = loopAt(job.start, windows);
      const r = row(ft.agent, l);
      r.restarts = (r.restarts ?? 0) + (seen.has(l) ? 1 : 0);
      r.most_turns = Math.max(r.most_turns ?? 0, job.turns);
      r.max_turns = maxTurns[ft.agent] ?? null;
      seen.add(l);
    }
  }

  const byPhase = new Map<string, { phase: string; loop: number | null; elapsed_s: number }>();
  for (const s of spans) {
    const k = `${s.phase}|${s.loop ?? ''}`;
    const cur = byPhase.get(k) ?? { phase: s.phase, loop: s.loop, elapsed_s: 0 };
    cur.elapsed_s += secs(s.end - s.start);
    byPhase.set(k, cur);
  }

  const mt = data.mainTimes;
  const by_agent = [...rows.values()]
    .map((r) => ({ ...r, est_cost_usd: round(r.est_cost_usd, 4) }))
    .sort((a, b) => AGENTS.indexOf(a.agent) - AGENTS.indexOf(b.agent) || (a.loop ?? -1) - (b.loop ?? -1));

  return {
    run_id: runId,
    model: modelAlias,
    model_ids: [...models].sort(),
    models: byRole,
    estimate_note: ESTIMATE_NOTE,
    totals: {
      ...totals,
      est_cost_usd: round(totals.est_cost_usd, 4),
      cache_hit_rate: round(cacheHitRate(totals), 4),
      elapsed_s: mt.length ? secs(mt[mt.length - 1] - mt[0]) : 0,
    },
    by_agent,
    by_phase: [...byPhase.values()], // in order of first start
  };
}
