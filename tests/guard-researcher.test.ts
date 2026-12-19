import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { tmpDir } from './helpers.ts';

const repo = tmpDir('guard researcher-');
const allowed = (tool_name: string, file_path: string) => execFileSync('node', ['.claude/hooks/guard-researcher.mjs'], {
  input: JSON.stringify({ tool_name, cwd: repo, tool_input: { file_path } }),
  env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
}).toString() === '';

test('the researcher writes only its notes, and reads only the run in progress', () => {
  fs.mkdirSync(path.join(repo, 'runs'), { recursive: true });
  const notes = path.join(repo, 'runs', 'r1', 'story', '00_research.md');
  assert.equal(allowed('Write', notes), false, 'no run in progress');
  fs.writeFileSync(path.join(repo, 'runs', '.current'), 'r1\n');
  assert.equal(allowed('Write', notes), true);
  assert.equal(allowed('Write', 'runs/r1/story/00_research.md'), true);
  for (const f of ['runs/r1/facts.json', 'runs/r2/story/00_research.md', '.claude/settings.json', 'runs/r1/story/../../../tools/run.ts', ''])
    assert.equal(allowed('Write', f), false, f);

  const sessions = path.join(os.homedir(), '.claude', 'projects', 'p');
  for (const f of ['runs/r1/data-profile.md', 'harness/config.yaml', path.join(sessions, 's', 'tool-results', 'a.pdf')])
    assert.equal(allowed('Read', f), true, f);
  for (const f of ['runs/r2/facts.json', 'runs/r1/../r2/facts.json', 'harness/learnings.md', path.join(os.homedir(), '.ssh', 'id'), path.join(sessions, 's.jsonl')])
    assert.equal(allowed('Read', f), false, f);
});

test('only the researcher has web tools, and its guard is switched on', () => {
  const agents = fs.readdirSync('.claude/agents').map((f) => parse(fs.readFileSync(`.claude/agents/${f}`, 'utf8').split(/^---\r?$/m)[1]));
  assert.deepEqual(agents.filter((a) => /Web/.test(a.tools)).map((a) => a.name), ['researcher']);
  const { tools, hooks } = agents.find((a) => a.name === 'researcher');
  assert.equal(tools, 'Read, Write, WebSearch, WebFetch');
  assert.equal(hooks.PreToolUse[0].matcher, 'Read|Write');
  assert.match(hooks.PreToolUse[0].hooks[0].command, /guard-researcher\.mjs/);
});
