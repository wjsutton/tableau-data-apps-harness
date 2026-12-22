import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseInbox, setRowCell, setCell, isPlaceholder, formatVerdict, sourceValue } from '../../scripts/ci/lib/inbox-table.mjs';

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

test('parses the header, hints and all, and the rows up to the first line that is not one', () => {
  const { columns, rows } = parseInbox(SAMPLE);
  assert.deepEqual([columns.Brief, columns['Topic check']], [4, 5]);
  assert.deepEqual(rows.map((r) => r.cells.ID), ['001', '002', '003']);
  assert.deepEqual([rows[0].cells['Topic check'], rows[0].cells.Notes, rows[2].cells.Source], ['ok', 'Notes with | escaped pipe', '`inbox/data/rain.csv`']);
  assert.deepEqual(rows.map(isPlaceholder), [false, true, false]);
  assert.equal(isPlaceholder({ cells: { Source: '  ' } }), true);
});

test('the real inbox/index.md parses; a table without one of the columns is an error', () => {
  parseInbox(readFileSync('inbox/index.md', 'utf8'));
  assert.throws(() => parseInbox('| ID | Topic check |\n|---|---|\n| 1 | ok |\n'), /missing column/);
});

test('setting a cell changes that cell and no other byte', () => {
  for (const [row, column, value, before, after] of [
    [2, 'Topic check', 'ok', '| Rainfall | |', '| Rainfall | ok |'],
    [0, 'Topic check', '', '| ok |', '| |'],
    [0, 'Notes', 'a\nb | c', '| Notes with \\| escaped pipe |', '| a b \\| c |'],
  ])
    for (const eol of ['\n', '\r\n']) {
      const text = SAMPLE.replaceAll('\n', eol);
      const parsed = parseInbox(text);
      assert.equal(setRowCell(text, parsed, parsed.rows[row], column, value), text.replace(before, after), `${column} = ${JSON.stringify(value)}`);
    }
  assert.throws(() => setCell('| a | b |', 0, 5, 'x'), /no column/);
});

test('formatVerdict follows contracts.md', () => {
  for (const [verdict, reason, suggested_angle, suggested_replacement, cell] of [
    ['ok', 'x', undefined, undefined, 'ok'],
    ['flagged', 'elections', 'how polls are sampled', '', 'flagged: elections — suggested angle: how polls are sampled'],
    ['flagged', 'health conditions', '', 'library visits by age', 'flagged: health conditions — suggested angle: none; suggested replacement: library visits by age'],
  ]) assert.equal(formatVerdict({ verdict, reason, suggested_angle, suggested_replacement }), cell);
});

test('sourceValue strips code ticks and links', () => {
  assert.equal(sourceValue('`inbox/data/a.csv`'), 'inbox/data/a.csv');
  assert.equal(sourceValue('[viz](https://x.y/z)'), 'https://x.y/z');
});
