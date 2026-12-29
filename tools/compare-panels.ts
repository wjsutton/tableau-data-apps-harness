// Can two builds' blind scores be told apart? For a person: no agent decides on it.
//   npx tsx tools/compare-panels.ts <run-id>:<NN> <run-id>:<NN>
// Reads each loop's critique-NN-a.json, -b, -c... For calibrate-critic.mjs's repeats give their shared name: cal-<label>:<NN> takes
// runs/cal-<label>-1, -2... as one panel. Prints both means, the difference and its 95% range, and what that allows you to say.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fail, runMain } from './lib/cli.ts';
import { runFolder } from './lib/run-folder.ts';
import { weighted } from './merge-critiques.ts';

/** How far one blind Critic's score strays on one build: 115 critiques of 39 builds, Dec 2026, all but a few by sonnet. */
const CRITIC_SD = 1.8;

function panel(name: string): number[] {
  const [, run, loop] = /^(.+):(\d\d)$/.exec(name) ?? fail(`"${name}" isn't <run-id>:<NN>`);
  const dir = runFolder(run);
  const repeats = path.dirname(dir);
  const dirs = fs.existsSync(dir) || !fs.existsSync(repeats) ? [dir]
    : fs.readdirSync(repeats).filter((f) => f.startsWith(`${run}-`) && /^\d+$/.test(f.slice(run.length + 1))).map((f) => path.join(repeats, f));
  const scores = dirs.filter((d) => fs.existsSync(d)).flatMap((d) => fs.readdirSync(d).filter((f) => new RegExp(`^critique-${loop}-[a-h]\\.json$`).test(f))
    .map((f) => weighted(JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).domains)));
  return scores.length ? scores : fail(`no blind critiques of loop ${loop} in ${run}`);
}

export function compare([a, b]: string[], [x, y]: number[][]): string {
  const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
  const gap = mean(y) - mean(x);
  const margin = 1.96 * CRITIC_SD * Math.sqrt(1 / x.length + 1 / y.length);
  const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;
  return [
    ...[[a, x], [b, y]].map(([name, v]) => `${name}: mean ${mean(v as number[]).toFixed(1)} from ${v.length} Critic${v.length > 1 ? 's' : ''}`),
    `Difference: ${signed(gap)}, 95% range ${signed(gap - margin)} to ${signed(gap + margin)}`,
    Math.abs(gap) > margin ? `The Critics really do score ${gap > 0 ? b : a} higher: chance alone would rarely give a gap this big.`
      : 'These can\'t be told apart: a gap this size turns up when the same build is scored twice.',
  ].join('\n');
}

runMain(import.meta.url, () => {
  const names = process.argv.slice(2);
  if (names.length !== 2) fail('usage: compare-panels.ts <run-id>:<NN> <run-id>:<NN>');
  return compare(names, names.map(panel));
});
