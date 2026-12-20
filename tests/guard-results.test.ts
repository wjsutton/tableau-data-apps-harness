import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { tmpDir } from './helpers.ts';

const repo = tmpDir('guard results-');
const run = (tool_name: string, tool_input: object) => execFileSync('node', ['.claude/hooks/guard-results.mjs'], {
  input: JSON.stringify({ tool_name, cwd: repo, tool_input }),
  env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
}).toString();

test('the Builder cannot write or edit tests and results', () => {
  for (const tool of ['Write', 'Edit']) {
    for (const f of [
      'runs/r1/interactions.json', 'runs/r1/performance.json', 'runs/r1/performance-03.json', 'runs/r1/performance-final.json',
      'runs/r1/vds-queries.jsonl', 'runs/r1/publishes.jsonl', 'runs/r1/screenshots/loop-01/full.png', 'runs/r2/interactions.json',
      'runs/r1/app/../interactions.json', 'runs\\r1\\interactions.json', 'RUNS/R1/Interactions.JSON', 'runs/r1/interactions.json.',
      path.join(repo, 'runs', 'r1', 'Screenshots', 'x.png'),
    ]) assert.match(run(tool, { file_path: f }), /"deny".*say so in your reply/, `${tool} ${f}`);
    for (const f of [
      'runs/r1/app/App/content/main.js', 'runs/r1/app/App/content/interactions.json', 'runs/r1/tmp/filters.json', 'runs/r1/tmp/performance.json',
      'runs/r1/build-log.md', 'runs/r1/queries.json', 'interactions.json',
    ]) assert.equal(run(tool, { file_path: f }), '', `${tool} ${f}`);
  }
});

test('the Builder cannot change them from the shell, or run truth-checks.ts', () => {
  for (const command of [
    'echo [] > runs/r1/interactions.json', 'echo x >> runs/r1/publishes.jsonl', 'echo x>"runs/r1/performance.json"', 'node x.js 2> runs/r1/vds-queries.jsonl',
    'cp runs/r1/tmp/a.json runs/r1/interactions.json', 'cp runs/r1/tmp/interactions.json runs/r1/', 'cp -r runs/r1/tmp/local runs/r1/screenshots',
    'cp -t runs/r1/screenshots runs/r1/tmp/a.png', 'mv runs/r1/interactions.json runs/r1/tmp/', 'mv runs/r1/tmp/a runs/r1/performance-01.json',
    'rm runs/r1/performance-*.json', 'rm -rf runs/r1/screenshots', 'rm -rf runs/r1', 'rm runs/r1/*', 'ls | tee runs/r1/interactions.json',
    'touch runs\\r1\\publishes.jsonl', 'truncate -s 0 runs/r1/vds-queries.jsonl', "sed -i 's/a/b/' runs/r1/interactions.json",
    'cd runs/r1 && rm interactions.json', 'ls; rm RUNS/r1/app/../Interactions.json', 'npx tsx tools/truth-checks.ts --run r1 --facts F1',
    'timeout 60 node --import tsx tools/truth-checks.ts --run r1',
  ]) assert.match(run('Bash', { command }), /"deny"/, command);
  for (const command of [
    'cat runs/r1/interactions.json', 'cat runs/r1/performance.json > runs/r1/tmp/perf.txt', 'cp runs/r1/screenshots/loop-01/full.png runs/r1/tmp/',
    'cp runs/r1/interactions.json runs/r1/tmp/filters.json', "sed -n '1,20p' runs/r1/interactions.json", 'grep "a > b" runs/r1/publishes.jsonl',
    'npx tsx tools/screenshot.ts --run r1 --loop 01 --filters runs/r1/interactions.json', 'npx tsx tools/perf.ts --run r1 --loop 01',
    'npx tsx tools/local-app.ts --run r1 --filters runs/r1/tmp/f.json 2>&1', 'cat tools/truth-checks.ts',
    'echo x >> runs/r1/build-log.md', 'rm -rf runs/r1/tmp/local', 'cp -r starter runs/r1/app',
  ]) assert.equal(run('Bash', { command }), '', command);
});

test('the guard is switched on for the Builder and no one else', () => {
  const read = (f: string) => parse(fs.readFileSync(`.claude/agents/${f}`, 'utf8').split(/^---\r?$/m)[1]);
  const { hooks } = read('builder.md');
  assert.equal(hooks.PreToolUse[0].matcher, 'Write|Edit|Bash');
  assert.match(hooks.PreToolUse[0].hooks[0].command, /guard-results\.mjs/);
  for (const f of fs.readdirSync('.claude/agents').filter((f) => f !== 'builder.md'))
    assert.doesNotMatch(JSON.stringify(read(f)), /guard-results/, f);
  assert.doesNotMatch(fs.readFileSync('.claude/settings.json', 'utf8'), /guard-results/);
});
