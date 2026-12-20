// A run's Data card, data/card.json: where a data file came from, what one row is, and which numbers may be added up.
// tools/clean_csv.py drafts it and the Story Detective completes it. Contract: harness/contracts.md "Data card".
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { HyperTable } from './hyper-query.ts';

/** stock: a count at one moment. flow: a count over a period. rate: a share, ratio or average, which never adds up. */
export type Kind = 'stock' | 'flow' | 'rate';

export interface Card {
  source: { status: 'supplied' | 'identified' | 'unknown'; url?: string; publisher?: string; licence?: string; credit?: string };
  changes: string[]; // what cleaning did
  notes?: string[]; // lines found above and below the table
  grain: string[]; // the fields that name one row
  time?: { field: string; forecast_from?: number | string; flag?: { field: string; value: string } };
  /** Rows that are totals of other rows. adds_up: the values of `field` that each add up to `total`, or "rest" if all the others together do. */
  levels?: { field: string; total: string; adds_up: string[] | 'rest' };
  measures: Record<string, { kind: Kind | null; unit: string | null }>; // null: not settled yet
  avoid?: Record<string, string>; // words the app must not use, and what to say
}

/** The run's card, or null if it has none (a remake, or a run from before cards). Throws if the file is broken. */
export function readCard(runDir: string): Card | null {
  const file = path.join(runDir, 'data', 'card.json');
  if (!fs.existsSync(file)) return null;
  let card: any;
  try {
    card = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`data/card.json is not valid JSON: ${(err as Error).message}`);
  }
  if (!card?.source || !card.measures || typeof card.measures !== 'object' || !Array.isArray(card.grain)) throw new Error('data/card.json needs "source", "grain" and "measures"');
  return card;
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/** What is still missing or wrong in a card, one line each. */
export function cardIssues(card: Card, columns: HyperTable['columns']): string[] {
  const issues: string[] = [];
  const { source, grain, time, levels, measures, avoid } = card;
  const fields = [...grain, ...Object.keys(measures), ...(time ? [time.field, ...(time.flag ? [time.flag.field] : [])] : []), ...(levels ? [levels.field] : [])];
  const unknown = [...new Set(fields)].filter((f) => !columns.some((c) => c.name === f));
  if (unknown.length) issues.push(`the data has no column ${unknown.map((f) => `"${f}"`).join(', ')}`);

  if (!['supplied', 'identified', 'unknown'].includes(source.status)) issues.push(`source.status is "${source.status}", not supplied, identified or unknown`);
  else if (source.status !== 'unknown' && !isText(source.credit)) issues.push(`source.status is "${source.status}", so it needs a "credit" line for the app`);
  if (!grain.length) issues.push('"grain" is empty: name the fields that name one row');
  for (const [name, m] of Object.entries(measures)) {
    if (!['stock', 'flow', 'rate'].includes(m?.kind as string)) issues.push(`"${name}" has no kind: stock, flow or rate`);
    if (!isText(m?.unit)) issues.push(`"${name}" has no unit`);
  }
  if (levels && !isText(levels.total)) issues.push('levels has no "total"');
  if (levels && levels.adds_up !== 'rest' && !(Array.isArray(levels.adds_up) && levels.adds_up.every(isText))) issues.push('levels.adds_up is not a list of values, or "rest"');
  if (avoid !== undefined && !(typeof avoid === 'object' && avoid && !Array.isArray(avoid) && Object.entries(avoid).every((pair) => pair.every(isText)))) issues.push('"avoid" is not an object of words, each with what to say instead');
  return issues.map((i) => `- data/card.json: ${i}`);
}
