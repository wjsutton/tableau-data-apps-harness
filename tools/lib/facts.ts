// A run's facts.json: numbers and claims about its dataset, each with what it takes to check it again.
// Contract: harness/contracts.md "facts.json".
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Ask } from './queries.ts';

export interface Fact {
  id: string; // "Q1" (quality) or "F1" (insight)
  kind: 'insight' | 'quality';
  claim: string;
  value: number | string;
  unit: string | null;
  /** A query in VDS shape that returns one cell, or with "count": "rows" as many rows as the value. null needs a script. */
  check: { fields: Record<string, unknown>[]; filters?: Record<string, unknown>[]; options?: object; count?: 'rows' } | null;
  caveat: string | null;
  script?: string; // path in the run folder, only when check can't express it
}

/** The run's Facts, or null if it has no facts.json. Throws if the file is broken. */
export function readFacts(runDir: string): Fact[] | null {
  const file = path.join(runDir, 'facts.json');
  if (!fs.existsSync(file)) return null;
  const { facts } = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(facts)) throw new Error('facts.json needs a "facts" list');
  return facts;
}

/** One Fact a line, so a change reads well in a diff. */
export function writeFacts(runDir: string, facts: Fact[]): void {
  fs.writeFileSync(path.join(runDir, 'facts.json'), `{"facts": [\n  ${facts.map((f) => JSON.stringify(f)).join(',\n  ')}\n]}\n`);
}

/** Run a Fact's check: the one cell it returns, or how many rows. No row at all is null. */
export async function runFactCheck(ask: Ask, check: NonNullable<Fact['check']>): Promise<unknown> {
  const { count, options, ...query } = check;
  const { data } = await ask(query, options);
  if (count === 'rows') return data.length;
  if (!data.length) return null;
  const cells = Object.values(data[0]);
  if (data.length > 1 || cells.length !== 1) throw new Error(`a Fact's check must return one cell, not ${data.length} rows of ${cells.length}`);
  return cells[0];
}
