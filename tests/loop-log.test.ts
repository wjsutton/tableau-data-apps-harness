import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loopLog } from '../tools/loop-log.ts';

test('loopLog puts speed, tests and critique side by side, and says what is missing', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-log-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const write = (f: string, v: unknown) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), JSON.stringify(v));
  };
  const perf = {
    metrics: [{ id: 'query_time', p75: 0.8 }, { id: 'data_ready', p75: 7 }],
    phases: [{ id: 'tableau_load', p75: 4.4 }],
    samples: [{ metrics: { data_ready: 7, tableau_load: 4.4 } }],
    warnings: [],
  };
  write('performance-01.json', perf);
  write('performance-final.json', { ...perf, warnings: ['too early'] });
  write('critique-01.json', {
    score: 78, ethics_cap_applied: false, domains: [{ domain_name: 'Layout', score: 7 }],
    fixes: [{ id: 'F1', severity: 'high', area: 'Layout', issue: 'Too small' }], regressions: [], previous_fixes_verified: [],
  });
  write('critique-02.json', { score: 81, ethics_cap_applied: true, domains: [], fixes: [], regressions: [], previous_fixes_verified: [{ id: 'F1', status: 'not_fixed' }] });
  write('screenshots/loop-01/manifest.json', [{ file: 'full.png', checks: [{ check: { text: 'Men' }, ok: true, found: 'Men' }, { check: { text: 'Women' }, ok: false, found: 'nothing' }] }]);

  const log = loopLog(dir, { pass_threshold: 95, target_query_s: 1, target_app_s: 2.5 });
  assert.match(log, /\| 01 \| 78 \| 0\.80 s \| 7\.00 s \| 2\.60 s \(missed\) \| 1 of 2 \|/);
  assert.match(log, /\| 02 \| 81 \(ethics cap\) \| not measured \| not measured \| not measured \| not tested \|/);
  assert.match(log, /\| final\* \| no critique \| 0\.80 s/);
  assert.match(log, /Fix F1 \(high, Layout\): Too small/);
  assert.match(log, /Earlier fix F1: not fixed/);
  assert.match(log, /A missed speed target is reported, but doesn't cause another loop/);
  assert.match(log, /Failed check in full\.png: \{"text":"Women"\}/);
});
