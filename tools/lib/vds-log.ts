// Counts the VizQL Data Service (VDS) queries a live page load makes, because they count towards Tableau's hourly
// limit. Each queryAsync makes exactly one query-datasource POST. Contract: harness/contracts.md "stats.json".
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { BrowserContext, Page } from 'playwright';

export interface VdsEntry {
  tool: string;
  loop: string | null; // "01" or "final"
  queries: number;
  finished?: boolean; // screenshot.ts only, with app_hash: lib/live-tests.ts
  app_hash?: string | null;
}

const logFile = (runDir: string) => path.join(runDir, 'vds-queries.jsonl');

/** Call onQuery for each VDS query sent from any frame. Call it before opening the page, or the first ones are missed. */
export function countVds(target: Page | BrowserContext, onQuery: () => void): void {
  // Page and BrowserContext each have their own overloads of on(), which TypeScript can't call through a union.
  (target as BrowserContext).on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.endsWith('/vizql-data-service/query-datasource')) onQuery();
  });
}

/** Add one line to the run's vds-queries.jsonl. Nothing is written for 0 queries, unless it was a finished test. */
export function recordVds(runDir: string, { tool, loop, queries, ...test }: VdsEntry): void {
  if (!queries && !test.finished) return;
  fs.appendFileSync(logFile(runDir), JSON.stringify({ at: new Date().toISOString(), tool, loop, queries, ...test }) + '\n');
}

/** Totals per tool and loop, or null if nothing was recorded: "not measured" must not read as 0. */
export function readVds(runDir: string): { total: number; by_tool: VdsEntry[] } | null {
  if (!fs.existsSync(logFile(runDir))) return null;
  const rows = new Map<string, VdsEntry>();
  for (const line of fs.readFileSync(logFile(runDir), 'utf8').split('\n')) {
    let e: any;
    try {
      e = JSON.parse(line);
    } catch {
      continue; // blank, or cut short when a run was killed
    }
    if (typeof e?.tool !== 'string' || !Number.isInteger(e.queries)) continue;
    const loop: string | null = e.loop ?? null;
    const key = JSON.stringify([e.tool, loop]);
    const row = rows.get(key) ?? { tool: e.tool, loop, queries: 0 };
    row.queries += e.queries;
    rows.set(key, row);
  }
  const by_tool = [...rows.values()];
  return by_tool.length ? { total: by_tool.reduce((n, r) => n + r.queries, 0), by_tool } : null;
}
