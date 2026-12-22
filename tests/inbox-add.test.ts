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

test('a URL becomes a queued remake row after the last row, once', () => {
  const root = repo();
  assert.equal(main([URL1, '--brief', 'Make it | simpler'], root, NOW), 'added 003');
  const row = '| 003 | 2026-W51 · adhoc | remake | https://public.tableau.com/app/profile/someone/viz/MyBook/MyView | Make it \\| simpler | | queued | | | | |';
  assert.equal(read(root), TABLE.replace('\n\n## Columns', `\n${row}\n\n## Columns`));
  assert.equal(main([URL1], root, NOW), 'exists 003');
});

test('an empty inbox gets row 001', () => {
  const root = repo();
  const empty = TABLE.replace(/\| 001[^\n]*\n\| 002[^\n]*\n/, '');
  fs.writeFileSync(path.join(root, 'inbox', 'index.md'), empty);
  assert.equal(main([URL1], root, NOW), 'added 001');
  assert.match(read(root), /\|---\|\n\| 001 \| 2026-W51 · adhoc \| remake \|.*\n\n## Columns/);
});

test('a data file is copied into inbox/data and queued as fresh, with --source in Notes for the Researcher', () => {
  const root = repo();
  const f = path.join(tmpDir(), 'My Sales.csv');
  fs.writeFileSync(f, 'a,b\n1,2\n');
  assert.equal(main([f, '--source', 'https://example.org/data'], root, NOW), 'added 003\n1 row, 2 columns: a, b');
  assert.equal(main([f], root, NOW), 'exists 003', 'the same file again');
  fs.writeFileSync(f, 'a,b\n1,3\n');
  assert.throws(() => main([f], root, NOW), /already exists with other contents/);
  assert.equal(fs.readFileSync(path.join(root, 'inbox', 'data', 'My_Sales.csv'), 'utf8'), 'a,b\n1,2\n');
  assert.ok(read(root).includes('| 003 | 2026-W51 · adhoc | fresh | inbox/data/My_Sales.csv | | | queued | | | | source: https://example.org/data |\n'));
});

test('a URL with --data is a style-transfer', () => {
  const root = repo();
  const f = path.join(tmpDir(), 'd.csv');
  fs.writeFileSync(f, 'a;b\n1;2\n');
  assert.equal(main([URL1, '--data', f], root, NOW), 'added 003\n1 row, 2 columns: a, b\n- separated by semicolons, not commas');
  assert.match(read(root), /\| style-transfer \| https:\/\/public\.tableau\.com\/app\/profile\/someone\/viz\/MyBook\/MyView \+ inbox\/data\/d\.csv \| \| \| queued \| \| \| \| \|/);
});

test('bad input is refused and the inbox is untouched', () => {
  const root = repo();
  const empty = path.join(tmpDir(), 'empty.csv');
  fs.writeFileSync(empty, 'a,b\n');
  for (const [args, why] of [
    [[], /usage/],
    [['https://example.com/viz/a/b'], /not a Tableau Public viz URL/],
    [['https://example.com/a.csv'], /download the file and give me its path/],
    [['nope.csv'], /no such file/],
    [['a.xlsx'], /Save it as a CSV first/],
    [['a.JSON'], /Save it as a CSV first/],
    [['a.hyper'], /Save it as a CSV first/],
    [['a.pdf'], /not a data file/],
    [[URL1, '--source', 'x'], /--source goes with a data file/],
    [[URL1, '--data', URL1], /--data needs a file/],
    [[empty], /can't use empty\.csv: it has column names but no rows/],
  ] as [string[], RegExp][]) assert.throws(() => main(args, root, NOW), why, args.join(' '));
  assert.deepEqual([read(root), fs.existsSync(path.join(root, 'inbox', 'data', 'empty.csv'))], [TABLE, false]);
});

test('isoWeek', () => {
  assert.equal(isoWeek(new Date(2026, 0, 1)), '2026-W01');
  assert.equal(isoWeek(new Date(2026, 11, 15)), '2026-W51');
});
