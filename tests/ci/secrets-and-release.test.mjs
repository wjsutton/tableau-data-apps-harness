import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { scanDiff } from '../../scripts/ci/secrets-scan.mjs';
import { nextVersionTag, bumpMinor, addChangelogEntry, changelogSection, versionNotes } from '../../scripts/ci/lib/release.mjs';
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
  assert.equal(nextVersionTag(['v1', 'v1.0.0']), 'v1.1.0');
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

const TABLE = '| ID | Change |\n|---|---|\n| D1 | Data Gate |\n| R1 | Changelog \\| table |';
const V1 = '# Harness changelog\n\nIntro.\n\n## v1.0.0 — 2026-12-15\n- First (#1), merged 2026-12-15\n';
const PR = { tag: 'v1.1.0', title: 'Harness v1.1.0', number: 5, mergedDate: '2026-12-21' };
const versions = (text) => text.split(/\r?\n/).filter((l) => l.startsWith('## v'));

test('changelog: the section of the PR body runs to the next heading of level 1 or 2, or the end', () => {
  assert.equal(changelogSection(`Intro\r\n\r\n## Changelog\r\n\r\n${TABLE.replace(/\n/g, '\r\n')}\r\n\r\n## Testing\r\nx`), TABLE);
  assert.equal(changelogSection('## Changelog\n- a\n\n### Fixes\n- b\n# Next\n- c'), '- a\n\n### Fixes\n- b');
  assert.equal(changelogSection('## Changelog\n- a\n  - b\n'), '- a\n  - b');
  assert.equal(changelogSection('## Changelog\n\n#12 is fixed\n##notaheading\n'), '#12 is fixed\n##notaheading');
});

test('changelog: headings inside a fenced code block are not headings', () => {
  const fenced = '- a\n\n```md\n## Not a heading\n~~~\n```\n- b';
  assert.equal(changelogSection(`\`\`\`\n## Changelog\nexample\n\`\`\`\n\n## Changelog\n${fenced}\n\n## End`), fenced);
  assert.equal(changelogSection('## Changelog\n````\n```\n## x\n````\ny\n## End'), '````\n```\n## x\n````\ny');
});

test('changelog: no section, or an empty one, gives nothing', () => {
  for (const body of [undefined, null, '', 'Just text', '### Changelog\n- a', '## Changelog\n\n## Next\nx', '## Changelog\n<!-- fill\nin -->\n']) {
    assert.equal(changelogSection(body), '');
  }
});

test('changelog: a PR body section is kept as it is, with the PR number and date', () => {
  const out = addChangelogEntry(V1, { ...PR, body: `x\r\n## Changelog\r\n${TABLE.replace(/\n/g, '\r\n')}\r\n` });
  assert.equal(out, V1.replace('## v1.0.0', `## v1.1.0 — 2026-12-21\n\nPR #5, merged 2026-12-21: Harness v1.1.0\n\n${TABLE}\n\n## v1.0.0`));
  const crlf = addChangelogEntry(V1.replace(/\n/g, '\r\n'), { ...PR, body: `## Changelog\n${TABLE}` });
  assert.equal(crlf, out.replace(/\n/g, '\r\n'));
});

test('changelog: falls back to the PR title', () => {
  for (const body of ['No section', '## Changelog\n']) {
    assert.match(addChangelogEntry(V1, { ...PR, body }), /## v1\.1\.0 — 2026-12-21\n- Harness v1\.1\.0 \(#5\), merged 2026-12-21\n\n## v1\.0\.0/);
  }
});

test('changelog: an existing section gets the entry, not a second heading', () => {
  const two = addChangelogEntry(V1, { ...PR, tag: 'v1.0.0' });
  assert.equal(two, `${V1}- Harness v1.1.0 (#5), merged 2026-12-21\n`);
  const table = addChangelogEntry(addChangelogEntry(V1, PR), { ...PR, number: 6, body: `## Changelog\n${TABLE}` });
  const three = addChangelogEntry(table, { ...PR, number: 7, title: 'Last' });
  assert.deepEqual(versions(three), ['## v1.1.0 — 2026-12-21', '## v1.0.0 — 2026-12-15']);
  assert.ok(three.includes(`merged 2026-12-21\n\nPR #6, merged 2026-12-21: Harness v1.1.0\n\n${TABLE}\n\n- Last (#7), merged 2026-12-21\n\n## v1.0.0`));
  assert.deepEqual(versions(addChangelogEntry(V1, { ...PR, tag: 'v1.0' })).length, 2);
});

test('changelog: fences and lower headings in an entry do not hide or fake a version', () => {
  const body = '## Changelog\n### v1.0.0\n```\n## v1.0.0 — fake\n';
  const out = addChangelogEntry(V1, { ...PR, body });
  const again = addChangelogEntry(out, { ...PR, tag: 'v1.0.0', number: 6, title: 'Late' });
  assert.ok(again.endsWith('- First (#1), merged 2026-12-15\n- Late (#6), merged 2026-12-21\n'));
  assert.equal(versionNotes(again, 'v1.1.0'), 'PR #5, merged 2026-12-21: Harness v1.1.0\n\n### v1.0.0\n```\n## v1.0.0 — fake\n```');
});

test('versionNotes gives one version, without its heading', () => {
  const text = addChangelogEntry(V1, PR).replace(/\n/g, '\r\n');
  assert.equal(versionNotes(text, 'v1.1.0'), '- Harness v1.1.0 (#5), merged 2026-12-21');
  assert.equal(versionNotes(text, 'v1.0.0'), '- First (#1), merged 2026-12-15');
  assert.equal(versionNotes(text, 'v1.0'), null);
});

const repo = fileURLToPath(new URL('../../', import.meta.url));
const release = (args, env = {}) => spawnSync(process.execPath, [join(repo, 'scripts/ci/release.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

test('release.mjs: changelog reads the body from a file, notes prints the version', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rel-'));
  const file = join(dir, 'CHANGELOG.md'); const bodyFile = join(dir, 'body.md');
  writeFileSync(file, V1); writeFileSync(bodyFile, `## Changelog\n${TABLE}\n`);
  const r = release(['changelog', file, '--tag', 'v1.1.0', '--number', '5', '--merged', '2026-12-21', '--body-file', bodyFile], { PR_TITLE: 'T $(x)' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(release(['notes', file, '--tag', 'v1.1.0']).stdout, `PR #5, merged 2026-12-21: T $(x)\n\n${TABLE}\n`);
  assert.notEqual(release(['notes', file, '--tag', 'v9.9.9']).status, 0);
});

test('harness/CHANGELOG.md has one section for each version', () => {
  const found = versions(readFileSync(join(repo, 'harness/CHANGELOG.md'), 'utf8')).map((l) => l.split(' ')[1]);
  assert.deepEqual(found, [...new Set(found)]);
});

test('tag-on-merge never puts an expression in a shell script', () => {
  const wf = parseYaml(readFileSync(join(repo, '.github/workflows/tag-on-merge.yml'), 'utf8'));
  for (const step of wf.jobs.tag.steps.filter((s) => s.run)) assert.ok(!step.run.includes('${{'), step.name);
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
