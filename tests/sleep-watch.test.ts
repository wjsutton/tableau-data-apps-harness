import assert from 'node:assert/strict';
import { test } from 'node:test';
import { watchSleep } from '../tools/lib/sleep-watch.ts';

const tick = () => new Promise((r) => setTimeout(r, 40));

test('a clock jump is reported once, ordinary delays are not', async () => {
  let now = 0;
  const said: string[] = [];
  const stop = watchSleep((m) => said.push(m), { now: () => now, everyMs: 5 });
  now += 20_000; // a busy event loop, not sleep
  await tick();
  assert.deepEqual(said, []);
  now += 62 * 60_000;
  await tick();
  assert.deepEqual(said, ["the computer slept for about 62 min; timings and failures around now are not Tableau's fault"]);
  now -= 60 * 60_000; // clock corrected backwards
  await tick();
  stop();
  now += 62 * 60_000;
  await tick();
  stop();
  assert.equal(said.length, 1);
});

test('stopping reports a sleep the timer has not seen yet', () => {
  let now = 0;
  const said: string[] = [];
  const stop = watchSleep((m) => said.push(m), { now: () => now });
  now += 10 * 60_000;
  stop();
  assert.match(said.join(), /about 10 min/);
});
