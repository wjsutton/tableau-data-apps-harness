// Guards our one change to Tableau's vendored scripts: apply_plan.py must accept Windows paths and still refuse to leave its folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpDir } from './helpers.ts';

test('apply_plan edits and renames inside the folder, and refuses paths outside it', () => {
  const dir = tmpDir('data-app-');
  const ws = path.join(dir, 'ws');
  fs.mkdirSync(path.join(ws, 'Data App Name'), { recursive: true });
  fs.writeFileSync(path.join(ws, 'Data App Name/app.twb'), 'TODO App Name');
  const plan = path.join(dir, 'plan.json');
  const apply = (value: unknown) => {
    fs.writeFileSync(plan, JSON.stringify(value));
    return spawnSync('python3', ['-B', 'vendor/tableau-data-app/scripts/apply_plan.py', ws, plan], { encoding: 'utf8' });
  };

  const ok = apply({
    edits: [{ file: 'Data App Name/app.twb', replacements: [{ find: 'TODO App Name', replace: 'My App' }] }],
    renames: [{ from: 'Data App Name', to: 'My App' }],
  });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(fs.readFileSync(path.join(ws, 'My App/app.twb'), 'utf8'), 'My App');

  const outside = apply({ edits: [{ file: '../plan.json', replacements: [] }] });
  assert.equal(outside.status, 1);
  assert.match(outside.stderr, /escapes the unzip directory/);
});
