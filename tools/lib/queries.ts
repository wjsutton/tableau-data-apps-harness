// The app's queries.json: every query the app runs, by name. Contract: harness/contracts.md "queries.json".
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface Expect {
  uniqueKey?: string[]; // columns as the result names them
  minRows?: number;
  maxRows?: number;
  rowsEqualDistinct?: string;
  controlTotals?: string[]; // field captions
  maxNullRate?: number; // 0 to 1, for every column
  allowDisaggregate?: string; // the reason
  allowMixed?: string; // why it may add up what the Data card says doesn't add up
}

export interface Options {
  disaggregate?: boolean;
  rowLimit?: number;
}

export interface AppQuery {
  name: string;
  fields: Record<string, unknown>[];
  filters?: Record<string, unknown>[];
  options?: Options;
  expect?: Expect;
}

export interface QueriesFile {
  datasource: { luid: string; name: string; dimensions?: string[] }; // dimensions: number fields used as categories
  queries: AppQuery[];
}

/** The same two arguments and answer as queryAsync. */
export type Ask = (query: unknown, options?: unknown) => Promise<{ data: Record<string, unknown>[] }>;

/** What is sent to Tableau: no name, options or expect. */
export const queryOf = (q: AppQuery) => ({ fields: q.fields, ...(q.filters && { filters: q.filters }) });

/** Changes when anything that could change the answer, or what is expected of it, changes. */
export const queryHash = (q: AppQuery) => createHash('sha256').update(JSON.stringify([queryOf(q), q.options ?? {}, q.expect ?? {}])).digest('hex').slice(0, 16);

const skipped = (name: string) => name.startsWith('.') || name === '__MACOSX'; // package_twbx.py leaves these out too

/** One hash for everything the app ships: the files under content/. tools/lib/twbx-hash.ts gives the same one for a .twbx. */
export function appHash(content: string): string {
  const files: [string, Buffer][] = [];
  const walk = (rel: string) => {
    for (const e of fs.readdirSync(path.join(content, rel), { withFileTypes: true })) {
      if (skipped(e.name)) continue;
      const at = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(at);
      else files.push([at, fs.readFileSync(path.join(content, at))]);
    }
  };
  walk('');
  return hashFiles(files);
}

export function hashFiles(files: [string, Buffer][]): string {
  const h = createHash('sha256');
  for (const [name, body] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) h.update(`${name}\0${body.length}\0`).update(body);
  return h.digest('hex');
}
