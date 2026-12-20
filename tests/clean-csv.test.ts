import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { tmpDir } from './helpers.ts';

/** Cleans the text, and gives the rows of the clean CSV, the card and what was printed. */
function clean(given: string | Buffer, ...args: string[]) {
  const dir = tmpDir('clean csv-');
  const file = path.join(dir, 'given.csv');
  fs.writeFileSync(file, given);
  const { status, stdout, stderr } = spawnSync('python3', ['-B', 'tools/clean_csv.py', file, '--out', path.join(dir, 'data'), '--name', 'tidy', '--today', '2026-12-20', ...args], { encoding: 'utf8' });
  if (status !== 0) return { error: stderr.trim(), rows: [] as string[], card: null, said: '', dir };
  const read = (f: string) => fs.readFileSync(path.join(dir, 'data', f), 'utf8');
  return { error: '', rows: read('tidy.csv').trimEnd().split('\n'), card: JSON.parse(read('card.json')), said: stdout, dir };
}

const TIDY = ['iso,place,year,people,births_rate', 'NA,Namibia,2020,2500000,27.5', 'FR,France,2020,67000000,10.9', 'FR,France,2021,67500000,10.8'];
const tidy = (change = (line: string, _i: number) => line) => TIDY.map(change).join('\n') + '\n';

test('a tidy CSV is not changed, and the original is kept', () => {
  const r = clean(tidy());
  assert.deepEqual([r.rows, r.card.changes], [TIDY, []]);
  assert.equal(fs.readFileSync(path.join(r.dir, 'data', 'source', 'given.csv'), 'utf8'), tidy());
  assert.equal(r.said.trim(), '3 rows, 5 columns: iso, place, year, people, births_rate');
});

test('every ordinary kind of CSV gives the same table, and says what was done', () => {
  const same = (given: string | Buffer, said: RegExp[], rows = TIDY) => {
    const r = clean(given);
    assert.equal(r.error, '');
    assert.deepEqual(r.rows, rows);
    assert.equal(r.card.changes.length, said.length, r.card.changes.join('\n'));
    said.forEach((s, i) => assert.match(r.card.changes[i], s));
    return r;
  };
  same(tidy((l) => l.replaceAll(',', ';')), [/semicolons/]);
  same(tidy((l) => l.replaceAll(',', '\t')), [/tabs/]);
  same(tidy((l) => l.replaceAll(',', '|')), [/pipes/]);
  same('\ufeff' + tidy((l) => l + '\r'), []);
  same(Buffer.from('\ufeff' + tidy(), 'utf16le'), [/UTF-16/]);
  same(Buffer.from(tidy((l) => l.replace('France', 'Réunion')), 'latin1'), [/cp1252/], TIDY.map((l) => l.replace('France', 'Réunion')));
  same(tidy((l) => l.replace(/(\d+)(\d{3})(\d{3})/, '"$1,$2,$3"')), [/"people": thousands separators removed/]);
  same(tidy((l, i) => (i ? l.replace(/([\d.]+)$/, '$1%') : l)), [/"births_rate": % removed, so 12 means 12%/]);
  same(tidy((l, i) => (i ? l.replaceAll(',', ';').replace(/(\d+)\.(\d)$/, '$1,$2') : l.replaceAll(',', ';'))), [/semicolons/, /commas read as decimal points/]);
  const noted = same(`Births by place,,,,\n"Source: the register"\n\n${tidy()}\n,,,,\nNote: provisional\n`, [/3 lines above or below the table left out/]);
  assert.deepEqual(noted.card.notes, ['Births by place', 'Source: the register', 'Note: provisional']);
});

test('a sign for "missing" is read as one in a column of numbers only: NA is also Namibia', () => {
  for (const sign of ['..', 'NaN', 'n/a', '-', 'NA']) {
    const r = clean(tidy((l) => l.replace('10.9', sign)));
    assert.equal(r.rows[2], 'FR,France,2020,67000000,');
    assert.equal(r.rows[1], TIDY[1]);
    assert.deepEqual(r.card.changes, [`"births_rate": "${sign}" read as missing`]);
  }
});

test('blank and repeated column names', () => {
  const r = clean(',value,Value,\na,1,2,\nb,3,4,\n');
  assert.equal(r.rows[0], 'column_1,value,Value_2');
  assert.match(r.card.changes.join('\n'), /1 empty column left out\ncolumn 1 had no name: called "column_1"\na second "Value" is now "Value_2"/);
});

test('a column for each year becomes a row for each year', () => {
  const years = Array.from({ length: 12 }, (_, i) => 2010 + i);
  const r = clean(`place,${years.join(',')}\nA,${years.map((y) => y * 2).join(',')}\nB,${years.map(() => '..').join(',')}\n`);
  assert.deepEqual([r.rows.length, r.rows[0], r.rows[1], r.rows[13]], [25, 'place,year,value', 'A,2010,4020', 'B,2010,']);
  assert.match(r.card.changes[0], /12 year columns turned into "year" and "value": 2 rows became 24/);
  assert.match(clean(`place,${years.map((y) => `${y} [YR${y}]`).join(',')}\nA,${years.join(',')}\n`).rows[1], /^A,2010,2010$/);
});

test('what is ambiguous is left as it was, and reported', () => {
  const left = (given: string, said: RegExp, row: string) => {
    const r = clean(given);
    assert.match(r.card.changes.at(-1), said);
    assert.equal(r.rows[1], row);
  };
  left('day,n\n03/04/2026,1\n05/04/2026,2\n', /"day" left as text: 03\/04\/2026 could be day or month first/, '03/04/2026,1');
  left('day,n\n13/04/2026,1\n05/04/2026,2\n', /"day": dates read as day first/, '2026-04-13,1');
  left('a;n\nx;1,234\ny;5,678\n', /"n" left as text: "1,234" could be thousands or decimals/, 'x,"1,234"');
  left(`a,n\n${'x,1\n'.repeat(20)}x,about 5\n`, /"n" left as text: 1 value not a number, such as "about 5"/, 'x,1');
});

test('money is read as a number when one currency sign is on every value', () => {
  const money = (values: string[], want: string[], said: RegExp) => {
    const r = clean(`item;price\n${values.map((v, i) => `i${i};${v}`).join('\n')}\n`);
    assert.deepEqual(r.rows.slice(1).map((l) => l.replace(/^i\d+,/, '').replaceAll('"', '')), want);
    assert.match(r.card.changes.at(-1), said);
    assert.equal('price' in r.card.measures, !/left as text/.test(r.card.changes.at(-1)));
  };
  money(['$1,234.50', '-$5', '$-6', 'N/A'], ['1234.50', '-5', '-6', ''], /"price": thousands separators removed; "\$" removed, so 12 means \$12; "N\/A" read as missing$/);
  money(['5.50 €', '-7€', '\u22128 €'], ['5.50', '-7', '-8'], /"€" removed.*minus sign/);
  money(['€1.234,50', '€2'], ['1234.50', '2'], /commas read as decimal points; "€" removed/);
  money(['$5', '£6', '$7'], ['$5', '£6', '$7'], /"price" left as text: it mixes "\$", "£"/);
  money(['$5', '6', '$7'], ['$5', '6', '$7'], /"price" left as text: only some of its values have a "\$"/);
  money(['$1,234', '$5,678'], ['$1,234', '$5,678'], /"price" left as text: "1,234" could be thousands or decimals/);
});

test('a column that is mostly numbers is never left as text without saying so', () => {
  const changes = (...values: string[]) => clean(`a,n\n${values.map((v) => `x,"${v}"`).join('\n')}\n`).card.changes;
  assert.deepEqual(changes('10', '12', '14', 'S', 'M'), ['"n" left as text: 2 values not a number, such as "S", "M"']);
  assert.deepEqual(changes('1,5', '2,7'), ['"n" left as text: 2 values not a number, such as "1,5", "2,7"']);
  assert.deepEqual(changes('€1,50', '€2,70'), ['"n" left as text: 2 values not a number, such as "€1,50", "€2,70"']);
  assert.deepEqual(changes('12%', '13', '14'), ['"n" left as text: 1 value not a number, such as "12%"']);
  for (const text of [['007', '008'], ['Q1', 'Q2'], ['10-14', '15-19'], ['1', 'S', 'M']]) assert.deepEqual(changes(...text), []);
});

test('missing signs among dates, and in a column of nothing else, are blanked and reported', () => {
  const iso = clean('day,n\n2024-01-01,1\nN/A,2\n2024-01-03,3\n');
  assert.deepEqual(iso.rows.slice(1), ['2024-01-01,1', ',2', '2024-01-03,3']);
  assert.deepEqual(iso.card.changes, ['"day": "N/A" read as missing', '"day" says when, and is blank in 1 of 3 rows']);
  assert.equal(iso.card.time.field, 'day');
  assert.equal(clean('day,n\n13/04/2026,1\n-,2\n').card.changes[0], '"day": dates read as day first; "-" read as missing');
  const none = clean('a,b,n\nx,NaN,1\ny,n/a,2\nz,,3\n');
  assert.deepEqual(none.rows.slice(1), ['x,,1', 'y,,2', 'z,,3']);
  assert.deepEqual(none.card.changes, ['"b" has no values: "NaN", "n/a" read as missing']);
  assert.deepEqual([none.card.time, Object.keys(none.card.measures)], [undefined, ['n']]);
});

test('whole numbers too long for a data source stay text', () => {
  const id = '123456789012345678901';
  const r = clean(`ref,n\n${id},9223372036854775807\n2,-9223372036854775808\n`);
  assert.equal(r.rows[1], `${id},9223372036854775807`);
  assert.deepEqual(r.card.changes, [`"ref" left as text: "${id}" is too long to store as a whole number`]);
  assert.deepEqual(Object.keys(r.card.measures), ['n']);
});

test('a file that is not a table is refused, with the reason', () => {
  const refused = (given: string | Buffer, why: RegExp) => assert.match(clean(given).error, why);
  refused('', /can't use given\.csv: the file is empty/);
  refused('a,b,c\n', /column names but no rows/);
  refused('a\n1\n2\n', /only one column/);
  refused('[{"a": 1, "b": 2}]', /it is JSON\. Save it as a CSV first/);
  refused(Buffer.from('PK\x03\x04'), /workbook or zip/);
  refused('FR,France,2020,67.5\nDE,Germany,2020,83.2\nNA,Namibia,2020,2.5\n', /no header row: line 1 has numbers/);
  refused('a,b\n1,2\n3,4\n5\n6,7\n8,9\n', /1 of its 4 rows|1 of its 5 rows/);
  const few = clean(`a,b\n${'1,2\n'.repeat(40)}1,2,3\n1,2\n`);
  assert.match(few.card.changes[0], /1 row left out, with the wrong number of cells: line 42/);
});

test('the draft card: grain, forecasts, totals and rates', () => {
  const lines = ['place,kind,year,period,people,median_age,net_migration'];
  for (let year = 2020; year < 2030; year++) {
    const period = year < 2024 ? 'estimate' : 'projection';
    const n = year - 2000;
    lines.push(`World,world,${year},${period},${n * 10},30,0`, `North,region,${year},${period},${n * 7},30,1`, `South,region,${year},${period},${n * 5},30,2`);
    for (const [place, share] of [['A', 4], ['B', 5], ['C', 1]]) lines.push(`${place},country,${year},${period},${n * Number(share)},30,0`);
  }
  const { card } = clean(lines.join('\n'), '--source', 'https://example.org/people');
  assert.deepEqual(card, {
    source: { status: 'supplied', url: 'https://example.org/people' }, changes: [], grain: ['place', 'year'],
    time: { field: 'year', forecast_from: 2024, flag: { field: 'period', value: 'projection' } },
    levels: { field: 'kind', total: 'world', adds_up: ['country'] },
    measures: { people: { kind: null, unit: null }, median_age: { kind: 'rate', unit: null }, net_migration: { kind: null, unit: null } },
  });
});

test('the draft card: a total among the rows it totals, no source, and years to come', () => {
  const lines = ['sport,year,fans'];
  for (let year = 2022; year < 2030; year++) lines.push(`Total,${year},${year}`, `Rugby,${year},${year - 500}`, `Golf,${year},400`, `Darts,${year},100`);
  const { card } = clean(lines.join('\n'));
  assert.deepEqual([card.source, card.time, card.levels], [{ status: 'unknown' }, { field: 'year', forecast_from: 2027 }, { field: 'sport', total: 'Total', adds_up: 'rest' }]);
  assert.equal(clean('team,points\nReds,10\nBlues,4\nGreens,6\n').card.levels, undefined, '4 + 6 = 10 could be chance');
  assert.deepEqual(clean('a,b\nx,1\ny,2\n', '--source', 'The register, 2025').card.source, { status: 'supplied', credit: 'The register, 2025' });
});

test('the draft card: blanks in the time column', () => {
  const lines = ['sport,year,kind,fans'];
  for (let year = 2022; year < 2030; year++) {
    const kind = year < 2027 ? 'actual' : 'forecast';
    lines.push(`Total,${year},${kind},${year}`, `Rugby,${year},${kind},${year - 500}`, `Golf,${year},${kind},400`, `Darts,${year},${kind},100`);
  }
  const { card } = clean([...lines, 'Total,,forecast,9', 'Total,..,forecast,9', 'Chess,,actual,9'].join('\n'));
  assert.deepEqual(card.time, { field: 'year', forecast_from: 2027, flag: { field: 'kind', value: 'forecast' } });
  assert.deepEqual(card.levels, { field: 'sport', total: 'Total', adds_up: 'rest' });
  assert.deepEqual(Object.keys(card.measures), ['fans']);
  assert.deepEqual(card.grain, [], 'two Total rows have no year, so nothing names one row');
  assert.equal(card.changes.at(-1), '"year" says when, and is blank in 3 of 35 rows');
  assert.equal(clean('closed_date,year,n\n2024-01-01,2020,1\n,2021,2\n').card.time.field, 'year', 'a full column comes first');
});

const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;

test('make_tdsx.py refuses what would publish a useless data source', { skip: noHyper }, () => {
  const dir = tmpDir();
  const make = (text: string) => {
    fs.writeFileSync(path.join(dir, 'a.csv'), text);
    return spawnSync('python3', ['-B', 'tools/make_tdsx.py', path.join(dir, 'a.csv'), path.join(dir, 'a.tdsx')], { encoding: 'utf8' });
  };
  for (const [text, why] of [['a,b\n', /0 rows and 2 column/], ['a;b\n1;2\n', /1 rows and 1 column/], ['a,b\nx,1.5\ny,NaN\n', /"b" holds NaN/], ['a,b\nx\n', /row 2 has a different number of cells/]] as const) {
    const { status, stderr } = make(text);
    assert.equal(status, 1);
    assert.match(stderr, why);
    assert.equal(fs.existsSync(path.join(dir, 'a.tdsx')), false);
  }
  assert.equal(make('a,b\nx,1.5\nnan,\n').status, 0, '"nan" in a text column is text');
  const typed = make('id,most,empty\n123456789012345678901,9223372036854775807,\n2,-9223372036854775808,\n');
  assert.equal(typed.status, 0, typed.stderr);
  assert.match(typed.stdout, /id: TEXT\s+most: BIG_INT\s+empty: TEXT/, 'a long ID is not rounded, and an empty column is empty text');
});
