import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanDiff } from '../../scripts/ci/secrets-scan.mjs';
import { nextVersionTag, bumpMinor, addChangelogEntry } from '../../scripts/ci/lib/release.mjs';
import { compareDirs } from '../../scripts/ci/vizcritique-compare.mjs';

// Fake secrets are assembled at runtime so this file never trips the scanner itself.
const rnd = (n, chars = 'aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0z') => Array.from({ length: n }, (_, i) => chars[(i * 7) % chars.length]).join('');
const ANTHROPIC = ['sk', 'ant', 'api03', rnd(40)].join('-');
const TABLEAU = `${rnd(22)}==:${rnd(32)}`;
const diff = (lines) => `diff --git a/f.txt b/f.txt\n--- a/f.txt\n+++ b/f.txt\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => `+${l}`).join('\n')}\n`;

test('detects Anthropic keys and Tableau PAT secrets in added lines', () => {
  const f = scanDiff(diff(['ok line', `KEY=${ANTHROPIC}`, `secret: ${TABLEAU}`]));
  assert.deepEqual(f.map((x) => [x.id, x.line]), [['anthropic-api-key', 2], ['tableau-pat-secret', 3]]);
  assert.ok(!f[0].preview.includes(ANTHROPIC));
});

test('detects TABLEAU_PAT_VALUE assignments but not secret references or placeholders', () => {
  const f = scanDiff(diff([
    `TABLEAU_PAT_VALUE=${rnd(20)}`,
    'TABLEAU_PAT_VALUE: ${{ secrets.TABLEAU_PAT_VALUE }}',
    'TABLEAU_PAT_VALUE=$TABLEAU_PAT_VALUE',
    'TABLEAU_PAT_VALUE=<your-pat>',
  ]));
  assert.equal(f.length, 1);
  assert.equal(f[0].id, 'tableau-secret-assignment');
});

test('detects the connected app secret and signed embed tokens', () => {
  const jwt = [`eyJ${rnd(20)}`, rnd(40), rnd(30)].join('.');
  const f = scanDiff(diff([`TABLEAU_CONNECTED_APP_SECRET_VALUE=${rnd(40)}`, `CONNECTED_APP_SECRET_VALUE=${rnd(40)}`, `token="${jwt}"`]));
  assert.deepEqual(f.map((x) => x.id), ['tableau-secret-assignment', 'tableau-secret-assignment', 'jwt']);
});

test('ignores removed and context lines', () => {
  const d = `--- a/f\n+++ b/f\n@@ -1,2 +1,1 @@\n-KEY=${ANTHROPIC}\n context ${ANTHROPIC}\n`;
  assert.equal(scanDiff(d).length, 0);
});

test('github tokens and private keys', () => {
  const f = scanDiff(diff([`ghp_${rnd(36)}`, ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ')]));
  assert.deepEqual(f.map((x) => x.id), ['github-token', 'private-key']);
});

test('nextVersionTag', () => {
  assert.equal(nextVersionTag([]), 'v1.0.0');
  assert.equal(nextVersionTag(['v1']), 'v1.0.0');
  assert.equal(nextVersionTag(['v1.0.0']), 'v1.1.0');
  assert.equal(nextVersionTag(['v1.0.0'], 'patch'), 'v1.0.1');
  assert.equal(nextVersionTag(['v1.9.0', 'v1.10.2', 'v1.2.5', 'junk', 'v1-beta', 'v2']), 'v1.11.0');
  assert.equal(nextVersionTag(['v1.9.0', 'v1.10.2', 'v1.2.5'], 'patch'), 'v1.10.3');
});

test('bumpMinor', () => {
  assert.equal(bumpMinor('0.1.0'), '0.2.0');
  assert.equal(bumpMinor('1.4.7\n'), '1.5.0');
  assert.throws(() => bumpMinor('x'));
});

const CHANGELOG = '# Harness changelog\n\nIntro.\n\n## v1.0.0 (unreleased)\n- Initial scaffold.\n';

test('changelog: first release finalises the unreleased section', () => {
  const out = addChangelogEntry(CHANGELOG, { tag: 'v1.0.0', title: 'Add CI', number: 3, mergedDate: '2026-12-14' });
  assert.equal(out, '# Harness changelog\n\nIntro.\n\n## v1.0.0 — 2026-12-14\n- Initial scaffold.\n- Add CI (#3), merged 2026-12-14\n');
});

test('changelog: later releases go on top', () => {
  const v0 = addChangelogEntry(CHANGELOG, { tag: 'v1.0.0', title: 'Add CI', number: 3, mergedDate: '2026-12-14' });
  const v1 = addChangelogEntry(v0, { tag: 'v1.1.0', title: 'Sharper  critic\nprompt', number: 4, mergedDate: '2026-12-21' });
  assert.match(v1, /Intro\.\n\n## v1.1.0 — 2026-12-21\n- Sharper critic prompt \(#4\), merged 2026-12-21\n\n## v1\.0\.0/);
});

test('compareDirs reports missing, extra and different files', () => {
  const base = mkdtempSync(join(tmpdir(), 'cmp-'));
  const a = join(base, 'a'); const b = join(base, 'b');
  for (const d of [a, b]) mkdirSync(join(d, 'sub'), { recursive: true });
  writeFileSync(join(a, 'same.md'), 'x'); writeFileSync(join(b, 'same.md'), 'x');
  writeFileSync(join(a, 'sub/crlf.md'), 'line\r\n'); writeFileSync(join(b, 'sub/crlf.md'), 'line\n');
  writeFileSync(join(a, 'extra.md'), 'e'); writeFileSync(join(b, 'new.md'), 'n');
  const r = compareDirs(a, b);
  assert.deepEqual(r, { missing: ['new.md'], extra: ['extra.md'], different: ['sub/crlf.md'], identical: false });
});
