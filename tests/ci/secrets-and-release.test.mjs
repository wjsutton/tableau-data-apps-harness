import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { scanDiff } from '../../scripts/ci/secrets-scan.mjs';
import { nextVersionTag, bumpMinor, addChangelogEntry, changelogSection, versionNotes } from '../../scripts/ci/lib/release.mjs';
import { compareDirs } from '../../scripts/ci/vizcritique-compare.mjs';
import { start, tmpDir } from '../helpers.ts';

// Fake secrets are assembled at runtime so this file never trips the scanner itself.
const rnd = (n, chars = 'aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0z') => Array.from({ length: n }, (_, i) => chars[(i * 7) % chars.length]).join('');
const ANTHROPIC = ['sk', 'ant', 'api03', rnd(40)].join('-');

test('secrets scan: each kind of secret is found, a reference or placeholder is not, and the secret is never shown', () => {
  for (const [line, id] of [
    ['ok line', null],
    [`KEY=${ANTHROPIC}`, 'anthropic-api-key'],
    [`KEY=sk-ant-${rnd(40)}`, 'anthropic-key-generic'],
    [`secret: ${rnd(22)}==:${rnd(32)}`, 'tableau-pat-secret'],
    [`TABLEAU_PAT_VALUE=${rnd(20)}`, 'tableau-secret-assignment'],
    ['TABLEAU_PAT_VALUE: ${{ secrets.TABLEAU_PAT_VALUE }}', null],
    ['TABLEAU_PAT_VALUE=$TABLEAU_PAT_VALUE', null],
    ['TABLEAU_PAT_VALUE=<your-pat>', null],
    [`KEY=${ANTHROPIC} # secrets-scan: allow`, null],
    [`TABLEAU_CONNECTED_APP_SECRET_VALUE=${rnd(40)}`, 'tableau-secret-assignment'],
    [`CONNECTED_APP_SECRET_VALUE=${rnd(40)}`, 'tableau-secret-assignment'],
    [`token="${[`eyJ${rnd(20)}`, rnd(40), rnd(30)].join('.')}"`, 'jwt'],
    [`ghp_${rnd(36)}`, 'github-token'],
    [`github_pat_${rnd(50)}`, 'github-token'],
    [`AKIA${'ABCD'.repeat(4)}`, 'aws-access-key'],
    [`xoxb-${rnd(20)}`, 'slack-token'],
    [['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' '), 'private-key'],
    [`sk-${rnd(40)}`, 'openai-key'],
    [`AIza${rnd(35)}`, 'google-api-key'],
  ]) {
    const found = scanDiff(`--- a/f.txt\n+++ b/f.txt\n@@ -0,0 +1,1 @@\n+${line}\n`);
    assert.deepEqual(found.map((f) => f.id), id ? [id] : [], line);
    for (const { preview } of found) assert.match(preview, /^.{6}…\(\d+ chars\)$/);
  }
});

test('secrets scan: only added lines count, and each is found at its own line', () => {
  const found = scanDiff(`--- a/f\n+++ b/f\n@@ -1,2 +1,3 @@\n-KEY=${ANTHROPIC}\n context ${ANTHROPIC}\n+ok\n+KEY=${ANTHROPIC}\n`);
  assert.deepEqual(found, [{ file: 'f', line: 3, id: 'anthropic-api-key', preview: `sk-ant…(${ANTHROPIC.length} chars)` }]);
});

test('nextVersionTag and bumpMinor', () => {
  for (const [tags, level, next] of [
    [[], undefined, 'v1.0.0'],
    [['v1'], undefined, 'v1.0.0'],
    [['v1', 'v1.0.0'], undefined, 'v1.1.0'],
    [['v1.0.0'], 'patch', 'v1.0.1'],
    [['v1.9.0', 'v1.10.2', 'v1.2.5', 'junk', 'v1-beta', 'v2'], undefined, 'v1.11.0'],
    [['v1.9.0', 'v1.10.2', 'v1.2.5'], 'patch', 'v1.10.3'],
  ]) assert.equal(nextVersionTag(tags, level), next, `after ${tags}`);
  assert.deepEqual([bumpMinor('0.1.0'), bumpMinor('1.4.7\n')], ['0.2.0', '1.5.0']);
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

test('changelog: the section of the PR body', () => {
  const fenced = '- a\n\n```md\n## Not a heading\n~~~\n```\n- b';
  for (const [what, body, section] of [
    ['runs to the next heading', `Intro\r\n\r\n## Changelog\r\n\r\n${TABLE.replace(/\n/g, '\r\n')}\r\n\r\n## Testing\r\nx`, TABLE],
    ['runs on past a lower heading', '## Changelog\n- a\n\n### Fixes\n- b\n# Next\n- c', '- a\n\n### Fixes\n- b'],
    ['runs to the end', '## Changelog\n- a\n  - b\n', '- a\n  - b'],
    ['a # without a space is not a heading', '## Changelog\n\n#12 is fixed\n##notaheading\n', '#12 is fixed\n##notaheading'],
    ['a heading in a fence is not one', `\`\`\`\n## Changelog\nexample\n\`\`\`\n\n## Changelog\n${fenced}\n\n## End`, fenced],
    ['a longer fence', '## Changelog\n````\n```\n## x\n````\ny\n## End', '````\n```\n## x\n````\ny'],
    ['no body', undefined, ''],
    ['no body, from GitHub', null, ''],
    ['an empty body', '', ''],
    ['no section', 'Just text', ''],
    ['a heading of the wrong level', '### Changelog\n- a', ''],
    ['an empty section', '## Changelog\n\n## Next\nx', ''],
    ['only a comment', '## Changelog\n<!-- fill\nin -->\n', ''],
  ]) assert.equal(changelogSection(body), section, what);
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

const release = (args, env = {}) => spawnSync(process.execPath, ['scripts/ci/release.mjs', ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

test('release.mjs: changelog reads the body from a file, notes prints the version', () => {
  const dir = tmpDir('rel-');
  const file = join(dir, 'CHANGELOG.md'); const bodyFile = join(dir, 'body.md');
  writeFileSync(file, V1); writeFileSync(bodyFile, `## Changelog\n${TABLE}\n`);
  const r = release(['changelog', file, '--tag', 'v1.1.0', '--number', '5', '--merged', '2026-12-21', '--body-file', bodyFile], { PR_TITLE: 'T $(x)' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(release(['notes', file, '--tag', 'v1.1.0']).stdout, `PR #5, merged 2026-12-21: T $(x)\n\n${TABLE}\n`);
  assert.notEqual(release(['notes', file, '--tag', 'v9.9.9']).status, 0);
});

test('harness/CHANGELOG.md has one section for each version', () => {
  const found = versions(readFileSync('harness/CHANGELOG.md', 'utf8')).map((l) => l.split(' ')[1]);
  assert.deepEqual(found, [...new Set(found)]);
});

describe('tag-on-merge', { concurrency: true }, () => {
  const { steps } = parseYaml(readFileSync('.github/workflows/tag-on-merge.yml', 'utf8')).jobs.tag;
  const tagStep = steps.find((s) => s.id === 'tag').run;

  test('never puts an expression in a shell script', () => {
    for (const step of steps.filter((s) => s.run)) assert.ok(!step.run.includes('${{'), step.name);
  });

  /** Runs git in a folder, and returns what it printed. */
  const gitIn = (dir) => {
    // A commit hook sets GIT_DIR and more, which would point these commands at this repo.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT')));
    Object.assign(env, { GIT_CONFIG_GLOBAL: `${dir}/gitconfig`, GIT_CONFIG_NOSYSTEM: '1' });
    const git = (...args) => { const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    return { git, env };
  };

  // A bare repo at v1.0.0, and two checkouts of it: "work" for the workflow, and "rival". Made once, then copied.
  const made = tmpDir('tag-made-').replaceAll('\\', '/');
  {
    const { git } = gitIn(made);
    writeFileSync(join(made, 'gitconfig'), '[user]\nname = t\nemail = t@example.org\n');
    writeFileSync(join(made, 'pr-title.txt'), 'Harness $(x)\n'); writeFileSync(join(made, 'pr-body.md'), '');
    git('init', '-q', '--bare', '-b', 'main', 'origin.git');
    git('init', '-q', '-b', 'main', 'work');
    git('-C', 'work', 'remote', 'add', 'origin', '../origin.git');
    for (const f of ['release.mjs', 'lib/release.mjs']) cpSync(join('scripts/ci', f), join(made, 'work/scripts/ci', f));
    mkdirSync(join(made, 'work/harness'));
    writeFileSync(join(made, 'work/harness/CHANGELOG.md'), V1);
    git('-C', 'work', 'add', '.'); git('-C', 'work', 'commit', '-q', '-m', 'first'); git('-C', 'work', 'tag', 'v1.0.0');
    git('-C', 'work', 'push', '-q', 'origin', 'HEAD:main', 'v1.0.0');
    cpSync(join(made, 'work'), join(made, 'rival'), { recursive: true });
  }

  /** A copy of those repos, to run the workflow's own tag step in. */
  function releaseRepo() {
    const dir = tmpDir('tag-').replaceAll('\\', '/');
    cpSync(made, dir, { recursive: true });
    const { git, env } = gitIn(dir);
    Object.assign(env, { RUNNER_TEMP: dir, GITHUB_OUTPUT: `${dir}/output`, GITHUB_STEP_SUMMARY: `${dir}/summary`, PR_NUMBER: '5', MERGED: '2026-12-21', LEVEL: 'minor' });
    return {
      dir, git,
      run: () => start('bash', ['-c', tagStep], { cwd: `${dir}/work`, env }),
      hook: (path, script) => writeFileSync(join(dir, path), `#!/bin/sh\n${script}\n`, { mode: 0o755 }),
      tags: () => git('-C', 'origin.git', 'tag').split('\n'),
      changelog: () => git('-C', 'origin.git', 'show', 'main:harness/CHANGELOG.md'),
      output: () => (existsSync(`${dir}/output`) ? readFileSync(`${dir}/output`, 'utf8') : ''),
    };
  }

  test('a tag that is refused takes the changelog commit with it, so a re-run can release', async () => {
    const r = releaseRepo();
    r.hook('origin.git/hooks/update', 'case "$1" in refs/tags/*) exit 1;; esac');
    assert.equal((await r.run()).status, 1);
    assert.deepEqual([r.tags(), r.changelog(), r.output()], [['v1.0.0'], V1.trim(), '']);
    rmSync(join(r.dir, 'origin.git/hooks/update'));
    const again = await r.run();
    assert.equal(again.status, 0, again.stderr);
    assert.deepEqual([r.tags(), r.output()], [['v1.0.0', 'v1.1.0'], 'tag=v1.1.0\n']);
    assert.equal(r.git('-C', 'origin.git', 'rev-parse', 'v1.1.0^{commit}'), r.git('-C', 'origin.git', 'rev-parse', 'main'));
  });

  // The rival pushes after this push has read the remote, once: a commit alone, then a commit with the same tag.
  for (const [rival, tag, want] of [['a commit', '', 'v1.1.0'], ['the same tag', 'v1.1.0', 'v1.2.0']])
    test(`a race lost to ${rival} is tried again on top of the winner`, async () => {
      const r = releaseRepo();
      r.hook('work/.git/hooks/pre-push', `[ -e "${r.dir}/raced" ] && exit 0\ntouch "${r.dir}/raced"\nunset $(git rev-parse --local-env-vars)\ncd "${r.dir}/rival" || exit 1\ngit commit -q --allow-empty -m rival\n${tag && `git tag -a ${tag} -m rival`}\ngit push -q origin HEAD:main ${tag}`);
      const ran = await r.run();
      assert.equal(ran.status, 0, ran.stderr);
      assert.match(ran.stdout, /attempt 1\); retrying/);
      assert.deepEqual([r.tags().at(-1), r.output()], [want, `tag=${want}\n`]);
      assert.equal(r.git('-C', 'origin.git', 'log', '--format=%s', 'main'), `chore(release): ${want} [skip ci]\nrival\nfirst`);
      assert.equal(r.changelog().match(/\(#5\)/g).length, 1);
    });
});

test('compareDirs reports missing, extra and different files', () => {
  const [a, b] = [tmpDir('cmp-'), tmpDir('cmp-')];
  for (const d of [a, b]) mkdirSync(join(d, 'sub'));
  writeFileSync(join(a, 'same.md'), 'x'); writeFileSync(join(b, 'same.md'), 'x');
  writeFileSync(join(a, 'sub/crlf.md'), 'line\r\n'); writeFileSync(join(b, 'sub/crlf.md'), 'line\n');
  writeFileSync(join(a, 'extra.md'), 'e'); writeFileSync(join(b, 'new.md'), 'n');
  assert.deepEqual(compareDirs(a, b), { missing: ['new.md'], extra: ['extra.md'], different: ['sub/crlf.md'], identical: false });
});
