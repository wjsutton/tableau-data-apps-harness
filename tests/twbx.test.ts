import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { noHyper, python, tmpDir } from './helpers.ts';

function twbx(...args: string[]) {
  const r = spawnSync('python3', ['-B', 'tools/twbx.py', ...args], { encoding: 'utf8' });
  return { status: r.status, out: JSON.parse(r.stdout || 'null'), stderr: r.stderr };
}

const TWB = `<?xml version='1.0' encoding='utf-8'?><workbook version='18.1'><datasources><datasource caption='Races' name='federated.1'>
  <connection class='federated'><named-connections><named-connection name='x'><connection class='excel-direct'/></named-connection></named-connections><relation name='Sheet1' type='table'/></connection>
  <column name='[Calculation_1]' caption='Pace' datatype='real'><calculation formula='SUM([Time]) / [Calculation_2]'/></column>
  <column name='[Calculation_2]' caption='Miles 日本' datatype='real'><calculation formula='{FIXED [Name]: MAX([Mile])}'/></column>
  <extract enabled='true'/></datasource></datasources>
  <worksheets><worksheet name='Grid'><table><view><filter column='[federated.1].[none:Gender:nk]'/></view><panes><pane><mark class='Bar'/></pane></panes>
  <rows>[federated.1].[avg:Calculation_1:qk]</rows><cols/></table></worksheet></worksheets>
  <dashboards><dashboard name='Main'><size maxwidth='900' maxheight='600'/><zones><zone name='Grid'/></zones></dashboard></dashboards>
  <actions><action caption='Pick a runner' name='[Action1]'><activation type='on-select'/><source dashboard='Main' worksheet='Grid'/><command command='tsc:tsl-filter'/></action></actions></workbook>`;

test('unpack, profile and structure describe a workbook', () => {
  const dir = tmpDir('twbx-');
  fs.writeFileSync(path.join(dir, 'in.twb'), TWB);
  fs.writeFileSync(path.join(dir, 'in.csv'), '\ufeffname,mile\nMeb,1\n');
  const zip = path.join(dir, 'w.twbx');
  python('-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w")\nz.write(sys.argv[2],"w.twb")\nfor n in ("Data/r.csv","a.tsv","b.txt","../../escape.csv"): z.write(sys.argv[3],n)', zip, path.join(dir, 'in.twb'), path.join(dir, 'in.csv'));

  const out = path.join(dir, 'a', 'b');
  const unpacked = twbx('unpack', zip, '--out', out);
  assert.equal(unpacked.status, 0, unpacked.stderr);
  assert.equal(unpacked.out.main_twb_path, path.join(out, 'w.twb'));
  assert.deepEqual(unpacked.out.files.slice(0, 4).map((f: any) => [f.path, f.category]), [['w.twb', 'twb'], ['Data/r.csv', 'data'], ['a.tsv', 'data'], ['b.txt', 'data']]);
  assert.ok(!fs.existsSync(path.join(dir, 'escape.csv')), 'a file left the output folder');
  assert.deepEqual(twbx('profile', out).out.csv.find((c: any) => c.file === path.join('Data', 'r.csv')).columns, ['name', 'mile']);

  const s = twbx('structure', unpacked.out.main_twb_path).out;
  assert.deepEqual([s.data_sources[0].connections, s.data_sources[0].extract], [['excel-direct'], true]);
  assert.deepEqual(s.calculated_fields.map((c: any) => [c.name, c.formula, c.lod]), [['Pace', 'SUM([Time]) / [Miles 日本]', false], ['Miles 日本', '{FIXED [Name]: MAX([Mile])}', true]]);
  assert.deepEqual([s.worksheets[0].rows, s.worksheets[0].filters, s.dashboards[0].worksheets], [['Pace'], ['Gender'], ['Grid']]);
  assert.deepEqual(s.actions, [{ name: 'Pick a runner', on: 'on-select', from: 'Grid', does: 'tsc:tsl-filter' }]);
});

test('profile reads delimited text, and lists every file it cannot read', () => {
  const dir = tmpDir('twbx-');
  const files = { 'w.twb': TWB, 'a.tsv': '"name, full"\tmile\nMeb\t1\n', 'b.txt': '\ufeffname;mile\nMeb;1\n', 'c.TXT': 'name|mile\n', 'd.txt': 'name,mile\n', 'notes.txt': 'Made with care\n', 'places.kml': '<kml/>', 'logo.png': 'x' };
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  const { out } = twbx('profile', dir);
  assert.deepEqual(out.csv, [
    { file: 'a.tsv', columns: ['name, full', 'mile'], delimiter: '\t' },
    { file: 'b.txt', columns: ['name', 'mile'], delimiter: ';' },
    { file: 'c.TXT', columns: ['name', 'mile'], delimiter: '|' },
    { file: 'd.txt', columns: ['name', 'mile'], delimiter: ',' },
  ]);
  assert.deepEqual(out.unsupported.map((f: any) => f.file), ['notes.txt', 'places.kml']);
});

test('failures are one line of JSON and exit 1, before anything is fetched', () => {
  const dir = tmpDir('twbx-');
  for (const args of [['unpack', path.join(dir, 'none.twbx'), '--out', dir], ['structure', path.join(dir, 'none.twb')], ['download', '../x', '--out', dir], ['all', 'Book1']]) {
    const r = twbx(...args);
    assert.deepEqual([r.status, r.out.success], [1, false], args.join(' '));
  }
});

const MAKE_HYPER = `import sys, datetime as d
from tableauhyperapi import *
D = d.datetime(1899, 12, 30)
rows = [["Lap 1", "1", "007", "2.5", D + d.timedelta(seconds=291), d.datetime(2024, 4, 21, 9), "x"],
        ["Lap 2", "DNF", "010", "3", D + d.timedelta(hours=25, seconds=0.5), None, "x"],
        ["Lap 2.5", "2", None, "", None, d.datetime(2024, 4, 22), "x"],
        ["Lap 2.5", "2", None, "", None, d.datetime(2024, 4, 22), "x"]]
cols = [("Lap label", SqlType.text()), ("Place", SqlType.text()), ("code", SqlType.text()), ("amount", SqlType.text()),
        ("Split Time", SqlType.timestamp()), ("started", SqlType.timestamp()), ("same", SqlType.text())]
with HyperProcess(Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU, parameters={"log_config": ""}) as h:
    with Connection(h.endpoint, sys.argv[1], CreateMode.CREATE_AND_REPLACE) as c:
        c.catalog.create_schema("Extract")
        big = TableDefinition(TableName("Extract", "Extract"), [TableDefinition.Column(n, t) for n, t in cols])
        small = TableDefinition(TableName("Extract", "Notes"), [TableDefinition.Column("note", SqlType.text())])
        for t, r in ((big, rows), (small, [["hi"]])):
            c.catalog.create_table(t)
            with Inserter(c, t) as i:
                i.add_rows(r)
                i.execute()`;

test('to-csv writes the biggest table with real types and flags what a human should check', { skip: noHyper() }, () => {
  const dir = tmpDir('twbx-');
  const hyper = path.join(dir, 'x.hyper');
  python('-c', MAKE_HYPER, hyper);
  const csv = path.join(dir, 'out', 'x.csv');
  const r = twbx('to-csv', hyper, '--out', csv);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.out.rows, 4);
  assert.deepEqual(r.out.renamed, { 'Lap label': 'lap_label', Place: 'place', 'Split Time': 'split_time_seconds' }, 'snake_case names, traced back to the originals');
  assert.equal(fs.readFileSync(csv, 'utf8').replace(/\r/g, ''), [
    'lap_label,place,code,amount,split_time_seconds,started,same',
    'Lap 1,1,007,2.5,291,2024-04-21T09:00:00,x',
    'Lap 2,DNF,010,3.0,90000.5,,x',
    'Lap 2.5,2,,,,2024-04-22T00:00:00,x',
    'Lap 2.5,2,,,,2024-04-22T00:00:00,x', ''].join('\n'));
  const col = Object.fromEntries(r.out.columns.map((c: any) => [c.name, c]));
  assert.deepEqual(Object.values(col).map((c: any) => c.type), ['text', 'text', 'text', 'number', 'seconds', 'datetime', 'text']);
  assert.deepEqual([col.split_time_seconds.min, col.split_time_seconds.max, col.split_time_seconds.nulls], [291, 90000.5, 2]);
  assert.deepEqual(col.place.top, { 2: 2, 1: 1, DNF: 1 });
  const warned = (re: RegExp) => assert.ok(r.out.warnings.some((w: string) => re.test(w)), `${re} in ${r.out.warnings.join(' | ')}`);
  warned(/^2 tables; wrote "Extract"."Extract".*"Extract"."Notes" \(1 rows\)/);
  warned(/"lap_label": every value is "Lap <number>"; the numbers run 1 to 2.5; not whole: Lap 2.5/);
  warned(/"place": 3 values are numbers and 1 are not \(DNF\)/);
  warned(/"split_time_seconds": 1 values have fractions of a second/);
  warned(/"same" has one value in every row/);
  warned(/^1 rows are exact copies/);
  assert.equal(r.out.warnings.length, 6);
});

test('to-csv names are lower-case snake_case, unique, and never start with a digit', () => {
  const names = ['First Name', 'Split Time', 'first_name', '2nd Half', '%', 'Année (km)'];
  const out = python('-c', 'import sys, json; sys.path.insert(0, "tools"); from twbx import snake; print(json.dumps(snake(sys.argv[1:])))', ...names);
  assert.deepEqual(JSON.parse(out), ['first_name', 'split_time', 'first_name_2', 'c_2nd_half', 'column', 'année_km']);
});

test('to-csv fails as one line of JSON without a .hyper file', () => {
  const dir = tmpDir('twbx-');
  for (const args of [['to-csv', path.join(dir, 'none.hyper'), '--out', path.join(dir, 'x.csv')], ['to-csv', path.join(dir, 'none.hyper')]]) {
    const r = twbx(...args);
    assert.deepEqual([r.status, r.out.success], [1, false], args.join(' '));
  }
});
