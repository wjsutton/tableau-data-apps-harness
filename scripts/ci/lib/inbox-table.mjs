// Parser/writer for the inbox table in inbox/index.md (contract: harness/contracts.md § Inbox).
// Writes are surgical: only the target cell of the target line changes; every other byte is kept.

export const COLUMNS = [
  'ID', 'Week', 'Type', 'Source', 'Brief', 'Topic check', 'Status',
  'Run ID', 'Published URL', 'Posted', 'Notes',
];

// Header cells may carry a parenthetical hint, e.g. "Brief (one line, optional)".
const normaliseHeader = (h) => h.replace(/\(.*?\)/g, '').trim().toLowerCase();

/** Split a markdown table line into raw cell segments (between unescaped pipes). */
export function splitRow(line) {
  const t = line.trim();
  if (!t.startsWith('|')) return null;
  const segs = [];
  let cur = '';
  for (let i = 1; i < t.length; i++) {
    const c = t[i];
    if (c === '\\' && t[i + 1] === '|') { cur += '\\|'; i++; continue; }
    if (c === '|') { segs.push(cur); cur = ''; continue; }
    cur += c;
  }
  // A well-formed row ends with '|', leaving cur === ''. Keep any trailing text as a last cell.
  if (cur.trim() !== '') segs.push(cur);
  return segs;
}

const isSeparator = (segs) => segs.length > 0 && segs.every((s) => /^\s*:?-{3,}:?\s*$/.test(s));

/**
 * Parse the inbox table.
 * Returns { eol, headerLine, columns: {name -> index}, rows: [{ line, index, cells: {ID, Week, ...} }] }
 * where `line` is the 0-based line number in the file.
 */
export function parseInbox(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  let headerLine = -1;
  let colIndex = null;
  for (let i = 0; i < lines.length - 1; i++) {
    const segs = splitRow(lines[i]);
    if (!segs) continue;
    const names = segs.map(normaliseHeader);
    if (names[0] === 'id' && names.includes('topic check')) {
      const sep = splitRow(lines[i + 1]);
      if (sep && isSeparator(sep)) {
        headerLine = i;
        colIndex = {};
        for (const col of COLUMNS) {
          const idx = names.indexOf(col.toLowerCase());
          if (idx === -1) throw new Error(`inbox table is missing column "${col}"`);
          colIndex[col] = idx;
        }
        break;
      }
    }
  }
  if (headerLine === -1) throw new Error('inbox table header (| ID | ... | Topic check | ...) not found');

  const rows = [];
  for (let i = headerLine + 2; i < lines.length; i++) {
    const segs = splitRow(lines[i]);
    if (!segs) break; // table ends at the first non-table line
    const cells = {};
    for (const col of COLUMNS) cells[col] = unescapeCell((segs[colIndex[col]] ?? '').trim());
    rows.push({ line: i, cells });
  }
  return { eol, headerLine, columns: colIndex, rows };
}

export const unescapeCell = (s) => s.replace(/\\\|/g, '|');
/** Make a value safe for a single table cell: one line, no bare pipes. */
export const escapeCell = (s) => String(s ?? '').replace(/\r?\n+/g, ' ').replace(/\|/g, '\\|').trim();

/** Return new file text with one cell of one table line replaced. Other bytes untouched. */
export function setCell(text, lineNo, colIdx, value) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const line = lines[lineNo];
  // Locate the raw segment boundaries on the original line so whitespace elsewhere survives.
  const bounds = []; // positions of unescaped pipes
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\' && line[i + 1] === '|') { i++; continue; }
    if (line[i] === '|') bounds.push(i);
  }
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
  let s = src.trim();
  const link = s.match(/^\[[^\]]*\]\(([^)]+)\)$/);
  if (link) s = link[1];
  return s.replace(/^`+|`+$/g, '').trim();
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
