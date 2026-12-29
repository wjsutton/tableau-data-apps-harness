import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { runTool, tmpDir } from './helpers.ts';

test('two panels are told apart only when the gap is wider than chance, and repeats of a calibration are one panel', () => {
  const repo = tmpDir('panels-');
  const save = (run: string, file: string, score: number) => {
    fs.mkdirSync(path.join(repo, 'runs', run), { recursive: true });
    fs.writeFileSync(path.join(repo, 'runs', run, file), JSON.stringify({ domains: [1, 2, 3, 4, 5, 6, 7].map((domain_id) => ({ domain_id, score })) }));
  };
  for (const [seat, a, b, c] of [['a', 8, 8, 9], ['b', 8.5, 8.5, 9], ['c', 8, 8.5, 9]] as const) {
    save('ferries', `critique-02-${seat}.json`, a);
    save('ferries', `critique-03-${seat}.json`, b);
    save(`cal-x-${'abc'.indexOf(seat) + 1}`, 'critique-03-a.json', c);
  }
  save('ferries', 'critique-03.json', 1); // the merged one is not a Critic
  save('cal-x-y-1', 'critique-03-a.json', 1); // another label
  const compare = (...names: string[]) => runTool('compare-panels.ts', names, { cwd: repo });
  assert.equal(compare('ferries:02', 'ferries:03').stdout.trim(), [
    'ferries:02: mean 81.7 from 3 Critics', 'ferries:03: mean 83.3 from 3 Critics', 'Difference: +1.7, 95% range -1.2 to +4.5',
    "These can't be told apart: a gap this size turns up when the same build is scored twice.",
  ].join('\n'));
  assert.match(compare('cal-x:03', 'ferries:02').stdout, /cal-x:03: mean 90\.0 from 3[^]*Difference: -8\.3, [^]*really do score cal-x:03 higher/);
  assert.match(compare('ferries:09', 'ferries:03').stderr, /no blind critiques of loop 09/);
  assert.match(compare('ferries', 'ferries:03').stderr, /isn't <run-id>:<NN>/);
});
