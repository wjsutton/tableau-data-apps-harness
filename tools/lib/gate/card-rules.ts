// Data Gate tier 2, only for a run with a Data card: does a query add up, or average, what can't be? Its total would agree
// with the source's own (tier 4), because both are wrong in the same way.
import type { Card } from '../card.ts';
import type { Found } from '../dry-run.ts';
import type { AppQuery } from '../queries.ts';

const ADDS = ['SUM', 'AVG'];
const quoted = (names: string[], join = ', ') => names.map((n) => `"${n}"`).join(join);

export function checkCard(q: AppQuery, card: Card): Found[] {
  if (q.expect?.allowMixed || q.options?.disaggregate) return []; // each says why in expect
  const filters = (q.filters ?? []) as any[];
  const plain = (fields: any[]) => fields.filter((f) => !f.function && f.calculation === undefined).map((f) => f.fieldCaption);
  const found = checkSums(q.fields as any[], plain(q.fields), filters, card);
  // A TOP filter ranks by a sum of its own: only context filters come before it.
  for (const f of filters.filter((x) => x.filterType === 'TOP')) {
    found.push(...checkSums([f.fieldToMeasure], plain([f.field]), filters.filter((x) => x.context === true), card).map((i) => ({ ...i, problem: `the TOP filter ranks by a wrong number: ${i.problem}` })));
  }
  return found;
}

function checkSums(fields: any[], groupedBy: string[], filters: any[], { grain, time, levels, measures }: Card): Found[] {
  const summed = fields.filter((f) => ADDS.includes(f?.function) && f.calculation === undefined && Object.hasOwn(measures, f.fieldCaption));
  const only = (field: string) => filters.filter((f) => f.field?.fieldCaption === field && !f.field.function);
  const isOne = (field: string) => groupedBy.includes(field) || only(field).some(isOneValue);
  if (!summed.length || (grain.length && grain.every(isOne))) return []; // single rows of the file

  const found: Found[] = [];
  const of = (rows: any[]) => `${[...new Set(rows.map((f) => f.function))].join(' and ')} of ${quoted([...new Set<string>(rows.map((f) => f.fieldCaption))])}`;
  const kindOf = (f: any) => measures[f.fieldCaption].kind;
  const rates = summed.filter((f) => kindOf(f) === 'rate');
  if (rates.length) found.push({ problem: `${of(rates)}, a rate: adding rates up, or averaging them, gives every row the same weight`, fix: 'Ask for the counts it is made of, add those up, then divide. Or ask for single rows' });

  const counts = summed.filter((f) => kindOf(f) !== 'rate');
  if (levels && counts.length && !(levels.adds_up === 'rest' && groupedBy.includes(levels.field)) && !oneLevel(levels, only(levels.field))) {
    const { field, total, adds_up } = levels;
    found.push({
      problem: `${of(counts)} counts some rows more than once: "${field}" holds totals beside the rows they are made of`,
      fix: adds_up === 'rest' ? `Leave "${total}" out with a filter on "${field}", or keep only "${total}"` : `Filter "${field}" to one of ${quoted([total, ...adds_up])}`,
    });
  }
  const stocks = counts.filter((f) => f.function === 'SUM' && kindOf(f) === 'stock');
  if (time && stocks.length && !isOne(time.field)) {
    found.push({ problem: `${of(stocks)} adds up a count taken again at each "${time.field}", so the same people or things count many times`, fix: `Group by "${time.field}", or filter it to one value` });
  }
  return found;
}

function isOneValue(f: any): boolean {
  if (f.filterType === 'SET') return !f.exclude && f.values?.length === 1;
  const ends = [f.min ?? f.minDate, f.max ?? f.maxDate];
  return /^QUANTITATIVE/.test(f.filterType) && f.quantitativeFilterType === 'RANGE' && ends[0] !== undefined && ends[0] === ends[1];
}

/** Do the rows left add up to something? */
function oneLevel({ total, adds_up }: NonNullable<Card['levels']>, filters: any[]): boolean {
  const sets = filters.filter((f) => f.filterType === 'SET');
  if (adds_up !== 'rest') return sets.some((f) => isOneValue(f) && [total, ...adds_up].includes(f.values[0]));
  return sets.some((f) => (f.exclude ? f.values.includes(total) : !f.values.includes(total) || f.values.length === 1));
}
