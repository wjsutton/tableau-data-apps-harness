// Answers an app's queries from the run's own .hyper extract instead of the published data source (docs/adr/0001).
// toSql turns a query in VizQL Data Service (VDS) shape into Hyper SQL, for single-table sources only. Anything it can't
// translate faithfully throws CannotTranslate, so the caller can ask Tableau instead of trusting a guess.
// tests/hyper-query.test.ts checks the answers against ones recorded from VDS.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as readline from 'node:readline';
import { fileURLToPath } from 'node:url';

export class CannotTranslate extends Error {
  constructor(what: string) {
    super(`can't check locally: ${what}`);
  }
}

export interface HyperTable {
  table: string; // quoted, ready for SQL
  columns: { name: string; type: string }[]; // types as Hyper prints them: TEXT, BIG_INT, DOUBLE, DATE
}

export interface Rows {
  data: Record<string, unknown>[];
}

const AGGREGATES: Record<string, (column: string) => string> = {
  SUM: (c) => `SUM(${c})`,
  MIN: (c) => `MIN(${c})`,
  MAX: (c) => `MAX(${c})`,
  COUNT: (c) => `COUNT(${c})`,
  COUNTD: (c) => `COUNT(DISTINCT ${c})`,
  // Hyper rounds the average of whole numbers to a few decimals; Tableau doesn't.
  AVG: (c) => `AVG(CAST(${c} AS DOUBLE PRECISION))`,
  MEDIAN: (c) => `PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY CAST(${c} AS DOUBLE PRECISION))`,
  STDEV: (c) => `STDDEV_SAMP(CAST(${c} AS DOUBLE PRECISION))`,
  VAR: (c) => `VAR_SAMP(CAST(${c} AS DOUBLE PRECISION))`,
};
const OPTIONS = ['disaggregate', 'rowLimit'];
const SAME_TYPE = /^(TEXT|BIG_INT|INT|SMALL_INT|DOUBLE|NUMERIC.*|BOOL|DATE)$/;
const NUMBER = /^(BIG_INT|INT|SMALL_INT|DOUBLE|NUMERIC.*)$/;
export const isNumberType = (type: string) => NUMBER.test(type);

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** Throws CannotTranslate for a key this file doesn't know, so a setting can't be dropped without anyone noticing. */
function onlyKeys(o: object, known: string[], where: string): void {
  const extra = Object.keys(o).filter((k) => !known.includes(k));
  if (extra.length) throw new CannotTranslate(`${where} uses ${extra.map((k) => `"${k}"`).join(', ')}`);
}

function literal(value: unknown, type: string): string {
  if (NUMBER.test(type)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${JSON.stringify(value)} is not a number`);
    return String(value);
  }
  if (type === 'BOOL') {
    if (typeof value !== 'boolean') throw new Error(`${JSON.stringify(value)} is not true or false`);
    return String(value);
  }
  if (typeof value !== 'string') throw new Error(`${JSON.stringify(value)} is not text`);
  if (type === 'DATE') {
    if (!/^\d{4}-\d\d-\d\d$/.test(value)) throw new Error(`"${value}" is not a date such as 2012-01-14`);
    return `DATE '${value}'`;
  }
  return `'${value.replaceAll("'", "''")}'`;
}

/** The SQL for one query, with the same two arguments as queryAsync. Throws CannotTranslate, or Error if Tableau would refuse it too. */
export function toSql(query: any, options: any, { table, columns }: HyperTable): string {
  const unknown = Object.keys(options ?? {}).filter((k) => !OPTIONS.includes(k));
  if (unknown.length) throw new Error(`unknown option ${unknown.map((k) => `"${k}"`).join(', ')}: queryAsync takes only ${OPTIONS.join(' and ')}`);
  onlyKeys(query, ['fields', 'filters'], 'the query');
  if (!Array.isArray(query.fields) || !query.fields.length) throw new Error('the query has no fields');
  const rowPerRecord = options?.disaggregate === true;

  const column = (field: any) => {
    const caption = field?.fieldCaption;
    if (field?.calculation !== undefined) throw new CannotTranslate(`"${caption}" is a calculation`);
    const found = columns.find((c) => c.name === caption);
    if (!found) throw new Error(`unknown field "${caption}"; the extract has ${columns.map((c) => c.name).join(', ')}`);
    if (!SAME_TYPE.test(found.type)) throw new CannotTranslate(`"${caption}" is a ${found.type}`);
    return { sql: quote(found.name), type: found.type, caption };
  };
  const aggregate = (field: any, c: { sql: string; caption: string }) => {
    const f = AGGREGATES[field.function];
    if (!f) throw new CannotTranslate(`"${c.caption}" uses the function ${field.function}`);
    return f(c.sql);
  };

  const select: string[] = [];
  const groupBy: string[] = [];
  const orderBy: { priority: number; sql: string }[] = [];
  for (const field of query.fields) {
    onlyKeys(field, ['fieldCaption', 'function', 'fieldAlias', 'sortDirection', 'sortPriority', 'calculation'], `field "${field?.fieldCaption}"`);
    const c = column(field);
    let sql = c.sql;
    if (field.function === undefined) groupBy.push(c.sql);
    // With disaggregate, Tableau returns the record's own value under the aggregate's name.
    else if (!rowPerRecord) sql = aggregate(field, c);
    else if (!['SUM', 'MIN', 'MAX', 'AVG', 'MEDIAN'].includes(field.function)) throw new CannotTranslate(`${field.function} of "${c.caption}" with disaggregate`);
    select.push(`${sql} AS ${quote(field.fieldAlias ?? (field.function ? `${field.function}(${c.caption})` : c.caption))}`);
    if (field.sortPriority !== undefined) orderBy.push({ priority: field.sortPriority, sql: `${sql} ${field.sortDirection === 'DESC' ? 'DESC' : 'ASC'}` });
  }

  const where: string[] = [];
  const context: string[] = [];
  const having: string[] = [];
  const tops = (query.filters ?? []).filter((x: any) => x.filterType === 'TOP');
  if (tops.length > 1) throw new CannotTranslate('the query has more than one TOP filter');
  for (const filter of query.filters ?? []) {
    if (filter === tops[0]) continue;
    const c = column(filter.field);
    onlyKeys(filter.field, ['fieldCaption', 'function'], `the filter on "${c.caption}"`);
    const isTotal = filter.field.function !== undefined;
    if (isTotal && rowPerRecord) throw new CannotTranslate(`a filter on ${filter.field.function}(${c.caption}) with disaggregate`);
    const sql = isTotal ? aggregate(filter.field, c) : c.sql;
    const test = condition(filter, sql, isTotal ? (['MIN', 'MAX'].includes(filter.field.function) ? c.type : 'DOUBLE') : c.type, c.caption);
    (isTotal ? having : where).push(test);
    if (filter.context && isTotal) throw new CannotTranslate(`the filter on ${filter.field.function}(${c.caption}) is a context filter`);
    if (filter.context) context.push(test);
  }
  // Tableau's order of operations: context filters, then the top N, then every other filter.
  for (const filter of tops) {
    const c = column(filter.field);
    onlyKeys(filter, ['field', 'filterType', 'howMany', 'fieldToMeasure', 'direction', 'context'], `the filter on "${c.caption}"`);
    onlyKeys(filter.field, ['fieldCaption'], `the filter on "${c.caption}"`);
    onlyKeys(filter.fieldToMeasure, ['fieldCaption', 'function'], `the filter on "${c.caption}"`);
    const by = aggregate(filter.fieldToMeasure, column(filter.fieldToMeasure));
    where.push(`${c.sql} IN (SELECT ${c.sql} FROM ${table}${context.length ? ` WHERE ${context.join(' AND ')}` : ''} GROUP BY ${c.sql} ORDER BY ${by} ${filter.direction === 'BOTTOM' ? 'ASC' : 'DESC'} LIMIT ${literal(filter.howMany, 'BIG_INT')})`);
  }
  // Tableau returns no row at all, not a row of nulls, when nothing is left to total.
  if (!rowPerRecord && !groupBy.length) having.push('COUNT(*) > 0');

  return [
    `SELECT ${select.join(', ')} FROM ${table}`,
    ...(where.length ? [`WHERE ${where.join(' AND ')}`] : []),
    ...(!rowPerRecord && groupBy.length ? [`GROUP BY ${[...new Set(groupBy)].join(', ')}`] : []),
    ...(having.length ? [`HAVING ${having.join(' AND ')}`] : []),
    ...(orderBy.length ? [`ORDER BY ${orderBy.sort((a, b) => a.priority - b.priority).map((o) => o.sql).join(', ')}`] : []),
    ...(options?.rowLimit !== undefined ? [`LIMIT ${literal(options.rowLimit, 'BIG_INT')}`] : []),
  ].join(' ');
}

function condition(filter: any, sql: string, type: string, caption: string): string {
  const named = `the filter on "${caption}"`;
  if (filter.filterType === 'SET') {
    onlyKeys(filter, ['field', 'filterType', 'values', 'exclude', 'context'], named);
    if (!Array.isArray(filter.values) || !filter.values.length) throw new Error(`${named} has no values`);
    const values = filter.values.filter((v: unknown) => v !== null).map((v: unknown) => literal(v, type));
    const hasNull = values.length < filter.values.length;
    const isIn = [...(values.length ? [`${sql} IN (${values.join(', ')})`] : []), ...(hasNull ? [`${sql} IS NULL`] : [])].join(' OR ');
    if (!filter.exclude) return `(${isIn})`;
    return hasNull ? `NOT (${isIn})` : `(NOT (${isIn}) OR ${sql} IS NULL)`;
  }
  const ends = ({ QUANTITATIVE_NUMERICAL: ['min', 'max'], QUANTITATIVE_DATE: ['minDate', 'maxDate'] } as Record<string, string[]>)[filter.filterType];
  if (!ends) throw new CannotTranslate(`${named} is a ${filter.filterType} filter`);
  if ((filter.filterType === 'QUANTITATIVE_DATE') !== (type === 'DATE')) throw new Error(`${named} is ${filter.filterType}, but the field is ${type}`);
  onlyKeys(filter, ['field', 'filterType', 'quantitativeFilterType', 'includeNulls', 'context', ...ends], named);
  const kind = filter.quantitativeFilterType;
  if (kind === 'ONLY_NULL') return `${sql} IS NULL`;
  if (kind === 'ONLY_NON_NULL') return `${sql} IS NOT NULL`;
  if (!['RANGE', 'MIN', 'MAX'].includes(kind)) throw new CannotTranslate(`${named} is a ${kind} filter`);
  const parts = [
    ...(kind !== 'MAX' ? [`${sql} >= ${literal(filter[ends[0]], type)}`] : []),
    ...(kind !== 'MIN' ? [`${sql} <= ${literal(filter[ends[1]], type)}`] : []),
  ].join(' AND ');
  return filter.includeNulls ? `((${parts}) OR ${sql} IS NULL)` : `(${parts})`;
}

/** The extract the data phase published: the one .tdsx in the run's data/. */
export function findExtract(runDir: string): string {
  const dir = path.join(runDir, 'data');
  const found = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.tdsx')) : [];
  if (found.length !== 1) throw new Error(`expected one .tdsx in ${dir.replaceAll('\\', '/')}, found ${found.length}; without the published extract, use --engine vds --datasource <LUID>`);
  return path.join(dir, found[0]);
}

/** A Hyper process holding a private copy of one .tdsx or .hyper file. Close it, or node won't exit. */
export class HyperEngine {
  private waiting = new Map<number, { resolve: (reply: any) => void; reject: (err: Error) => void }>();
  private asked = 0;
  private stopped?: string; // why it can't answer any more

  private constructor(private readonly child: ChildProcessWithoutNullStreams) {}

  table!: HyperTable;

  static async open(file: string): Promise<HyperEngine> {
    const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hyper_server.py');
    const child = spawn('python3', ['-B', '-X', 'utf8', script, file]);
    const engine = new HyperEngine(child);
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    const stop = (reason: string) => {
      engine.stopped ??= reason;
      for (const w of engine.waiting.values()) w.reject(new Error(engine.stopped));
      engine.waiting.clear();
    };
    child.on('error', (err) => stop(`could not start python3: ${err.message}`));
    child.on('close', () => stop(`Hyper stopped: ${stderr.trim().split('\n').at(-1) || 'no reason given'}`));
    child.stdin.on('error', () => {}); // 'close' reports it
    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line);
      const w = engine.waiting.get(reply.id);
      engine.waiting.delete(reply.id);
      if (reply.error) w?.reject(new Error(reply.error));
      else w?.resolve(reply);
    });
    const { table, columns } = await new Promise<any>((resolve, reject) => engine.waiting.set(0, { resolve, reject }));
    engine.table = { table, columns };
    return engine;
  }

  /** The same two arguments and answer as queryAsync. */
  async query(query: unknown, options?: unknown): Promise<Rows> {
    const sql = toSql(query, options, this.table);
    if (this.stopped) throw new Error(this.stopped);
    const id = ++this.asked;
    const { data } = await new Promise<any>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.child.stdin.write(JSON.stringify({ id, sql }) + '\n');
    });
    return { data };
  }

  async close(): Promise<void> {
    if (this.stopped) return;
    const closed = new Promise((r) => this.child.once('close', r));
    this.child.stdin.end();
    await closed;
  }
}
