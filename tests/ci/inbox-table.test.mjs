import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  parseInbox, setRowCell, setCell, splitRow, isPlaceholder, formatVerdict, sourceValue, escapeCell,
} from '../../scripts/ci/lib/inbox-table.mjs';

const repoInbox = fileURLToPath(new URL('../../inbox/index.md', import.meta.url));

const SAMPLE = `# Inbox

Intro text | with a pipe.

| ID | Week | Type | Source | Brief (one line, optional) | Topic check | Status | Run ID | Published URL | Posted | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 001 | pilot | remake | https://example.com/viz | Marathon splits | ok | queued | | | | Notes with \\| escaped pipe |
| 002 | 2026-W51 · Tue | fresh | \`inbox/data/<file>.csv\` | | | queued | | | | |
| 003 | 2026-W51 · Wed | fresh | \`inbox/data/rain.csv\` | Rainfall | | queued | | | | |

## Columns
| not | the | table |
`;

test('parses header (with hint text) and rows', () => {
  const p = parseInbox(SAMPLE);
  assert.equal(p.rows.length, 3);
  assert.equal(p.columns['Topic check'], 5);
  assert.equal(p.columns.Brief, 4);
  assert.deepEqual(p.rows[0].cells.ID, '001');
  assert.equal(p.rows[0].cells['Topic check'], 'ok');
  assert.equal(p.rows[0].cells.Notes, 'Notes with | escaped pipe');
  assert.equal(p.rows[2].cells.Source, '`inbox/data/rain.csv`');
});

test('table ends at first non-table line', () => {
  const p = parseInbox(SAMPLE);
  assert.ok(p.rows.every((r) => /^\d{3}$/.test(r.cells.ID)));
});

test('placeholder detection', () => {
  const p = parseInbox(SAMPLE);
  assert.equal(isPlaceholder(p.rows[0]), false);
  assert.equal(isPlaceholder(p.rows[1]), true); // contains <
  assert.equal(isPlaceholder({ cells: { Source: '  ' } }), true);
});

test('setCell rewrites only the target cell and keeps everything else byte-identical', () => {
  const p = parseInbox(SAMPLE);
  const out = setRowCell(SAMPLE, p, p.rows[2], 'Topic check', 'ok');
  const before = SAMPLE.split('\n');
  const after = out.split('\n');
  assert.equal(after.length, before.length);
  const changed = before.map((l, i) => (l === after[i] ? null : i)).filter((i) => i !== null);
  assert.deepEqual(changed, [p.rows[2].line]);
  assert.equal(after[p.rows[2].line], '| 003 | 2026-W51 · Wed | fresh | `inbox/data/rain.csv` | Rainfall | ok | queued | | | | |');
  assert.equal(parseInbox(out).rows[2].cells['Topic check'], 'ok');
});

test('setCell can blank a cell and handles escaped pipes earlier on the line', () => {
  const p = parseInbox(SAMPLE);
  const out = setRowCell(SAMPLE, p, p.rows[0], 'Topic check', '');
  const row = parseInbox(out).rows[0];
  assert.equal(row.cells['Topic check'], '');
  assert.equal(row.cells.Notes, 'Notes with | escaped pipe');
  // Notes is after Topic check; set Notes on a row with an escaped pipe in it
  const out2 = setRowCell(out, p, p.rows[0], 'Notes', 'a | b');
  assert.equal(parseInbox(out2).rows[0].cells.Notes, 'a | b');
  assert.equal(parseInbox(out2).rows[0].cells.Status, 'queued');
});

test('CRLF files stay CRLF', () => {
  const crlf = SAMPLE.replace(/\n/g, '\r\n');
  const p = parseInbox(crlf);
  const out = setRowCell(crlf, p, p.rows[2], 'Topic check', 'ok');
  assert.ok(!/[^\r]\n/.test(out));
  assert.equal(out.length, crlf.length + 3); // "| |" -> "| ok |"
});

test('escapeCell flattens newlines and escapes pipes', () => {
  assert.equal(escapeCell('a\nb | c'), 'a b \\| c');
});

test('formatVerdict follows contracts.md', () => {
  assert.equal(formatVerdict({ verdict: 'ok', reason: 'x' }), 'ok');
  assert.equal(
    formatVerdict({ verdict: 'flagged', reason: 'elections', suggested_angle: 'how polls are sampled', suggested_replacement: '' }),
    'flagged: elections — suggested angle: how polls are sampled',
  );
  assert.equal(
    formatVerdict({ verdict: 'flagged', reason: 'health conditions', suggested_angle: '', suggested_replacement: 'library visits by age' }),
    'flagged: health conditions — suggested angle: none; suggested replacement: library visits by age',
  );
});

test('sourceValue strips code ticks and links', () => {
  assert.equal(sourceValue('`inbox/data/a.csv`'), 'inbox/data/a.csv');
  assert.equal(sourceValue('[viz](https://x.y/z)'), 'https://x.y/z');
});

test('splitRow returns null for non-table lines', () => {
  assert.equal(splitRow('hello'), null);
  assert.deepEqual(splitRow('| a | b |'), [' a ', ' b ']);
});

test('the real inbox/index.md parses', () => {
  const p = parseInbox(readFileSync(repoInbox, 'utf8'));
  assert.ok(p.rows.length >= 1);
  assert.equal(p.rows[0].cells.ID, '001');
});

test('missing column is an error', () => {
  assert.throws(() => parseInbox('| ID | Topic check |\n|---|---|\n| 1 | ok |\n'), /missing column/);
});

test('setCell throws for an out-of-range column', () => {
  assert.throws(() => setCell('| a | b |', 0, 5, 'x'), /no column/);
});
