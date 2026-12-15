// Adds one row to inbox/index.md for a Tableau Public viz to remake or a data file to visualise.
//   npx tsx tools/inbox-add.ts <Tableau Public URL | data file> [--data <file>] [--brief "<text>"]
// A URL alone is a remake. A URL with --data is a style-transfer. A data file alone is fresh.
// A data file outside inbox/data/ is copied there. Prints `added <id>` or `exists <id>`.
// The Topic check cell stays empty: scripts/ci/topic-check.mjs fills it. Contract: harness/contracts.md "Inbox".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVizUrl } from './tableau-public.ts';
// @ts-expect-error plain .mjs without types
import { parseInbox, escapeCell, sourceValue } from '../scripts/ci/lib/inbox-table.mjs';

const USAGE = 'usage: inbox-add.ts <Tableau Public URL | data file> [--data <file>] [--brief "<text>"]';
const DATA_EXT = new Set(['.csv', '.tsv', '.txt', '.xlsx', '.xls', '.json', '.hyper']);

/** ISO 8601 week, e.g. 2026-W51. */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const isUrl = (s: string) => /^https?:\/\//i.test(s);

/** Copies a data file into inbox/data/ unless it is already there. Returns its inbox path. */
function stage(file: string, root: string): string {
  const abs = path.resolve(file);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error(`no such file: ${file}`);
  if (!DATA_EXT.has(path.extname(abs).toLowerCase())) throw new Error(`not a data file (${[...DATA_EXT].join(' ')}): ${file}`);
  const dir = path.join(root, 'inbox', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const name = path.basename(abs).replace(/[^A-Za-z0-9._-]+/g, '_');
  const dest = path.join(dir, name);
  if (path.resolve(abs) !== path.resolve(dest)) {
    if (fs.existsSync(dest)) throw new Error(`inbox/data/${name} already exists: rename your file`);
    fs.copyFileSync(abs, dest);
  }
  return `inbox/data/${name}`;
}

/** Returns the line to print. Throws a one-line error. */
export function main(argv: string[], root = process.cwd(), now = new Date()): string {
  const args = [...argv];
  const take = (flag: string): string | undefined => {
    const i = args.indexOf(flag);
    if (i < 0) return undefined;
    const v = args[i + 1];
    if (v === undefined || v.startsWith('--')) throw new Error(USAGE);
    args.splice(i, 2);
    return v;
  };
  const data = take('--data');
  const brief = take('--brief') ?? '';
  if (args.length !== 1 || args[0].startsWith('--')) throw new Error(USAGE);
  const input = args[0];

  let type: string;
  let source: string;
  if (isUrl(input)) {
    parseVizUrl(input); // throws if it is not a Tableau Public viz
    source = input.split('?')[0]; // drop tracking parameters
    type = data ? 'style-transfer' : 'remake';
    if (data) source = `${source} + ${stage(data, root)}`;
  } else {
    if (data) throw new Error('--data goes with a Tableau Public URL');
    type = 'fresh';
    source = stage(input, root);
  }

  const file = path.join(root, 'inbox', 'index.md');
  const text = fs.readFileSync(file, 'utf8');
  const parsed = parseInbox(text);

  const same = parsed.rows.find((r: { cells: Record<string, string> }) =>
    sourceValue(r.cells.Source) === source && r.cells.Status !== 'skipped');
  if (same) return `exists ${same.cells.ID}`;

  const ids = parsed.rows.map((r: { cells: Record<string, string> }) => Number(r.cells.ID)).filter(Number.isFinite);
  const id = String(Math.max(0, ...ids) + 1).padStart(3, '0');
  const cells = [id, `${isoWeek(now)} · adhoc`, type, source, brief, '', 'queued', '', '', '', ''];
  const row = `| ${cells.map((c) => escapeCell(c)).join(' | ')} |`.replace(/ {2,}\|/g, ' |');

  const lines = text.split(/\r?\n/);
  const last = parsed.rows.length ? parsed.rows[parsed.rows.length - 1].line : parsed.headerLine + 1;
  lines.splice(last + 1, 0, row);
  fs.writeFileSync(file, lines.join(parsed.eol));
  return `added ${id}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
