// Adds one row to inbox/index.md for a Tableau Public viz to remake or a data file to visualise.
//   npx tsx tools/inbox-add.ts <Tableau Public URL | data file> [--data <file>] [--brief "<text>"] [--source "<web address or credit line>"]
// A URL alone is a remake. A URL with --data is a style-transfer. A data file alone is fresh.
// A data file is test-read first (tools/clean_csv.py), then copied into inbox/data/ unless it is there. --source says where it
// came from, and goes in Notes. Prints `added <id>` or `exists <id>`, then what cleaning will change.
// The Topic check cell stays empty: scripts/ci/topic-check.mjs fills it. Contract: harness/contracts.md "Inbox".
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVizUrl } from './public-image.ts';
// @ts-expect-error plain .mjs without types
import { parseInbox, escapeCell, sourceValue } from '../scripts/ci/lib/inbox-table.mjs';

const USAGE = 'usage: inbox-add.ts <Tableau Public URL | data file> [--data <file>] [--brief "<text>"] [--source "<web address or credit line>"]';
const CLEANER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'clean_csv.py');

/** What can be given, and what to say to the rest. A new kind of source is one more line here. */
const KINDS: { is: (s: string) => boolean; kind?: 'viz' | 'table'; refuse?: string }[] = [
  { is: (s) => /^https?:\/\/public\.tableau\.com\//i.test(s), kind: 'viz' },
  { is: (s) => /^https?:\/\//i.test(s), refuse: 'not a Tableau Public viz URL. For data, download the file and give me its path' },
  { is: (s) => /\.(csv|tsv|txt)$/i.test(s), kind: 'table' },
  { is: (s) => /\.(xlsx?|xlsm|json)$/i.test(s), refuse: "Save it as a CSV first: Excel and JSON aren't supported yet" },
  { is: (s) => /\.hyper$/i.test(s), refuse: 'Save it as a CSV first: the Story Detective and the Critic read the data as a CSV' },
  { is: () => true, refuse: 'not a data file (.csv .tsv .txt)' },
];

function kindOf(given: string): 'viz' | 'table' {
  const { kind, refuse } = KINDS.find((k) => k.is(given))!;
  if (!kind) throw new Error(`${refuse}: ${given}`);
  return kind;
}

/** ISO 8601 week, e.g. 2026-W51. */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Test-reads a data file and copies it into inbox/data/ unless it is already there. Returns its inbox path, and what cleaning it will change. */
function stage(file: string, root: string): { staged: string; read: string } {
  const abs = path.resolve(file);
  if (kindOf(file) !== 'table') throw new Error('--data needs a file, not a web address');
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new Error(`no such file: ${file}`);
  const { status, stdout, stderr, error } = spawnSync('python3', ['-B', CLEANER, abs, '--check'], { encoding: 'utf8', maxBuffer: 1e8 });
  if (status !== 0) throw new Error(error ? `could not start python3: ${error.message}` : stderr.trim().split('\n').at(-1));
  const dir = path.join(root, 'inbox', 'data');
  fs.mkdirSync(dir, { recursive: true });
  const name = path.basename(abs).replace(/[^A-Za-z0-9._-]+/g, '_');
  const dest = path.join(dir, name);
  if (path.resolve(abs) !== path.resolve(dest)) {
    const there = fs.existsSync(dest);
    if (there && !fs.readFileSync(dest).equals(fs.readFileSync(abs))) throw new Error(`inbox/data/${name} already exists with other contents: rename your file`);
    if (!there) fs.copyFileSync(abs, dest);
  }
  return { staged: `inbox/data/${name}`, read: stdout.trim().replaceAll('\r\n', '\n') };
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
  const from = take('--source');
  if (args.length !== 1 || args[0].startsWith('--')) throw new Error(USAGE);
  const input = args[0];

  let type: string;
  let source: string;
  let read = '';
  if (kindOf(input) === 'viz') {
    parseVizUrl(input); // throws if it is not a Tableau Public viz
    source = input.split('?')[0]; // drop tracking parameters
    type = data ? 'style-transfer' : 'remake';
    if (data) {
      const file = stage(data, root);
      source = `${source} + ${file.staged}`;
      read = file.read;
    } else if (from) throw new Error('--source goes with a data file');
  } else {
    if (data) throw new Error('--data goes with a Tableau Public URL');
    type = 'fresh';
    ({ staged: source, read } = stage(input, root));
  }

  const file = path.join(root, 'inbox', 'index.md');
  const text = fs.readFileSync(file, 'utf8');
  const parsed = parseInbox(text);

  const same = parsed.rows.find((r: { cells: Record<string, string> }) =>
    sourceValue(r.cells.Source) === source && r.cells.Status !== 'skipped');
  if (same) return `exists ${same.cells.ID}`; // its Notes stay as they are

  const ids = parsed.rows.map((r: { cells: Record<string, string> }) => Number(r.cells.ID)).filter(Number.isFinite);
  const id = String(Math.max(0, ...ids) + 1).padStart(3, '0');
  const cells = [id, `${isoWeek(now)} · adhoc`, type, source, brief, '', 'queued', '', '', '', from ? `source: ${from}` : ''];
  const row = `| ${cells.map((c) => escapeCell(c)).join(' | ')} |`.replace(/ {2,}\|/g, ' |');

  const lines = text.split(/\r?\n/);
  const last = parsed.rows.length ? parsed.rows[parsed.rows.length - 1].line : parsed.headerLine + 1;
  lines.splice(last + 1, 0, row);
  fs.writeFileSync(file, lines.join(parsed.eol));
  return [`added ${id}`, read].filter(Boolean).join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(main(process.argv.slice(2)));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
