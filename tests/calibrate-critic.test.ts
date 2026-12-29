import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { criticPrompt } from '../tools/calibrate-critic.mjs';
import { tmpDir } from './helpers.ts';

/** A saved run outside runs/, with what a Critic may see and what it may not. */
function saved(root: string): string {
  const run = path.join(root, 'saved', '2026-01-01-007-ferries');
  for (const f of ['data-profile.md', 'style-guide.md', 'user-asks.md', 'claims.json', 'quotes.json', 'data/ferries.csv', 'data/ferries.tdsx', 'screenshots/loop-02/full.png', 'screenshots/loop-01/full.png',
    'tmp/loop-02/app/x.js', 'gates/data-02-9.json', 'gates/data-02-10.json', 'gates/a11y-02-1.json', 'critique-01.json', 'critique-02-a.json', 'loop-log.md', 'direction.md', 'use-02/a/desktop-01-00-opening.png']) {
    fs.mkdirSync(path.dirname(path.join(run, f)), { recursive: true });
    fs.writeFileSync(path.join(run, f), 'x');
  }
  fs.mkdirSync(path.join(run, 'story'));
  fs.writeFileSync(path.join(run, 'story', '02_audience_profile.md'), '**Audience summary:** People who miss ferries.\n\nMore.\n');
  return run;
}
const listed = (dir: string) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/')).sort();

test('--prepare gives each Critic its own copy and prompt, leaves the saved run alone and starts nothing', () => {
  const root = tmpDir('calibrate-');
  const run = saved(root);
  const before = listed(run);
  const calibrate = (...args: string[]) => spawnSync(process.execPath, [path.resolve('tools/calibrate-critic.mjs'), '--run', run, '--loop', '02', ...args], { cwd: root, encoding: 'utf8' });
  const r = calibrate('--n', '2', '--model', 'haiku', '--label', 'haiku', '--prepare');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, 'runs/cal-haiku-1/prompt.txt\nruns/cal-haiku-2/prompt.txt\n');
  assert.deepEqual(listed(run), before);
  const copy = path.join(root, 'runs', 'cal-haiku-2');
  assert.deepEqual(listed(copy), ['claims.json', 'data-profile.md', 'data/ferries.csv', 'data/ferries.tdsx', 'gates/data-02-10.json', 'prompt.txt', 'quotes.json', 'screenshots/loop-02/full.png', 'style-guide.md', 'tmp/loop-02/app/x.js', 'user-asks.md'],
    'the extract for use-app.ts, the last Data Gate, and no score, direction or earlier loop');
  assert.equal(fs.readFileSync(path.join(copy, 'prompt.txt'), 'utf8'), [
    'Run folder: `runs/cal-haiku-2`', 'Loop: 02', 'Output: `runs/cal-haiku-2/critique-02-a.json`', 'Goal: visualise the given dataset in the best possible way', '**Audience summary:** People who miss ferries.', '',
    "Read (paths within the run folder): `data-profile.md`, `data/ferries.csv`, `style-guide.md`, `screenshots/loop-02/`, the app's code in `tmp/loop-02/app/`, `gates/data-02-10.json`, `claims.json`, `quotes.json`, `user-asks.md`.",
  ].join('\n'));
  assert.match(calibrate('--label', 'haiku', '--prepare').stderr, /is there already: choose another --label/);
  assert.equal(calibrate('--label', 'opus', '--prepare', '--n', '1').status, 0, 'a second set sits beside the first');
  assert.equal(r.stderr, '');
  fs.rmSync(path.join(run, 'data', 'ferries.tdsx'));
  assert.match(calibrate('--label', 'bare', '--prepare').stderr, /no \.tdsx, so the Critics can't use the app/);
  assert.match(calibrate('--label', 'a/b', '--prepare').stderr, /--label and --model take/);
});

test('without app code, the Critic is told to leave the fixes out', () => {
  const root = tmpDir('calibrate-');
  fs.mkdirSync(path.join(root, 'cal-old-1'));
  assert.match(criticPrompt({ id: 'cal-old-1', loop: '01', goal: 'g', audience: '' }, root), /Goal: g\n\nRead [^]*no app code is available/);
});
