import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import { bestLoop, loopLog, movesTried } from '../tools/loop-log.ts';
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
  write('performance-01.json', { ...perf, samples: [{ metrics: { data_ready: 7, tableau_load: 4.4, app_title: 1.1 } }] });
  write('performance-final.json', { ...perf, warnings: ['too early'] });
  write('critique-01.json', {
    score: 78, band: 'On the Right Track', ethics_cap_applied: false, domains: [{ domain_name: 'Layout', score: 7 }],
    fixes: [{ id: 'F1', severity: 'high', area: 'Layout', issue: 'Too small' }], regressions: [], previous_fixes_verified: [],
  });
  write('critique-02.json', { score: 81, panel_mean: 80, band: 'Vizzy Good', ethics_cap_applied: true, domains: [], fixes: [], regressions: [{ severity: 'medium', description: 'x' }], previous_fixes_verified: [{ id: 'F1', status: 'not_fixed' }] });
  fs.mkdirSync(path.join(dir, 'screenshots', 'loop-01'), { recursive: true });
  write('screenshots/loop-01/manifest.json', [{ file: 'full.png', checks: [{ check: { text: 'Men' }, ok: true, found: 'Men' }, { check: { text: 'Women' }, ok: false, found: 'nothing' }] }]);

  const log = loopLog(dir, { pass_threshold: 95, target_query_s: 1, target_app_s: 2.5 });
  for (const line of [
    /\| 01 \| 78 \| 0\.80 s \| 5\.50 s \| 7\.00 s \| 2\.60 s \(missed\) \| 1 of 2 \|/,
    /\| 02 \| 81 \(ethics cap\) \| not measured \| not measured \| not measured \| not measured \| not tested \|/,
    /\| final\* \| no critique \| 0\.80 s \| not measured \| 7\.00 s/,
    /Fix F1 \(high, Layout\): Too small/,
    /\*\*Score:\*\* 78, On the Right Track, no ethics cap\. \*\*Open fixes:\*\* 1 high, 0 medium, 0 low\. \*\*Regressions:\*\* 0 high, 0 medium, 0 low\./,
    /\*\*Score:\*\* 81, Vizzy Good, panel mean 80\.0, ethics cap applied\. \*\*Open fixes:\*\* 0 high, 0 medium, 0 low\. \*\*Regressions:\*\* 0 high, 1 medium, 0 low\./,
    /Earlier fix F1: not fixed/,
    /A missed speed target is reported, but doesn't cause another loop/,
    /Failed check in full\.png: \{"text":"Women"\}/,
  ]) assert.match(log, line);
});

test("each loop shows the Art Director's move and what became of it, and --moves prints them without a score", () => {
  const dir = tmpDir('moves-');
  const write = (f: string, v: unknown) => fs.writeFileSync(path.join(dir, f), typeof v === 'string' ? v : JSON.stringify(v));
  assert.equal(movesTried(dir), 'No move tried yet');
  for (const l of ['01', '02', '03', '04']) fs.mkdirSync(path.join(dir, 'screenshots', `loop-${l}`), { recursive: true });
  const move = (what: string | null, last_move?: string) => ({ last_move, biggest_move: what && { what } });
  write('art-01.json', move('One tide line for all ferries'));
  write('art-02.json', move('Fade the late boats', 'keep'));
  write('art-03.json', move('End on the empty pier', 'none'));
  write('art-04.json', move('Not built yet'));
  write('build-log.md', '# Log\n\n## Loop 02 (Move)\n- fine\n\n## Loop 03\n- Move put back: the counted boats went pale\n');
  write('critique-03.json', { score: 86, band: 'Vizzy Good', domains: [], fixes: [{ id: 'F8', also: [{ id: 'F9' }], severity: 'low', area: 'Layout', issue: 'x' }], regressions: [], previous_fixes_verified: [] });
  const tried = movesTried(dir);
  assert.equal(tried, 'Loop 02: One tide line for all ferries (kept)\nLoop 03: Fade the late boats (put back: the counted boats went pale)\nLoop 04: End on the empty pier');
  const log = loopLog(dir, { pass_threshold: 95, target_query_s: 1, target_app_s: 2.5 });
  assert.match(log, /## Loop 03\n\n\*\*Art Director's move offered to this loop:\*\* Fade the late boats \(put back/);
  assert.match(log, /Fix F8, F9 \(low/);
});

test('the best loop: a small regression is repaired, not a reason to publish a weaker loop', () => {
  type L = { mean: number; high?: boolean; regressions?: string[]; cap?: boolean; failed?: Record<string, number> };
  const best = (...loops: L[]) => {
    const dir = tmpDir('best-');
    loops.forEach((l, i) => {
      const n = `0${i + 1}`;
      fs.writeFileSync(path.join(dir, `critique-${n}.json`), JSON.stringify({ score: Math.round(l.mean), panel_mean: l.mean, ethics_cap_applied: !!l.cap, fixes: l.high ? [{ severity: 'high' }] : [], regressions: (l.regressions ?? []).map((severity) => ({ severity, description: `lost ${severity}` })) }));
      fs.mkdirSync(path.join(dir, 'screenshots', `loop-${n}`), { recursive: true });
      fs.writeFileSync(path.join(dir, 'screenshots', `loop-${n}`, 'manifest.json'), JSON.stringify(Object.entries(l.failed ?? {}).map(([file, bad]) => ({ file, checks: Array(bad).fill({ ok: false }) }))));
    });
    const b = bestLoop(dir, 1)!;
    return [b.loop, ...b.repair];
  };
  // The build of 28 Dec 2026: loop 03 was better and lost one hint on a phone.
  assert.deepEqual(best({ mean: 83.9, high: true }, { mean: 87.2, high: true }, { mean: 88.1, high: true, regressions: ['medium', 'low'] }), ['03', 'lost medium']);
  assert.deepEqual(best({ mean: 88 }, { mean: 87.2 }), ['02'], 'the later of two that score alike');
  assert.deepEqual(best({ mean: 88 }, { mean: 87.2, regressions: ['medium'] }), ['01'], 'but not if it lost something');
  assert.deepEqual(best({ mean: 88 }, { mean: 87.5, regressions: ['low'] }), ['02'], 'a low one alone changes nothing');
  assert.deepEqual(best({ mean: 84 }, { mean: 90, regressions: ['high'] }), ['01']);
  assert.deepEqual(best({ mean: 84 }, { mean: 90, high: true }), ['01'], 'an open high fix, when another loop has none');
  assert.deepEqual(best({ mean: 84 }, { mean: 90, cap: true }), ['01']);
  assert.deepEqual(best({ mean: 84, failed: { full: 0 } }, { mean: 90, failed: { full: 1 } }), ['01']);
  assert.deepEqual(best({ mean: 84, failed: { full: 0 } }, { mean: 90, failed: { full: 0, 'only-all': 1 } }), ['02'], 'a picture only one of them has is not compared');
  assert.deepEqual(best({ mean: 84, cap: true }, { mean: 82, cap: true }), ['01'], 'none qualifies: the highest');
  assert.equal(bestLoop(tmpDir('best-none-'), 1), null);
});
