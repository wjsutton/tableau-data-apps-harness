// Data Gate tier 4: do a query's rows add up to what the source holds? Each query with controlTotals or rowsEqualDistinct
// is compared with one grand-total query: the same filters, no dimensions. Runs after tier 3, so the rows meet "expect".
import { reasonOf, type Found, type Issue } from '../dry-run.ts';
import type { Fact } from '../facts.ts';
import { queryOf, type AppQuery, type Ask } from '../queries.ts';

const MARGIN = 1e-9; // engines add decimals up in different orders
const num = (n: number) => n.toLocaleString('en-GB', { maximumSignificantDigits: 12 });
const columnOf = (f: any): string => f.fieldAlias ?? (f.function ? `${f.function}(${f.fieldCaption})` : f.fieldCaption);

export async function reconcile(queries: AppQuery[], ask: Ask, facts: Fact[] | null): Promise<Issue[]> {
  const issues: Issue[] = [];
  for (const q of queries) issues.push(...(await checkQuery(q, ask, facts ?? [])).map((f) => ({ query: q.name, ...f })));
  return issues;
}

async function checkQuery(q: AppQuery, ask: Ask, facts: Fact[]): Promise<Found[]> {
  const { controlTotals = [], rowsEqualDistinct: key } = q.expect ?? {};
  if (!controlTotals.length && key === undefined) return [];
  const { data: rows } = await ask(queryOf(q), q.options);
  const part = partOnly(q, rows.length);
  if (part) return [part];

  const found: Found[] = [];
  const named = (caption: string) => (q.fields as any[]).filter((f) => f.fieldCaption === caption);
  const totals: { caption: string; field: any }[] = [];
  for (const caption of new Set(controlTotals)) {
    const field = named(caption).find((f) => f.function === 'SUM') ?? named(caption)[0]; // with another function the totals disagree, and the issue says why
    if (field && field.calculation === undefined) totals.push({ caption, field });
    else found.push({ problem: `controlTotals names "${caption}", which ${field ? "is a calculation, so it can't be totalled here" : "isn't in its fields"}`, fix: 'Name a field the query sums, or take it out' });
  }
  const counted = key === undefined ? undefined : (q.fields as any[]).find((f) => columnOf(f) === key && !f.function && f.calculation === undefined);
  if (key !== undefined && !counted) found.push({ problem: `rowsEqualDistinct names "${key}", which isn't a plain field of the query`, fix: 'Name a field with no function, or take it out' });

  const fields = [...totals.map((t) => ({ fieldCaption: t.caption, function: 'SUM' })), ...(counted ? [{ fieldCaption: counted.fieldCaption, function: 'COUNTD' }] : [])];
  if (!fields.length) return found;
  let source: Record<string, unknown>;
  try {
    source = (await ask(queryOf({ ...q, fields }))).data[0] ?? {}; // no row at all when nothing is left to total
  } catch (err) {
    return [...found, { problem: `its grand total is refused: ${reasonOf(err as Error)}`, fix: 'Correct what the message names, or take it out of expect' }];
  }

  for (const { caption, field } of totals) {
    const wrongFunction = field.function !== 'SUM' && !q.options?.disaggregate; // with disaggregate every row is one record
    const fact = q.filters?.length ? undefined : facts.find((f) => isTotalOf(f, caption));
    found.push(...checkTotal(caption, rows.map((r) => Number(r[columnOf(field)] ?? 0)), Number(source[`SUM(${caption})`] ?? 0), fact, wrongFunction ? field.function ?? 'no function' : undefined));
  }
  if (counted) {
    const got = rows.filter((r) => r[key!] != null).length; // COUNTD leaves null out
    const want = Number(source[`COUNTD(${counted.fieldCaption})`] ?? 0);
    const { ratio, why, fix } = diagnose(got, want);
    if (got !== want) found.push({ problem: `${num(got)} rows, but the source has ${num(want)} distinct "${key}" values with the same filters${ratio}: ${why}`, fix });
  }
  return found;
}

function checkTotal(caption: string, values: number[], total: number, fact?: Fact, wrongFunction?: string): Found[] {
  const got = values.reduce((a, b) => a + b, 0);
  const size = values.reduce((a, b) => a + Math.abs(b), 0); // when a total is near 0, the parts set the margin
  const differs = (want: number) => Math.abs(got - want) > MARGIN * Math.max(size, Math.abs(want));
  if (differs(total)) {
    const { ratio, why, fix } = diagnose(got, total);
    const problem = `"${caption}" adds up to ${num(got)}, but the source's total with the same filters is ${num(total)}${ratio}`;
    return [wrongFunction ? { problem: `${problem}: the query asks for ${wrongFunction}, not SUM`, fix: 'Use SUM, or take it out of controlTotals' } : { problem: `${problem}: ${why}`, fix }];
  }
  if (fact && differs(Number(fact.value))) {
    const { ratio, why, fix } = diagnose(got, Number(fact.value));
    return [{ problem: `"${caption}" adds up to ${num(got)}, but the quality Fact ${fact.id} says ${num(Number(fact.value))}${ratio}: ${why}`, fix: `${fix}, or run tools/quality-facts.ts again if the data has changed` }];
  }
  return [];
}

/** Why a query that returns only some of its groups can't be reconciled, or undefined if it can. */
function partOnly(q: AppQuery, rows: number): Found | undefined {
  const checks = (['controlTotals', 'rowsEqualDistinct'] as const).filter((k) => q.expect?.[k] !== undefined).join(' and ');
  // A rowLimit that wasn't reached left nothing out.
  if (q.options?.rowLimit !== undefined && rows >= q.options.rowLimit) {
    return { problem: `rowLimit stops at ${rows} rows, so ${checks} can't be checked`, fix: `Pick the rows with a TOP filter instead, or take ${checks} out of expect` };
  }
  const onTotal = (q.filters as any[] | undefined)?.find((f) => f.field.function !== undefined)?.field;
  if (onTotal) return { problem: `the filter on ${onTotal.function}(${onTotal.fieldCaption}) keeps only some groups, so ${checks} can't be checked`, fix: `Filter on a field with no function, or take ${checks} out of expect` };
  return undefined;
}

/** Is this the quality Fact for the field's SUM over the whole source? Its wording doesn't matter. */
const isTotalOf = ({ kind, check }: Fact, caption: string) => kind === 'quality' && !!check && !check.count && !check.filters?.length
  && check.fields.length === 1 && check.fields[0].fieldCaption === caption && check.fields[0].function === 'SUM';

/** What the size of a mismatch says about its cause. */
export function diagnose(got: number, want: number): { ratio: string; why: string; fix: string } {
  const times = got / want;
  if (!Number.isFinite(times)) return { ratio: '', why: 'they should be equal', fix: 'Check the filters' };
  const whole = Math.round(times);
  if (whole >= 2 && Math.abs(times - whole) < 1e-6) return { ratio: ` (exactly ${whole}x)`, why: 'the data is loaded more than once, or mixes two grains', fix: 'Filter to one copy or one grain' };
  const ratio = ` (${+times.toPrecision(4)}x)`;
  if (times > 1) return { ratio, why: 'some rows count more than once, or the function is wrong', fix: 'Remove the field that repeats the rows, or correct the function' };
  return { ratio, why: 'rows are missing', fix: 'Check the filters, and that every group comes back' };
}
