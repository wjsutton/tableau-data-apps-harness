// Write the quality Facts of a run's extract to facts.json. The insight Facts already there are left alone.
//   npx tsx tools/quality-facts.ts --run <run-id> --grain <field,field>
// Contract: harness/contracts.md "facts.json". Every value is the answer to the Fact's own check, so it can be checked again.
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readCard, type Card } from './lib/card.ts';
import { readFacts, runFactCheck, writeFacts, type Fact } from './lib/facts.ts';
import { CannotTranslate, findExtract, HyperEngine, isNumberType, toSql } from './lib/hyper-query.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

const shown = (n: unknown) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 6 });

/** With a Data card, only what adds up over the whole file gets a total: "year adds up to 91,120,950" is no use to anyone. */
const addsUp = (name: string, card: Card | null) => !card
  || (card.measures[name] !== undefined && card.measures[name].kind !== 'rate' && !card.levels && !(card.measures[name].kind === 'stock' && card.time));

/** skipped: columns Hyper can't answer about, such as a date and time. */
export async function qualityFacts(engine: HyperEngine, grain: string[], card: Card | null = null): Promise<{ facts: Fact[]; skipped: string[] }> {
  const ask = (query: unknown, options?: unknown) => engine.query(query, options);
  const columns = engine.table.columns.filter((c) => translates(engine, c.name));
  const skipped = engine.table.columns.filter((c) => !columns.includes(c)).map((c) => c.name);
  const unknown = grain.filter((g) => !columns.some((c) => c.name === g));
  if (unknown.length) throw new Error(`can't use ${unknown.join(', ')} as the grain; the extract has ${columns.map((c) => c.name).join(', ')}`);

  const facts: Fact[] = [];
  const add = (claim: string, value: number, unit: string | null, check: Fact['check'], more: Partial<Fact> = {}) =>
    facts.push({ id: `Q${facts.length + 1}`, kind: 'quality', claim, value, unit, check, caveat: null, ...more });
  const total = (fieldCaption: string, fn: string) => ({ fields: [{ fieldCaption, function: fn }] });
  const empties = async (fieldCaption: string, options: object) =>
    (await engine.query({ fields: [{ fieldCaption }], filters: [{ field: { fieldCaption }, filterType: 'SET', values: [null] }] }, { disaggregate: true, ...options })).data.length;

  // COUNT leaves out nulls, so only a column with none can count the rows.
  let full: string | undefined;
  for (const c of columns) if (!full && !(await empties(c.name, { rowLimit: 1 }))) full = c.name;
  const rows = full
    ? Number(await runFactCheck(ask, total(full, 'COUNT')))
    : Number((await runFactCheck(ask, total(columns[0].name, 'COUNT'))) ?? 0) + (await empties(columns[0].name, {}));
  if (!rows) throw new Error('the extract has no rows');
  const byScript = (how: string) => ({ script: `tools/quality-facts.ts: ${how}; every column has empty values, so no COUNT gives it` });
  add(`The data has ${shown(rows)} rows`, rows, 'rows', full ? total(full, 'COUNT') : null, full ? {} : byScript(`filled plus empty values of ${columns[0].name}`));

  for (const g of grain) {
    const value = Number(await runFactCheck(ask, total(g, 'COUNTD')));
    add(`${g} has ${shown(value)} different values`, value, 'values', total(g, 'COUNTD'));
  }

  const fields = grain.map((fieldCaption) => ({ fieldCaption }));
  const repeats: Fact['check'] = full
    ? { fields, filters: [{ field: { fieldCaption: full, function: 'COUNT' }, filterType: 'QUANTITATIVE_NUMERICAL', quantitativeFilterType: 'MIN', min: 2 }], count: 'rows' }
    : null;
  const repeated = repeats ? Number(await runFactCheck(ask, repeats)) : countRepeats((await engine.query({ fields }, { disaggregate: true })).data);
  add(`${shown(repeated)} combinations of ${grain.join(' and ')} are on more than one row`, repeated, 'combinations', repeats, repeats ? {} : byScript('rows counted by combination'));

  for (const { name } of columns) {
    const value = Number(await runFactCheck(ask, total(name, 'COUNT')));
    add(`${name} is filled in on ${shown(value)} rows${value < rows ? ` and empty on ${shown(rows - value)}` : ', so never empty'}`, value, 'rows', total(name, 'COUNT'));
  }
  for (const { name } of columns.filter((c) => isNumberType(c.type))) {
    for (const [fn, words] of [['SUM', 'adds up to'], ['MIN', 'is at least'], ['MAX', 'is at most']]) {
      if (fn === 'SUM' && !addsUp(name, card)) continue;
      const value = await runFactCheck(ask, total(name, fn));
      if (value !== null) add(`${name} ${words} ${shown(value)}`, Number(value), null, total(name, fn)); // null: the column is empty
    }
  }
  return { facts, skipped };
}

function translates(engine: HyperEngine, fieldCaption: string): boolean {
  try {
    toSql({ fields: [{ fieldCaption }] }, {}, engine.table);
    return true;
  } catch (err) {
    if (err instanceof CannotTranslate) return false;
    throw err;
  }
}

function countRepeats(data: object[]): number {
  const seen = new Map<string, number>();
  for (const row of data) seen.set(JSON.stringify(row), (seen.get(JSON.stringify(row)) ?? 0) + 1);
  return [...seen.values()].filter((n) => n > 1).length;
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' }, grain: { type: 'string' } } });
  const grain = [...new Set((a.grain ?? '').split(',').map((s) => s.trim()).filter(Boolean))];
  if (!a.run || !RUN_ID_RE.test(a.run) || !grain.length) throw new Error('usage: quality-facts.ts --run <run-id> --grain <field,field>');
  const runDir = path.join('runs', a.run);
  const insights = (readFacts(runDir) ?? []).filter((f) => f.kind !== 'quality');
  const engine = await HyperEngine.open(findExtract(runDir));
  try {
    const { facts, skipped } = await qualityFacts(engine, grain, readCard(runDir));
    writeFacts(runDir, [...facts, ...insights]);
    console.log(`wrote ${facts.length} quality Facts to facts.json and kept ${insights.length} insight Facts`);
    if (skipped.length) console.log(`no Facts about ${skipped.join(', ')}: can't be checked locally`);
  } finally {
    await engine.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`[quality-facts] ${(err as Error).message}`);
    process.exitCode = 1;
  });
}
