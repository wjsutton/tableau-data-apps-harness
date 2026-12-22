import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { noHyper, start, tmpDir } from './helpers.ts';

const python = (...args: string[]) => start('python3', ['-B', ...args]);

/** Runs `go` on every row of a table, side by side. A failure starts with the row's first cell. */
async function each<T extends string | unknown[]>(rows: T[], go: (row: T) => Promise<void>) {
  await Promise.all(rows.map((row) => go(row).catch((err) => { err.message = `${typeof row === 'string' ? row : row[0]}: ${err.message}`; throw err; })));
}

/** Cleans the text, and gives the rows of the clean CSV, the card and what was printed. */
async function clean(given: string | Buffer, ...args: string[]) {
  const dir = tmpDir('clean csv-');
  const file = path.join(dir, 'given.csv');
  fs.writeFileSync(file, given);
  const { status, stdout, stderr } = await python('tools/clean_csv.py', file, '--out', path.join(dir, 'data'), '--name', 'tidy', '--today', '2026-12-20', ...args);
  if (status) return { error: stderr.trim(), rows: [] as string[], card: null, said: '', dir };
  const read = (f: string) => fs.readFileSync(path.join(dir, 'data', f), 'utf8');
  return { error: '', rows: read('tidy.csv').trimEnd().split('\n'), card: JSON.parse(read('card.json')), said: stdout, dir };
}

const TIDY = ['iso,place,year,people,births_rate', 'NA,Namibia,2020,2500000,27.5', 'FR,France,2020,67000000,10.9', 'FR,France,2021,67500000,10.8'];
const tidy = (change = (line: string, _i: number) => line) => TIDY.map(change).join('\n') + '\n';

describe('cleaning a CSV', { concurrency: true }, () => {
  test('a tidy CSV is not changed, and the original is kept', async () => {
    const r = await clean(tidy());
    assert.deepEqual([r.rows, r.card.changes], [TIDY, []]);
    assert.equal(fs.readFileSync(path.join(r.dir, 'data', 'source', 'given.csv'), 'utf8'), tidy());
    assert.equal(r.said.trim(), '3 rows, 5 columns: iso, place, year, people, births_rate');
  });

  test('every ordinary kind of CSV gives the same table, and says what was done', () => each<[given: string | Buffer, said: RegExp[], rows?: string[]]>([
    [tidy((l) => l.replaceAll(',', ';')), [/semicolons/]],
    [tidy((l) => l.replaceAll(',', '\t')), [/tabs/]],
    [tidy((l) => l.replaceAll(',', '|')), [/pipes/]],
    ['\ufeff' + tidy((l) => l + '\r'), []],
    [Buffer.from('\ufeff' + tidy(), 'utf16le'), [/UTF-16/]],
    [Buffer.from(tidy((l) => l.replace('France', 'Réunion')), 'latin1'), [/cp1252/], TIDY.map((l) => l.replace('France', 'Réunion'))],
    [tidy((l) => l.replace(/(\d+)(\d{3})(\d{3})/, '"$1,$2,$3"')), [/"people": thousands separators removed/]],
    [tidy((l, i) => (i ? l.replace(/([\d.]+)$/, '$1%') : l)), [/"births_rate": % removed, so 12 means 12%/]],
    [tidy((l, i) => (i ? l.replaceAll(',', ';').replace(/(\d+)\.(\d)$/, '$1,$2') : l.replaceAll(',', ';'))), [/semicolons/, /commas read as decimal points/]],
  ], async ([given, said, rows = TIDY]) => {
    const r = await clean(given);
    assert.deepEqual([r.error, r.rows], ['', rows]);
    assert.equal(r.card.changes.length, said.length, r.card.changes.join('\n'));
    said.forEach((s, i) => assert.match(r.card.changes[i], s));
  }));

  test('lines above and below the table become notes', async () => {
    const r = await clean(`Births by place,,,,\n"Source: the register"\n\n${tidy()}\n,,,,\nNote: provisional\n`);
    assert.deepEqual([r.error, r.rows, r.card.changes.length], ['', TIDY, 1]);
    assert.match(r.card.changes[0], /3 lines above or below the table left out/);
    assert.deepEqual(r.card.notes, ['Births by place', 'Source: the register', 'Note: provisional']);
  });

  test('a sign for "missing" is read as one in a column of numbers only: NA is also Namibia', () => each(['..', 'NaN', 'n/a', '-', 'NA'], async (sign) => {
    const r = await clean(tidy((l) => l.replace('10.9', sign)));
    assert.deepEqual(r.rows.slice(1, 3), [TIDY[1], 'FR,France,2020,67000000,']);
    assert.deepEqual(r.card.changes, [`"births_rate": "${sign}" read as missing`]);
  }));

  test('blank and repeated column names', async () => {
    const r = await clean(',value,Value,\na,1,2,\nb,3,4,\n');
    assert.equal(r.rows[0], 'column_1,value,Value_2');
    assert.match(r.card.changes.join('\n'), /1 empty column left out\ncolumn 1 had no name: called "column_1"\na second "Value" is now "Value_2"/);
  });

  test('a column for each year becomes a row for each year', async () => {
    const years = Array.from({ length: 12 }, (_, i) => 2010 + i);
    const r = await clean(`place,${years.join(',')}\nA,${years.map((y) => y * 2).join(',')}\nB,${years.map(() => '..').join(',')}\n`);
    assert.deepEqual([r.rows.length, r.rows[0], r.rows[1], r.rows[13]], [25, 'place,year,value', 'A,2010,4020', 'B,2010,']);
    assert.match(r.card.changes[0], /12 year columns turned into "year" and "value": 2 rows became 24/);
    assert.match((await clean(`place,${years.map((y) => `${y} [YR${y}]`).join(',')}\nA,${years.join(',')}\n`)).rows[1], /^A,2010,2010$/);
  });

  test('what is ambiguous is left as it was, and reported', () => each<[given: string, said: RegExp, row: string]>([
    ['day,n\n03/04/2026,1\n05/04/2026,2\n', /"day" left as text: 03\/04\/2026 could be day or month first/, '03/04/2026,1'],
    ['day,n\n13/04/2026,1\n05/04/2026,2\n', /"day": dates read as day first/, '2026-04-13,1'],
    ['a;n\nx;1,234\ny;5,678\n', /"n" left as text: "1,234" could be thousands or decimals/, 'x,"1,234"'],
    [`a,n\n${'x,1\n'.repeat(20)}x,about 5\n`, /"n" left as text: 1 value not a number, such as "about 5"/, 'x,1'],
  ], async ([given, said, row]) => {
    const r = await clean(given);
    assert.match(r.card.changes.at(-1), said);
    assert.equal(r.rows[1], row);
  }));

  test('money is read as a number when one currency sign is on every value', () => each<[values: string[], want: string[] | 'as it was', said: RegExp]>([
    [['$1,234.50', '-$5', '$-6', 'N/A'], ['1234.50', '-5', '-6', ''], /"price": thousands separators removed; "\$" removed, so 12 means \$12; "N\/A" read as missing$/],
    [['5.50 €', '-7€', '\u22128 €'], ['5.50', '-7', '-8'], /"€" removed.*minus sign/],
    [['€1.234,50', '€2'], ['1234.50', '2'], /commas read as decimal points; "€" removed/],
    [['$5', '£6', '$7'], 'as it was', /"price" left as text: it mixes "\$", "£"/],
    [['$5', '6', '$7'], 'as it was', /"price" left as text: only some of its values have a "\$"/],
    [['$1,234', '$5,678'], 'as it was', /"price" left as text: "1,234" could be thousands or decimals/],
  ], async ([values, want, said]) => {
    const r = await clean(`item;price\n${values.map((v, i) => `i${i};${v}`).join('\n')}\n`);
    assert.deepEqual(r.rows.slice(1).map((l) => l.replace(/^i\d+,/, '').replaceAll('"', '')), want === 'as it was' ? values : want);
    assert.match(r.card.changes.at(-1), said);
    assert.equal('price' in r.card.measures, want !== 'as it was');
  }));

  test('a column that is mostly numbers is never left as text without saying so', () => each<[values: string[], change: string | null]>([
    [['10', '12', '14', 'S', 'M'], '"n" left as text: 2 values not a number, such as "S", "M"'],
    [['1,5', '2,7'], '"n" left as text: 2 values not a number, such as "1,5", "2,7"'],
    [['€1,50', '€2,70'], '"n" left as text: 2 values not a number, such as "€1,50", "€2,70"'],
    [['12%', '13', '14'], '"n" left as text: 1 value not a number, such as "12%"'],
    [['007', '008'], null], [['Q1', 'Q2'], null], [['10-14', '15-19'], null], [['1', 'S', 'M'], null],
  ], async ([values, change]) => {
    const { card } = await clean(`a,n\n${values.map((v) => `x,"${v}"`).join('\n')}\n`);
    assert.deepEqual(card.changes, change ? [change] : []);
  }));

  test('missing signs among dates, and in a column of nothing else, are blanked and reported', async () => {
    const iso = await clean('day,n\n2024-01-01,1\nN/A,2\n2024-01-03,3\n');
    assert.deepEqual(iso.rows.slice(1), ['2024-01-01,1', ',2', '2024-01-03,3']);
    assert.deepEqual(iso.card.changes, ['"day": "N/A" read as missing', '"day" says when, and is blank in 1 of 3 rows']);
    assert.equal(iso.card.time.field, 'day');
    assert.equal((await clean('day,n\n13/04/2026,1\n-,2\n')).card.changes[0], '"day": dates read as day first; "-" read as missing');
    const none = await clean('a,b,n\nx,NaN,1\ny,n/a,2\nz,,3\n');
    assert.deepEqual(none.rows.slice(1), ['x,,1', 'y,,2', 'z,,3']);
    assert.deepEqual(none.card.changes, ['"b" has no values: "NaN", "n/a" read as missing']);
    assert.deepEqual([none.card.time, Object.keys(none.card.measures)], [undefined, ['n']]);
  });

  test('whole numbers too long for a data source stay text', async () => {
    const id = '123456789012345678901';
    const r = await clean(`ref,n\n${id},9223372036854775807\n2,-9223372036854775808\n`);
    assert.equal(r.rows[1], `${id},9223372036854775807`);
    assert.deepEqual(r.card.changes, [`"ref" left as text: "${id}" is too long to store as a whole number`]);
    assert.deepEqual(Object.keys(r.card.measures), ['n']);
  });

  test('a file that is not a table is refused, with the reason', () => each<[given: string | Buffer, why: RegExp]>([
    ['', /can't use given\.csv: the file is empty/],
    ['a,b,c\n', /column names but no rows/],
    ['a\n1\n2\n', /only one column/],
    ['[{"a": 1, "b": 2}]', /it is JSON\. Save it as a CSV first/],
    [Buffer.from('PK\x03\x04'), /workbook or zip/],
    ['FR,France,2020,67.5\nDE,Germany,2020,83.2\nNA,Namibia,2020,2.5\n', /no header row: line 1 has numbers/],
    ['a,b\n1,2\n3,4\n5\n6,7\n8,9\n', /1 of its 4 rows|1 of its 5 rows/],
  ], async ([given, why]) => assert.match((await clean(given)).error, why)));

  test('a few rows with the wrong number of cells are left out, and reported', async () => {
    const { card } = await clean(`a,b\n${'1,2\n'.repeat(40)}1,2,3\n1,2\n`);
    assert.match(card.changes[0], /1 row left out, with the wrong number of cells: line 42/);
  });

  test('the draft card: grain, forecasts, totals and rates', async () => {
    const lines = ['place,kind,year,period,people,median_age,net_migration'];
    for (let year = 2020; year < 2030; year++) {
      const period = year < 2024 ? 'estimate' : 'projection';
      const n = year - 2000;
      lines.push(`World,world,${year},${period},${n * 10},30,0`, `North,region,${year},${period},${n * 7},30,1`, `South,region,${year},${period},${n * 5},30,2`);
      for (const [place, share] of [['A', 4], ['B', 5], ['C', 1]]) lines.push(`${place},country,${year},${period},${n * Number(share)},30,0`);
    }
    const { card } = await clean(lines.join('\n'), '--source', 'https://example.org/people');
    assert.deepEqual(card, {
      source: { status: 'supplied', url: 'https://example.org/people' }, changes: [], grain: ['place', 'year'],
      time: { field: 'year', forecast_from: 2024, flag: { field: 'period', value: 'projection' } },
      levels: { field: 'kind', total: 'world', adds_up: ['country'] },
      measures: { people: { kind: null, unit: null }, median_age: { kind: 'rate', unit: null }, net_migration: { kind: null, unit: null } },
    });
  });

  test('the draft card: a total among the rows it totals, no source, and years to come', async () => {
    const lines = ['sport,year,fans'];
    for (let year = 2022; year < 2030; year++) lines.push(`Total,${year},${year}`, `Rugby,${year},${year - 500}`, `Golf,${year},400`, `Darts,${year},100`);
    const { card } = await clean(lines.join('\n'));
    assert.deepEqual([card.source, card.time, card.levels], [{ status: 'unknown' }, { field: 'year', forecast_from: 2027 }, { field: 'sport', total: 'Total', adds_up: 'rest' }]);
    assert.equal((await clean('team,points\nReds,10\nBlues,4\nGreens,6\n')).card.levels, undefined, '4 + 6 = 10 could be chance');
    assert.deepEqual((await clean('a,b\nx,1\ny,2\n', '--source', 'The register, 2025')).card.source, { status: 'supplied', credit: 'The register, 2025' });
  });

  test('the draft card: blanks in the time column', async () => {
    const lines = ['sport,year,kind,fans'];
    for (let year = 2022; year < 2030; year++) {
      const kind = year < 2027 ? 'actual' : 'forecast';
      lines.push(`Total,${year},${kind},${year}`, `Rugby,${year},${kind},${year - 500}`, `Golf,${year},${kind},400`, `Darts,${year},${kind},100`);
    }
    const { card } = await clean([...lines, 'Total,,forecast,9', 'Total,..,forecast,9', 'Chess,,actual,9'].join('\n'));
    assert.deepEqual(card.time, { field: 'year', forecast_from: 2027, flag: { field: 'kind', value: 'forecast' } });
    assert.deepEqual(card.levels, { field: 'sport', total: 'Total', adds_up: 'rest' });
    assert.deepEqual(Object.keys(card.measures), ['fans']);
    assert.deepEqual(card.grain, [], 'two Total rows have no year, so nothing names one row');
    assert.equal(card.changes.at(-1), '"year" says when, and is blank in 3 of 35 rows');
    assert.equal((await clean('closed_date,year,n\n2024-01-01,2020,1\n,2021,2\n')).card.time.field, 'year', 'a full column comes first');
  });

  test('make_tdsx.py refuses what would publish a useless data source', { skip: noHyper() }, () => each<[text: string, why: RegExp | null, types?: RegExp]>([
    ['a,b\n', /0 rows and 2 column/],
    ['a;b\n1;2\n', /1 rows and 1 column/],
    ['a,b\nx,1.5\ny,NaN\n', /"b" holds NaN/],
    ['a,b\nx\n', /row 2 has a different number of cells/],
    ['a,b\nx,1.5\nnan,\n', null, /a: TEXT/], // "nan" in a text column is text
    // A long ID is not rounded, and an empty column is empty text.
    ['id,most,empty\n123456789012345678901,9223372036854775807,\n2,-9223372036854775808,\n', null, /id: TEXT\s+most: BIG_INT\s+empty: TEXT/],
  ], async ([text, why, types]) => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, 'a.csv'), text);
    const { status, stdout, stderr } = await python('tools/make_tdsx.py', path.join(dir, 'a.csv'), path.join(dir, 'a.tdsx'));
    assert.deepEqual([!status, fs.existsSync(path.join(dir, 'a.tdsx'))], [!why, !why], stderr);
    assert.match(why ? stderr : stdout, why ?? types!);
  }));
});
