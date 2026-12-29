// Runs fresh blind Critics on one saved loop, to measure how far their scores vary, or how two models or two Critic prompts differ.
//   node tools/calibrate-critic.mjs --run <run-id or folder> --loop NN [--n 3] [--model sonnet] [--label x] [--goal "..."] [--audience "..."] [--prepare]
// Never changes the source run, which may lie outside runs/. Each repeat gets a folder of its own, runs/cal-<label>-<k>/, with what a
// Critic gets in a build, so its hook and tools/use-app.ts work there as they do in one.
// --prepare makes the folders with each prompt in prompt.txt, and starts nothing: give the prompt to a `critic` agent yourself.
// Compare two sets: npx tsx tools/compare-panels.ts cal-<label>:NN cal-<label>:NN
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { isMain } from './lib/is-main.mjs';

/** The prompt data-app.md gives a blind Critic, for what is in runs/<id>/. */
export function criticPrompt({ id, loop, goal, audience }, root = 'runs') {
  const has = (p) => existsSync(join(root, id, p));
  const list = (p, keep) => (has(p) ? readdirSync(join(root, id, p)).filter(keep).map((f) => `${p}/${f}`) : []);
  const files = [...['data-profile.md'].filter(has), ...list('data', (f) => f.endsWith('.csv')), ...['data/card.json', 'style-guide.md'].filter(has), `screenshots/loop-${loop}/`];
  const read = [
    ...files.map((f) => `\`${f}\``),
    has(`tmp/loop-${loop}/app`) ? `the app's code in \`tmp/loop-${loop}/app/\`` : 'no app code is available, so leave `fixes` as `[]` and give every domain below 10 a `ceiling`',
    ...[...list('gates', () => true), ...['claims.json', 'quotes.json', 'user-asks.md'].filter(has)].map((f) => `\`${f}\``),
  ].join(', ');
  return `Run folder: \`runs/${id}\`\nLoop: ${loop}\nOutput: \`runs/${id}/critique-${loop}-a.json\`\nGoal: ${goal}\n${audience ? `**Audience summary:** ${audience}\n` : ''}\nRead (paths within the run folder): ${read}.`;
}

/** Copies what a Critic may see of the loop, and nothing that would tell it an earlier score. */
function copyLoop(src, dir, loop) {
  mkdirSync(dir, { recursive: true });
  const gates = existsSync(join(src, 'gates')) ? readdirSync(join(src, 'gates')).filter((f) => f.startsWith(`data-${loop}-`)) : [];
  const gate = gates.sort((a, b) => parseInt(a.split('-')[2]) - parseInt(b.split('-')[2])).at(-1);
  for (const p of ['data-profile.md', 'style-guide.md', 'user-asks.md', 'claims.json', 'quotes.json', 'data', `screenshots/loop-${loop}`, `tmp/loop-${loop}/app`, ...(gate ? [`gates/${gate}`] : [])])
    if (existsSync(join(src, p))) cpSync(join(src, p), join(dir, p), { recursive: true });
}

function start({ id, prompt, model, loop }) {
  const dir = join('runs', id);
  const env = { ...process.env, NODE_NO_WARNINGS: '1' };
  delete env.CLAUDECODE;
  return new Promise((done) => {
    const child = spawn('claude', ['-p', '--agent', 'critic', '--model', model, '--output-format', 'json'], { env, shell: process.platform === 'win32', stdio: ['pipe', 'pipe', 'pipe'] });
    let text = '';
    child.on('error', (err) => (text += err.message)); // no `claude` on the PATH: `close` still follows
    child.stdin.on('error', () => {});
    child.stdout.on('data', (d) => (text += d));
    child.stderr.on('data', (d) => (text += d));
    child.stdin.end(prompt);
    child.on('close', (code) => {
      writeFileSync(join(dir, 'critic-output.txt'), text);
      if (/workspace has not been trusted/.test(text)) console.log(`${id}\tthis folder is not trusted, so the Critic was refused the app and the data: its score doesn't count. Open Claude Code here once, accept, and run it again`);
      const file = join(dir, `critique-${loop}-a.json`);
      if (!existsSync(file)) console.log(`${id}\tno critique (exit ${code}): ${text.slice(0, 300)}`);
      else {
        try { // one malformed critique must not end the others
          const c = JSON.parse(readFileSync(file, 'utf8'));
          console.log(`${id}\t${c.score}\t${c.domains.map((d) => d.score).join(' ')}\tfixes ${c.fixes.length}`);
        } catch (err) {
          console.log(`${id}\tunusable critique: ${err.message}`);
        }
      }
      done();
    });
  });
}

async function main() {
  const { values: o } = parseArgs({ options: {
    run: { type: 'string', default: '' }, loop: { type: 'string', default: '' }, n: { type: 'string', default: '3' }, model: { type: 'string', default: 'sonnet' }, label: { type: 'string' },
    goal: { type: 'string', default: 'visualise the given dataset in the best possible way' }, audience: { type: 'string' }, prepare: { type: 'boolean', default: false } } });
  const src = /[\\/]/.test(o.run) ? o.run : join('runs', o.run);
  const label = o.label ?? `${basename(src).slice(11, 14)}-${o.loop}`;
  const ids = Array.from({ length: Number(o.n) }, (_, i) => `cal-${label}-${i + 1}`);
  const wrong = !o.run || !/^\d\d$/.test(o.loop) || !ids.length ? 'usage: calibrate-critic.mjs --run <run-id or folder> --loop NN [--n 3] [--model sonnet] [--label x] [--prepare]'
    : !/^[\w.-]+$/.test(label) || !/^[\w.-]+$/.test(o.model) ? '--label and --model take letters, numbers, dots and dashes'
    : !existsSync(join(src, 'screenshots', `loop-${o.loop}`)) ? `${src} has no screenshots/loop-${o.loop}`
    : ids.some((id) => existsSync(join('runs', id))) ? `runs/cal-${label}-* is there already: choose another --label` : '';
  if (wrong) {
    console.error(wrong);
    return 1;
  }
  const profile = join(src, 'story', '02_audience_profile.md');
  const audience = o.audience ?? (existsSync(profile) ? readFileSync(profile, 'utf8').split(/\r?\n/)[0].replace(/^\*\*Audience summary:\*\*\s*/, '') : '');
  const jobs = ids.map((id) => {
    copyLoop(src, join('runs', id), o.loop);
    const prompt = criticPrompt({ id, loop: o.loop, goal: o.goal, audience });
    writeFileSync(join('runs', id, 'prompt.txt'), prompt);
    return { id, prompt, model: o.model, loop: o.loop };
  });
  const data = join('runs', ids[0], 'data');
  if (existsSync(join('runs', ids[0], 'tmp')) && !(existsSync(data) && readdirSync(data).some((f) => f.endsWith('.tdsx'))))
    console.error('warning: data/ has no .tdsx, so the Critics can\'t use the app. Make one in each folder with tools/make_tdsx.py');
  if (o.prepare) console.log(jobs.map(({ id }) => `runs/${id}/prompt.txt`).join('\n'));
  else await Promise.all(jobs.map(start));
  return 0;
}

if (isMain(import.meta.url)) process.exitCode = await main();
