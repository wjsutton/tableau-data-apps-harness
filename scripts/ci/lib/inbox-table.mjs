// Parser/writer for the inbox table in inbox/index.md (contract: harness/contracts.md § Inbox).
// Writes are surgical: only the target cell of the target line changes; every other byte is kept.

export const COLUMNS = [
  'ID', 'Week', 'Type', 'Source', 'Brief', 'Topic check', 'Status',
  'Run ID', 'Published URL', 'Posted', 'Notes',
];

// Header cells may carry a parenthetical hint, e.g. "Brief (one line, optional)".
const normaliseHeader = (h) => h.replace(/\(.*?\)/g, '').trim().toLowerCase();

/** Where a line's unescaped pipes are. */
const pipes = (line) => [...line.matchAll(/\\\||\|/g)].filter(([m]) => m === '|').map((m) => m.index);

/** Split a markdown table line into raw cell segments (between unescaped pipes). null if it isn't one. */
export function splitRow(line) {
  const t = line.trim();
  if (!t.startsWith('|')) return null;
  const segs = pipes(t).map((at, i, all) => t.slice(at + 1, all[i + 1]));
  if (segs.at(-1) === '') segs.pop(); // a well-formed row ends with '|'; any text after it is kept as a last cell
  return segs;
}

const isSeparator = (segs) => segs.length > 0 && segs.every((s) => /^\s*:?-{3,}:?\s*$/.test(s));

/**
 * Parse the inbox table.
 * Returns { eol, headerLine, columns: {name -> index}, rows: [{ line, cells: {ID, Week, ...} }] }
 * where `line` is the 0-based line number in the file.
 */
export function parseInbox(text) {
  const split = text.split(/\r?\n/).map(splitRow);
  const headerLine = split.findIndex((segs, i) => {
    const names = segs?.map(normaliseHeader) ?? [];
    return names[0] === 'id' && names.includes('topic check') && isSeparator(split[i + 1] ?? []);
  });
  if (headerLine === -1) throw new Error('inbox table header (| ID | ... | Topic check | ...) not found');

  const names = split[headerLine].map(normaliseHeader);
  const columns = {};
  for (const col of COLUMNS) {
    columns[col] = names.indexOf(col.toLowerCase());
    if (columns[col] === -1) throw new Error(`inbox table is missing column "${col}"`);
  }

  const rows = [];
  for (let line = headerLine + 2; split[line]; line++) { // the table ends at the first line that isn't a row
    const cells = {};
    for (const col of COLUMNS) cells[col] = unescapeCell((split[line][columns[col]] ?? '').trim());
    rows.push({ line, cells });
  }
  return { eol: text.includes('\r\n') ? '\r\n' : '\n', headerLine, columns, rows };
}

export const unescapeCell = (s) => s.replace(/\\\|/g, '|');
/** Make a value safe for a single table cell: one line, no bare pipes. */
export const escapeCell = (s) => String(s ?? '').replace(/\r?\n+/g, ' ').replace(/\|/g, '\\|').trim();

/** Return new file text with one cell of one table line replaced. Other bytes untouched. */
export function setCell(text, lineNo, colIdx, value) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const line = lines[lineNo];
  const bounds = pipes(line); // on the original line, so whitespace elsewhere survives
  if (colIdx + 1 >= bounds.length) throw new Error(`line ${lineNo + 1} has no column ${colIdx}`);
  const v = escapeCell(value);
  const seg = v === '' ? ' ' : ` ${v} `;
  lines[lineNo] = line.slice(0, bounds[colIdx] + 1) + seg + line.slice(bounds[colIdx + 1]);
  return lines.join(eol);
}

/** Convenience: set a named column on a parsed row. */
export function setRowCell(text, parsed, row, col, value) {
  return setCell(text, row.line, parsed.columns[col], value);
}

/** Placeholder rows are never scanned: Source empty or containing '<' (e.g. `inbox/data/<file>.csv`). */
export const isPlaceholder = (row) => {
  const src = row.cells.Source.trim();
  return src === '' || src.includes('<');
};

/** Strip markdown code ticks / link syntax from a Source cell to get a usable path or URL. */
export function sourceValue(src) {
  return src.trim().replace(/^\[[^\]]*\]\(([^)]+)\)$/, '$1').replace(/^`+|`+$/g, '').trim();
}

/** Format the Topic check cell per contracts.md. */
export function formatVerdict(v) {
  if (v.verdict === 'ok') return 'ok';
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const reason = clean(v.reason) || 'sensitive topic';
  let angle = clean(v.suggested_angle) || 'none';
  const repl = clean(v.suggested_replacement);
  if (repl) angle += `; suggested replacement: ${repl}`;
  return `flagged: ${reason} — suggested angle: ${angle}`;
}
