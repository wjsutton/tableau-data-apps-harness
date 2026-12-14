import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { embedToken } from '../tools/lib/embed-token.ts';

test('embed token claims and signature', () => {
  const env = { TABLEAU_CONNECTED_APP_CLIENT_ID: 'cid', TABLEAU_CONNECTED_APP_SECRET_ID: 'sid', TABLEAU_CONNECTED_APP_SECRET_VALUE: 'shh' };
  const [h, p, sig] = embedToken('me@x.test', env, 1_000_000).split('.');
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url').toString()), { alg: 'HS256', typ: 'JWT', kid: 'sid', iss: 'cid' });
  const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
  assert.equal(claims.sub, 'me@x.test');
  assert.equal(claims.exp, 1300);
  assert.equal(sig, createHmac('sha256', 'shh').update(`${h}.${p}`).digest('base64url'));
});

test('missing connected app settings are named', () => {
  assert.throws(() => embedToken('me', {}), /TABLEAU_CONNECTED_APP_CLIENT_ID/);
});
