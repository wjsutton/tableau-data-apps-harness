import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { dotEnvSettings } from '../tools/with-env.mjs';

const write = (text: string) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'with-env-')), '.env');
  fs.writeFileSync(file, text);
  return file;
};

test('.env short names are available under both names', () => {
  const s = dotEnvSettings(write('SERVER=https://x.test\nSITE_NAME=s\nPAT_NAME=n\nPAT_VALUE=v\n'));
  assert.equal(s.TABLEAU_SERVER, 'https://x.test');
  assert.equal(s.TABLEAU_PAT_VALUE, 'v');
  assert.equal(s.PAT_VALUE, 'v');
});

test('no .env changes nothing; a partial .env is refused', () => {
  assert.deepEqual(dotEnvSettings(path.join(os.tmpdir(), 'does-not-exist', '.env')), {});
  assert.throws(() => dotEnvSettings(write('SERVER=https://x.test\n')), /missing TABLEAU_SITE/);
});
