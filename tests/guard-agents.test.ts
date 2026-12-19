import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'guard agents-'));
fs.mkdirSync(path.join(repo, 'runs', 'r1'), { recursive: true });
fs.writeFileSync(path.join(repo, 'runs', 'r1', 'sessions.txt'), 'build-session\r\n');

function guard(tool_input: object, extra: object = {}): string | null {
  const out = execFileSync('node', ['.claude/hooks/guard-agents.mjs'], {
    input: JSON.stringify({ session_id: 'build-session', tool_name: 'Agent', tool_input, ...extra }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  }).toString();
  return out ? JSON.parse(out).hookSpecificOutput.permissionDecision : null;
}

test('a build can start only a researcher, a detective, a builder or a critic, and only from the coordinator', () => {
  assert.equal(guard({ to: 'abc', prompt: 'x' }), null); // no run in progress
  fs.writeFileSync(path.join(repo, 'runs', '.current'), 'r1\n');
  assert.equal(guard({ subagent_type: 'researcher' }), null);
  assert.equal(guard({ subagent_type: 'detective' }), null);
  assert.equal(guard({ subagent_type: 'builder' }), null);
  assert.equal(guard({ subagent_type: 'critic' }), null);
  assert.equal(guard({ to: 'abc', prompt: 'x' }), 'deny');
  assert.equal(guard({ to: 'abc', subagent_type: 'builder' }), 'deny');
  assert.equal(guard({ prompt: 'x' }), 'deny');
  assert.equal(guard({ subagent_type: 'general-purpose' }), 'deny');
  assert.equal(guard({ subagent_type: 'builder' }, { agent_id: 'sub1' }), 'deny');
  assert.equal(guard({ subagent_type: 'Explore' }, { session_id: 'someone-else' }), null);
});
