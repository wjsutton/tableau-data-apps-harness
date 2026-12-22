// Data Gate tier 3: asks each query in queries.json for real, with its own options, and checks the rows against its "expect".
// `ask` is Hyper by default (HyperEngine.query), or Tableau. Messages never hold data rows or stack traces (PRD D9).
import { CannotTranslate } from './hyper-query.ts';
import { queryOf, type AppQuery, type Ask } from './queries.ts';

export interface Issue {
  query: string; // or the file, when no query is at fault
  problem: string;
  fix: string; // neither ends in a full stop: formatIssues adds them
}

export type Found = Omit<Issue, 'query'>;
export type Tier = 1 | 2 | 3 | 4;
export const TIER_NAMES: Record<Tier, string> = { 1: 'static', 2: 'schema', 3: 'dry run', 4: 'reconcile' };
type Row = Record<string, unknown>;
const MAX_LINES = 10;

export async function dryRun(queries: AppQuery[], ask: Ask): Promise<Issue[]> {
  const issues: Issue[] = [];
  for (const q of queries) {
    const found = await ask(queryOf(q), q.options)
      .then(({ data }) => checkRows(data, q), (err: Error) => [refusal(err)]);
    issues.push(...found.map((f) => ({ query: q.name, ...f })));
  }
  return issues;
}

/** The first line of an error, without its full stop: the rest may be a stack trace. */
export const reasonOf = (err: Error) => err.message.split('\n')[0].trim().replace(/\.$/, '');

function refusal(err: Error): Found {
  const reason = reasonOf(err);
  // The query may be fine: the caller had nowhere else to ask.
  if (err instanceof CannotTranslate) return { problem: reason, fix: 'Check it against Tableau: run local-app.ts with --datasource <LUID>' };
  return { problem: `the query is refused: ${reason}`, fix: 'Correct what the message names' };
}

function checkRows(rows: Row[], { fields, expect = {}, options = {} }: AppQuery): Found[] {
  if (!rows.length) return expect.minRows === 0 ? [] : [{ problem: 'no rows came back', fix: 'Check the filters, or set minRows to 0 if no rows is a fair answer' }];
  const columns = Object.keys(rows[0]);
  const keys = [expect.uniqueKey ?? [], expect.rowsEqualDistinct ? [expect.rowsEqualDistinct] : []].filter((k) => k.length);
  const missing = [...new Set(keys.flat())].filter((c) => !columns.includes(c));
  const found: Found[] = [];
  if (missing.length) found.push({ problem: `the result lacks ${quoted(missing)}, which expect names; it has ${columns.join(', ')}`, fix: 'Use a column name from the result' });

  // Repeated keys, too many rows and a full rowLimit usually share a cause, so they make one issue.
  const { minRows = 0, maxRows = Infinity } = expect;
  const tooMany = rows.length > maxRows;
  const tooFew = rows.length < minRows;
  // A sorted query that expects exactly rowLimit rows is a top N, not a result cut short.
  const topN = options.rowLimit === maxRows && fields.some((f) => f.sortPriority !== undefined);
  const full = rows.length === options.rowLimit && !topN;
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
  return `${distinct} distinct ${quoted(key, ' + ')} ${key.length === 1 ? 'values' : 'combinations'}, so ${times >= 1.1 ? `each ${noun} repeats about ${times.toFixed(1)}x` : `${extra} of the rows ${extra === 1 ? 'repeats' : 'repeat'} an earlier ${noun}`}`;
}

export const quoted = (names: string[], join = ', ') => names.map((n) => `"${n}"`).join(join);

/** What the builder reads when a tier of the Data Gate fails (PRD D9). */
export function formatIssues(issues: Issue[], tier: Tier): string {
  return [
    `FAIL tier=${tier} (${TIER_NAMES[tier]}): ${issues.length} issue${issues.length === 1 ? '' : 's'}`,
    ...issues.slice(0, MAX_LINES).map((i) => `- ${i.query}: ${i.problem}. ${i.fix}.`),
    ...(issues.length > MAX_LINES ? [`...and ${issues.length - MAX_LINES} more`] : []),
    // Only tier 1 looks at other files.
    `Fix ${tier === 1 ? 'the files named' : 'queries.json'} and save. Chart work waits until this passes.`,
  ].join('\n');
}
