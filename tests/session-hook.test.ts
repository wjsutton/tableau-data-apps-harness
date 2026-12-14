import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';

function repoWith(env: string | null) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'session hook-')); // space in the path on purpose
  fs.cpSync('.claude/hooks', path.join(repo, '.claude', 'hooks'), { recursive: true });
  if (env !== null) fs.writeFileSync(path.join(repo, '.env'), env);
  const envFile = path.join(repo, 'claude-env');
  fs.writeFileSync(envFile, '');
  execFileSync('bash', [path.join(repo, '.claude/hooks/session-start.sh')], { env: { ...process.env, CLAUDE_ENV_FILE: envFile } });
  return envFile;
}

test('session hook exposes .env to bash without copying the token', () => {
  const envFile = repoWith('# comment\r\nSERVER=https://x.test\r\nSITE_NAME=s\r\nPAT_NAME="my token"\r\nPAT_VALUE=fake==:x=y');
  assert.ok(!fs.readFileSync(envFile, 'utf8').includes('fake'));
  const out = execFileSync('bash', ['-c', '. "$1"; echo "$TABLEAU_SERVER|$TABLEAU_SITE|$TABLEAU_PAT_NAME|$TABLEAU_PAT_VALUE"', '_', envFile], {
    env: { ...process.env, TABLEAU_SERVER: 'https://other.test' },
  });
  assert.equal(out.toString().trim(), 'https://x.test|s|my token|fake==:x=y');
});

test('session hook does nothing without a .env', () => {
  assert.equal(fs.readFileSync(repoWith(null), 'utf8'), '');
});
