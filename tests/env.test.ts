// How the settings in .env reach the tools (with-env.mjs). Bash commands never get them. Every value here is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { dotEnvSettings } from '../tools/with-env.mjs';
import { tmpDir } from './helpers.ts';

/** A .env file with this text, or none. */
function dotEnv(env: string | null) {
  const file = path.join(tmpDir('dotenv '), '.env'); // space in the path on purpose
  if (env !== null) fs.writeFileSync(file, env);
  return file;
}

const ODD = `a'b "c" $HOME $(echo x) \\ ; e`;
const CASES: [env: string, server: string, site: string, name: string, value: string][] = [
  ['# comment\r\nSERVER=https://x.test\r\nSITE_NAME=s\r\nPAT_NAME="my token"\r\nPAT_VALUE=fake==:x=y', 'https://x.test', 's', 'my token', 'fake==:x=y'],
  [`SERVER=https://a.test # pod\nTABLEAU_SITE=long\nSITE_NAME=short\nPAT_NAME=\`${ODD}\`\nPAT_VALUE='x\`echo y\`'\n`, 'https://a.test', 'long', ODD, 'x`echo y`'],
];

test('the tools get the values in .env under both names, whatever is in them', () => {
  for (const [env, server, site, name, value] of CASES)
    assert.deepEqual(dotEnvSettings(dotEnv(env)), {
      TABLEAU_SERVER: server, SERVER: server, TABLEAU_SITE: site, SITE_NAME: site, TABLEAU_PAT_NAME: name, PAT_NAME: name, TABLEAU_PAT_VALUE: value, PAT_VALUE: value,
    });
});

test('with no .env the tools use the environment; with one that is not complete they refuse', () => {
  assert.deepEqual(dotEnvSettings(dotEnv(null)), {});
  assert.throws(() => dotEnvSettings(dotEnv('SERVER=https://x.test\n')), /missing TABLEAU_SITE/);
});
