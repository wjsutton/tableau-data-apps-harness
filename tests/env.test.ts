// How the settings in .env reach the tools (with-env.mjs) and Bash (session-start.sh, load-env.sh). Every value here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { dotEnvSettings } from '../tools/with-env.mjs';
import { tmpDir } from './helpers.ts';

/** A copy of the hooks in a repo with this .env, and what the session hook wrote for Bash to source. */
function session(env: string | null) {
  const repo = tmpDir('session hook-'); // space in the path on purpose
  fs.cpSync('.claude/hooks', path.join(repo, '.claude', 'hooks'), { recursive: true });
  for (const f of ['with-env.mjs', 'lib/is-main.mjs']) fs.cpSync(path.join('tools', f), path.join(repo, 'tools', f));
  const dotEnv = path.join(repo, '.env');
  if (env !== null) fs.writeFileSync(dotEnv, env);
  const envFile = path.join(repo, 'claude-env');
  fs.writeFileSync(envFile, '');
  execFileSync('bash', [path.join(repo, '.claude/hooks/session-start.sh')], { env: { ...process.env, CLAUDE_ENV_FILE: envFile } });
  return { dotEnv, envFile, written: fs.readFileSync(envFile, 'utf8') };
}

/** What a Bash command sees after sourcing a file, in a shell that stops at the first error or unset variable. */
function bash(file: string, env: NodeJS.ProcessEnv = {}) {
  const script = 'set -eu; . "$1"; cat; printf "<%s>" "$TABLEAU_SERVER" "${TABLEAU_SITE-}" "${TABLEAU_PAT_NAME-}" "${TABLEAU_PAT_VALUE-}" "${SERVER-}"';
  const { TABLEAU_SITE: _s, TABLEAU_PAT_NAME: _n, TABLEAU_PAT_VALUE: _v, SERVER: _, ...rest } = process.env;
  const r = spawnSync('bash', ['-c', script, '_', file.replaceAll('\\', '/')], { env: { ...rest, TABLEAU_SERVER: 'https://other.test', ...env }, input: 'piped', encoding: 'utf8' });
  assert.deepEqual([r.status, r.stderr], [0, '']);
  return r.stdout;
}

const ODD = `a'b "c" $HOME $(echo x) \\ ; e`;
const CASES: [env: string, server: string, site: string, name: string, value: string][] = [
  ['# comment\r\nSERVER=https://x.test\r\nSITE_NAME=s\r\nPAT_NAME="my token"\r\nPAT_VALUE=fake==:x=y', 'https://x.test', 's', 'my token', 'fake==:x=y'],
  [`SERVER=https://a.test # pod\nTABLEAU_SITE=long\nSITE_NAME=short\nPAT_NAME=\`${ODD}\`\nPAT_VALUE='x\`echo y\`'\n`, 'https://a.test', 'long', ODD, 'x`echo y`'],
];

test('tools and Bash get the same values from .env, whatever is in them, and the token is not copied', () => {
  for (const [env, server, site, name, value] of CASES) {
    const { dotEnv, envFile, written } = session(env);
    assert.deepEqual(dotEnvSettings(dotEnv), {
      TABLEAU_SERVER: server, SERVER: server, TABLEAU_SITE: site, SITE_NAME: site, TABLEAU_PAT_NAME: name, PAT_NAME: name, TABLEAU_PAT_VALUE: value, PAT_VALUE: value,
    });
    assert.ok(!written.includes(value), 'the token is in the file the hook wrote');
    assert.equal(bash(envFile), `piped<${server}><${site}><${name}><${value}><>`); // over the machine's own TABLEAU_SERVER
    if (process.platform === 'win32') assert.match(bash(envFile, { MSYS_NO_PATHCONV: '1' }), new RegExp(`^piped<${server}>`));
  }
});

test('with no .env, or one that is not complete, Bash is left alone; the tools refuse the second', () => {
  const none = session(null);
  assert.equal(none.written, '');
  assert.deepEqual(dotEnvSettings(none.dotEnv), {});
  const part = session('SERVER=https://x.test\n');
  assert.throws(() => dotEnvSettings(part.dotEnv), /missing TABLEAU_SITE/);
  for (const { envFile } of [none, part]) assert.equal(bash(path.join(path.dirname(envFile), '.claude/hooks/load-env.sh')), 'piped<https://other.test><><><><>');
});
