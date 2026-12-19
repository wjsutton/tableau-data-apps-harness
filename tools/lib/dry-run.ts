// Data Gate tier 3: asks each query in queries.json for real, with its own options, and checks the rows against its "expect".
// `ask` is Hyper by default (HyperEngine.query), or Tableau. Messages never hold data rows or stack traces (PRD D9).
import { CannotTranslate } from './hyper-query.ts';

export interface Expect {
  uniqueKey?: string[]; // columns as the result names them
  minRows?: number;
  maxRows?: number;
  rowsEqualDistinct?: string;
  controlTotals?: string[]; // tier 4
  maxNullRate?: number; // 0 to 1, for every column
  allowDisaggregate?: string; // the reason; tiers 1 and 2, and dataLayer.js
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
  datasource: { luid: string; name: string };
  queries: AppQuery[];
}

export type Ask = (query: unknown, options?: unknown) => Promise<{ data: Record<string, unknown>[] }>;

export interface Issue {
  query: string;
  problem: string;
  fix: string; // neither ends in a full stop: formatIssues adds them
}

type Found = Omit<Issue, 'query'>;
type Row = Record<string, unknown>;
const MAX_LINES = 10;

export async function dryRun(queries: AppQuery[], ask: Ask): Promise<Issue[]> {
  const issues: Issue[] = [];
  for (const q of queries) {
    const found = await ask({ fields: q.fields, ...(q.filters && { filters: q.filters }) }, q.options)
      .then(({ data }) => checkRows(data, q), (err: Error) => [refusal(err)]);
    issues.push(...found.map((f) => ({ query: q.name, ...f })));
  }
  return issues;
}

function refusal(err: Error): Found {
  const reason = err.message.split('\n')[0].trim().replace(/\.$/, '');
  // The query may be fine: the caller had nowhere else to ask.
  if (err instanceof CannotTranslate) return { problem: reason, fix: 'Check it against Tableau: run local-app.ts with --datasource <LUID>' };
  return { problem: `the query is refused: ${reason}`, fix: 'Correct what the message names' };
}

function checkRows(rows: Row[], { expect = {}, options = {} }: AppQuery): Found[] {
  if (!rows.length) return expect.minRows === 0 ? [] : [{ problem: 'no rows came back', fix: 'Check the filters, or set minRows to 0 if no rows is a fair answer' }];
  const columns = Object.keys(rows[0]);
  const keys = [expect.uniqueKey ?? [], expect.rowsEqualDistinct ? [expect.rowsEqualDistinct] : []].filter((k) => k.length);
  const missing = [...new Set(keys.flat())].filter((c) => !columns.includes(c));
  const found: Found[] = [];
  if (missing.length) found.push({ problem: `the result lacks ${list(missing)}, which expect names; it has ${columns.join(', ')}`, fix: 'Use a column name from the result' });

  // Repeated keys, too many rows and a full rowLimit usually share a cause, so they make one issue.
  const { minRows = 0, maxRows = Infinity } = expect;
  const tooMany = rows.length > maxRows;
  const tooFew = rows.length < minRows;
  const full = rows.length === options.rowLimit;
  const repeat = keys.filter((k) => k.every((c) => columns.includes(c))).map((k) => repeats(rows, k)).find(Boolean);
  if (tooMany || full || repeat) {
    const problem = [
      `${rows.length} rows${tooMany ? `, expected at most ${maxRows}` : full && tooFew ? `, expected at least ${minRows}` : ''}`,
      ...(repeat ? [repeat] : []),
      ...(full ? ['that is the rowLimit, so rows may be missing'] : []),
    ].join('; ');
    const fix = options.disaggregate && (tooMany || repeat) ? 'disaggregate:true returns one row per record. Remove it, or aggregate'
      : repeat ? 'Remove the field that splits the rows, or correct expect if the rows are meant to repeat'
        : tooMany ? 'Aggregate or filter, or raise maxRows if the chart needs every row'
          : 'Raise rowLimit above the rows you expect, or remove it';
    found.push({ problem, fix });
  }
  if (tooFew && !full) found.push({ problem: `${rows.length} rows, expected at least ${minRows}`, fix: 'Check the filters, or correct minRows' });

  const { maxNullRate = 1 } = expect;
  const nulls = columns.map((c) => ({ c, n: rows.filter((r) => r[c] == null).length })).filter(({ n }) => n / rows.length > maxNullRate);
  if (nulls.length) {
    const counts = nulls.map(({ c, n }) => `"${c}" (${n} of ${rows.length} rows)`).join(', ');
    found.push({ problem: `nulls in ${counts}, expected at most ${+(maxNullRate * 100).toFixed(2)}%`, fix: 'Filter the nulls out, or raise maxNullRate if the app shows them as missing' });
  }
  return found;
}

/** How a key repeats, or undefined if every row has its own. */
function repeats(rows: Row[], key: string[]): string | undefined {
  const distinct = new Set(rows.map((r) => JSON.stringify(key.map((c) => r[c] ?? null)))).size;
  if (distinct === rows.length) return undefined;
  const noun = key.length === 1 ? key[0] : 'combination';
  const times = rows.length / distinct;
  const extra = rows.length - distinct;
  return `${distinct} distinct ${list(key, ' + ')} ${key.length === 1 ? 'values' : 'combinations'}, so ${times >= 1.1 ? `each ${noun} repeats about ${times.toFixed(1)}x` : `${extra} of the rows ${extra === 1 ? 'repeats' : 'repeat'} an earlier ${noun}`}`;
}

const list = (names: string[], join = ', ') => names.map((n) => `"${n}"`).join(join);

export function formatIssues(issues: Issue[], tier: 3): string {
  return [
    `FAIL tier=${tier} (dry run): ${issues.length} issue${issues.length === 1 ? '' : 's'}`,
    ...issues.slice(0, MAX_LINES).map((i) => `- ${i.query}: ${i.problem}. ${i.fix}.`),
    ...(issues.length > MAX_LINES ? [`...and ${issues.length - MAX_LINES} more`] : []),
    'Fix queries.json and save. Chart work waits until this passes.',
  ].join('\n');
}
