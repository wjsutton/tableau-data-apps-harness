import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpDir } from './helpers.ts';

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
  const made = spawnSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w")\nz.write(sys.argv[2],"w.twb");z.write(sys.argv[3],"Data/r.csv");z.write(sys.argv[3],"../../escape.csv")', zip, path.join(dir, 'in.twb'), path.join(dir, 'in.csv')]);
  assert.equal(made.status, 0, String(made.stderr));

  const out = path.join(dir, 'a', 'b');
  const unpacked = twbx('unpack', zip, '--out', out);
  assert.equal(unpacked.status, 0, unpacked.stderr);
  assert.equal(unpacked.out.main_twb_path, path.join(out, 'w.twb'));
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
  const zip = path.join(dir, 'w.twbx');
  spawnSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1],"w")\nfor n in ("a.tsv","b.txt"): z.writestr(n,"x")', zip]);
  assert.deepEqual(twbx('unpack', zip, '--out', path.join(dir, 'out')).out.files.map((f: any) => f.category), ['data', 'data']);
});

test('failures are one line of JSON and exit 1, before anything is fetched', () => {
  const dir = tmpDir('twbx-');
  for (const args of [['unpack', path.join(dir, 'none.twbx'), '--out', dir], ['structure', path.join(dir, 'none.twb')], ['download', '../x', '--out', dir], ['all', 'Book1']]) {
    const r = twbx(...args);
    assert.deepEqual([r.status, r.out.success], [1, false], args.join(' '));
  }
});
