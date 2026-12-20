import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main, isoWeek } from '../tools/inbox-add.ts';
import { tmpDir } from './helpers.ts';

const TABLE = `# Inbox

| ID | Week | Type | Source | Brief (one line, optional) | Topic check | Status | Run ID | Published URL | Posted | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 001 | pilot | remake | https://public.tableau.com/app/profile/a/viz/Book6_519/View1 | | ok | published | r1 | u | | |
| 002 | YYYY-Www · Tue | fresh | \`inbox/data/<file>.csv\` | | | queued | | | | |

## Columns
`;
const URL1 = 'https://public.tableau.com/app/profile/someone/viz/MyBook/MyView?publish=yes';
const NOW = new Date(2026, 11, 15);

function repo() {
  const root = tmpDir('inbox-add-');
  fs.mkdirSync(path.join(root, 'inbox'));
  fs.writeFileSync(path.join(root, 'inbox', 'index.md'), TABLE);
  return root;
}
const read = (root: string) => fs.readFileSync(path.join(root, 'inbox', 'index.md'), 'utf8');

test('a URL becomes a queued remake row after the last row', () => {
  const root = repo();
  assert.equal(main([URL1, '--brief', 'Make it | simpler'], root, NOW), 'added 003');
  const lines = read(root).split('\n');
  const i = lines.findIndex((l) => l.startsWith('| 003'));
  assert.equal(lines[i - 1].startsWith('| 002'), true);
  assert.equal(lines[i], '| 003 | 2026-W51 · adhoc | remake | https://public.tableau.com/app/profile/someone/viz/MyBook/MyView | Make it \\| simpler | | queued | | | | |');
  assert.match(read(root), /## Columns/);
});

test('the same source is not added twice', () => {
  const root = repo();
  main([URL1], root, NOW);
  assert.equal(main([URL1], root, NOW), 'exists 003');
});

test('a data file is copied into inbox/data and queued as fresh', () => {
  const root = repo();
  const f = path.join(tmpDir(), 'My Sales.csv');
  fs.writeFileSync(f, 'a,b\n1,2\n');
  assert.equal(main([f], root, NOW), 'added 003\n1 row, 2 columns: a, b');
  assert.equal(main([f], root, NOW), 'exists 003', 'the same file again');
  fs.writeFileSync(f, 'a,b\n1,3\n');
  assert.throws(() => main([f], root, NOW), /already exists with other contents/);
  assert.equal(fs.existsSync(path.join(root, 'inbox', 'data', 'My_Sales.csv')), true);
  assert.match(read(root), /\| 003 \| 2026-W51 · adhoc \| fresh \| inbox\/data\/My_Sales\.csv \|/);
});

test('a URL with --data is a style-transfer', () => {
  const root = repo();
  const f = path.join(tmpDir(), 'd.csv');
  fs.writeFileSync(f, 'a;b\n1;2\n');
  assert.equal(main([URL1, '--data', f], root, NOW), 'added 003\n1 row, 2 columns: a, b\n- separated by semicolons, not commas');
  assert.match(read(root), /\| style-transfer \| https:\/\/public\.tableau\.com\/app\/profile\/someone\/viz\/MyBook\/MyView \+ inbox\/data\/d\.csv \|/);
});

test('bad input is refused and the inbox is untouched', () => {
  const root = repo();
  assert.throws(() => main(['https://example.com/viz/a/b'], root, NOW), /not a Tableau Public viz URL/);
  assert.throws(() => main(['nope.csv'], root, NOW), /no such file/);
  assert.throws(() => main([], root, NOW), /usage/);
  assert.throws(() => main(['https://example.com/a.csv'], root, NOW), /download the file and give me its path/);
  for (const f of ['a.xlsx', 'a.JSON', 'a.hyper']) assert.throws(() => main([f], root, NOW), /Save it as a CSV first/);
  assert.throws(() => main(['a.pdf'], root, NOW), /not a data file/);
  assert.throws(() => main([URL1, '--source', 'x'], root, NOW), /--source goes with a data file/);
  assert.throws(() => main([URL1, '--data', URL1], root, NOW), /--data needs a file/);
  const empty = path.join(tmpDir(), 'empty.csv');
  fs.writeFileSync(empty, 'a,b\n');
  assert.throws(() => main([empty], root, NOW), /can't use empty\.csv: it has column names but no rows/);
  assert.equal(fs.existsSync(path.join(root, 'inbox', 'data', 'empty.csv')), false);
  assert.equal(read(root), TABLE);
});

test('--source goes in Notes, for the Researcher', () => {
  const root = repo();
  const f = path.join(tmpDir(), 'd.csv');
  fs.writeFileSync(f, 'a,b\n1,2\n');
  main([f, '--source', 'https://example.org/data'], root, NOW);
  assert.match(read(root), /\| queued \| \| \| \| source: https:\/\/example\.org\/data \|/);
});

test('isoWeek', () => {
  assert.equal(isoWeek(new Date(2026, 0, 1)), '2026-W01');
  assert.equal(isoWeek(new Date(2026, 11, 15)), '2026-W51');
});

test('an empty inbox gets row 001', () => {
  const root = repo();
  fs.writeFileSync(path.join(root, 'inbox', 'index.md'), TABLE.replace(/\| 001[^\n]*\n\| 002[^\n]*\n/, ''));
  assert.equal(main([URL1], root, NOW), 'added 001');
  assert.match(read(root), /\| 001 \| 2026-W51 · adhoc \| remake \|/);
  assert.match(read(root), /## Columns/);
});
