// Data Gate tier 2: each query against the extract's field names and types, and the Data card if there is one. No query is run.
import type { Card } from '../card.ts';
import type { Found, Issue } from '../dry-run.ts';
import { isNumberType, type HyperTable } from '../hyper-query.ts';
import type { AppQuery, QueriesFile } from '../queries.ts';
import { checkCard } from './card-rules.ts';

export type Columns = HyperTable['columns'];
type Use = 'field' | 'filter' | 'top';

const NEEDS_NUMBER = ['SUM', 'AVG', 'MEDIAN', 'STDEV', 'VAR'];

export function checkSchema({ datasource: { dimensions = [] }, queries }: QueriesFile, columns: Columns, card: Card | null = null): Issue[] {
  const issues: Issue[] = dimensions.flatMap((d) => unknownField(d, columns).map((f) => ({ query: 'datasource.dimensions', ...f })));
  for (const q of queries) {
    const filters = (q.filters ?? []) as any[];
    const check = (field: any, use: Use) => checkField(field, use, q, dimensions, columns);
    const found = [
      ...q.fields.flatMap((f) => check(f, 'field')),
      ...filters.flatMap((f) => [...check(f.field, 'filter'), ...(f.filterType === 'TOP' ? check(f.fieldToMeasure, 'top') : [])]),
      ...repeats(q),
      ...besideTop(filters),
      ...(card ? checkCard(q, card) : []),
    ];
    const once = new Map(found.map((f) => [f.problem, f])); // a field misspelled in fields and in a filter is one issue
    issues.push(...[...once.values()].map((f) => ({ query: q.name, ...f })));
  }
  for (const name of twice(queries.map((q) => q.name))) issues.push({ query: name, problem: 'more than one query has this name', fix: 'Give each its own' });
  return issues;
}

function checkField(field: any, use: Use, q: AppQuery, dimensions: string[], columns: Columns): Found[] {
  if (field.calculation !== undefined) return []; // Tableau's formula language: only Tableau can check it
  const { fieldCaption: name, function: fn } = field;
  const type = columns.find((c) => c.name === name)?.type;
  if (!type) return unknownField(name, columns);
  const isNumber = isNumberType(type);
  const isCategory = dimensions.includes(name);
  if (NEEDS_NUMBER.includes(fn) && !isNumber) return [{ problem: `${fn} of "${name}", which is ${type}, not a number`, fix: 'Use COUNT, COUNTD, MIN or MAX, or a number field' }];
  if (NEEDS_NUMBER.includes(fn) && isCategory) return [{ problem: `${fn} of "${name}", which datasource.dimensions says is a category`, fix: 'Group by it, count it, or use MIN or MAX; or take it out of dimensions if it is an amount' }];
  if (use === 'top' && !fn) return [{ problem: `the TOP filter ranks by "${name}" with no function`, fix: 'Add a "function" such as SUM to fieldToMeasure' }];
  // Not in a filter: there, a number with no function tests each record, which is often what is meant.
  if (use === 'field' && !fn && isNumber && !isCategory && !q.expect?.allowDisaggregate) {
    return [{ problem: `"${name}" is a number with no function, so Tableau would group by it`, fix: 'Add a "function" such as SUM, or list it in datasource.dimensions if it is a category' }];
  }
  return [];
}

function unknownField(name: string, columns: Columns): Found[] {
  if (columns.some((c) => c.name === name)) return [];
  const far = (c: string) => distance(name.toLowerCase(), c.toLowerCase());
  const closest = columns.map((c) => c.name).reduce((a, b) => (far(b) < far(a) ? b : a));
  return [{ problem: `the data source has no field "${name}"`, fix: `The closest name is "${closest}"` }];
}

/** How many letters to add, drop or change to turn a into b. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const twice = (names: string[]) => [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];

/** The same field with another function is another column, so that is fine. Two columns can't share an alias. */
function repeats(q: AppQuery): Found[] {
  const keys = q.fields.map((f) => (f.function ? `${f.function}(${f.fieldCaption})` : `${f.fieldCaption}`));
  const columns = q.fields.map((f, i) => `${f.fieldAlias ?? keys[i]}`);
  return [...new Set([...twice(keys), ...twice(columns)])].map((n) => ({ problem: `"${n}" is in fields twice`, fix: 'Remove one' }));
}

/** Tableau applies context filters, then picks the top N, then applies the rest: the query has to say which it means. */
function besideTop(filters: any[]): Found[] {
  if (!filters.some((f) => f.filterType === 'TOP')) return [];
  return filters.filter((f) => f.filterType !== 'TOP' && typeof f.context !== 'boolean').map((f) => ({
    problem: `the filter on "${f.field.fieldCaption ?? f.field.calculation}" is beside a TOP filter and doesn't say "context"`,
    fix: 'Add "context": true to filter first and then find the top N, or false to find the top N and then filter',
  }));
}
