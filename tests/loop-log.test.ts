import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import { loopLog } from '../tools/loop-log.ts';
import { tmpDir } from './helpers.ts';

test('loopLog puts speed, tests and critique side by side, and says what is missing', () => {
  const dir = tmpDir('loop-log-');
  const write = (f: string, v: unknown) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v));
  const perf = {
    metrics: [{ id: 'query_time', p75: 0.8 }, { id: 'data_ready', p75: 7 }],
    phases: [{ id: 'tableau_load', p75: 4.4 }],
    samples: [{ metrics: { data_ready: 7, tableau_load: 4.4 } }],
    warnings: [],
  };
  write('performance-01.json', perf);
  write('performance-final.json', { ...perf, warnings: ['too early'] });
  write('critique-01.json', {
    score: 78, band: 'On the Right Track', ethics_cap_applied: false, domains: [{ domain_name: 'Layout', score: 7 }],
    fixes: [{ id: 'F1', severity: 'high', area: 'Layout', issue: 'Too small' }], regressions: [], previous_fixes_verified: [],
  });
  write('critique-02.json', { score: 81, band: 'Vizzy Good', ethics_cap_applied: true, domains: [], fixes: [], regressions: [{ severity: 'medium', description: 'x' }], previous_fixes_verified: [{ id: 'F1', status: 'not_fixed' }] });
  fs.mkdirSync(path.join(dir, 'screenshots', 'loop-01'), { recursive: true });
  write('screenshots/loop-01/manifest.json', [{ file: 'full.png', checks: [{ check: { text: 'Men' }, ok: true, found: 'Men' }, { check: { text: 'Women' }, ok: false, found: 'nothing' }] }]);

  const log = loopLog(dir, { pass_threshold: 95, target_query_s: 1, target_app_s: 2.5 });
  for (const line of [
    /\| 01 \| 78 \| 0\.80 s \| 7\.00 s \| 2\.60 s \(missed\) \| 1 of 2 \|/,
    /\| 02 \| 81 \(ethics cap\) \| not measured \| not measured \| not measured \| not tested \|/,
    /\| final\* \| no critique \| 0\.80 s/,
    /Fix F1 \(high, Layout\): Too small/,
    /\*\*Score:\*\* 78, On the Right Track, no ethics cap\. \*\*Open fixes:\*\* 1 high, 0 medium, 0 low\. \*\*Regressions:\*\* 0 high, 0 medium, 0 low\./,
    /\*\*Score:\*\* 81, Vizzy Good, ethics cap applied\. \*\*Open fixes:\*\* 0 high, 0 medium, 0 low\. \*\*Regressions:\*\* 0 high, 1 medium, 0 low\./,
    /Earlier fix F1: not fixed/,
    /A missed speed target is reported, but doesn't cause another loop/,
    /Failed check in full\.png: \{"text":"Women"\}/,
  ]) assert.match(log, line);
});
