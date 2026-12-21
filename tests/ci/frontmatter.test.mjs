import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFrontmatter, validateAgent, validateCommand, validateSkill, validateConfig } from '../../scripts/ci/lib/frontmatter.mjs';

const md = (fm) => `---\n${fm}\n---\n\nBody text.\n`;
const GOOD = 'name: scout\ndescription: Finds inspiration\nmodel: sonnet\ntools: Read, Grep, WebFetch';
const LISTS = 'name: scout\ndescription: >\n  Scores the app\n  against the rubric\nmodel: sonnet\ntools:\n  - Read\n  - Bash';

/** Each row: what it is, the file, and the errors it gives, in order. `name` is the file's or folder's name. */
const cases = (kind, validate, name, rows) => {
  for (const [what, text, errors] of rows)
    test(`${kind}: ${what}`, () => {
      const got = validate(text, name);
      assert.equal(got.length, errors.length, got.join('\n'));
      errors.forEach((e, i) => assert.match(got[i], e));
    });
};

cases('agent', validateAgent, 'scout', [
  ['valid', md(GOOD), []],
  ['tools as a YAML list and description as a folded block', md(LISTS), []],
  ['CRLF and a BOM', '\ufeff' + md(GOOD).replace(/\n/g, '\r\n'), []],
  ['missing keys', md('name: scout\ndescription: x'), [/"model"/, /"tools"/]],
  ['a model other than sonnet', md(GOOD.replace('sonnet', 'opus')), [/must be "sonnet"/]],
  ['empty description and tools', md('name: scout\ndescription: ""\nmodel: sonnet\ntools: []'), [/"description" must be/, /"tools" must be/]],
  ['a name that is not the file name', md(GOOD.replace('scout', 'builder')), [/does not match/]],
  ['no frontmatter', '# no frontmatter', [/frontmatter/]],
  ['unterminated frontmatter', '---\nname: scout\n', [/frontmatter/]],
  ['a line with no key', md('name scout'), [/expected "key: value"/]],
  ['a key given twice', md('name: scout\nname: b'), [/unique/]],
  ['a colon in plain text, which is not valid YAML', md(GOOD.replace('Finds', 'Scout. Modes: finds')), [/./]],
]);

cases('command', validateCommand, 'x', [
  ['valid', md('description: Build one app\nargument-hint: "[inbox-id]"'), []],
  ['no description', md('argument-hint: x'), [/description/]],
  ['a model other than sonnet', md('description: x\nmodel: haiku'), [/sonnet/]],
]);

cases('skill', validateSkill, 'vizcritique-pro', [
  ['valid', md('name: vizcritique-pro\ndescription: x'), []],
  ['a name that is not the folder name', md('name: other\ndescription: x'), [/does not match/]],
]);

test('parseFrontmatter reads lists and folded text', () => {
  const { description, tools } = parseFrontmatter(md(LISTS)).data;
  assert.deepEqual([description, tools], ['Scores the app against the rubric\n', ['Read', 'Bash']]);
});

test('config: the one in the repo is valid; missing keys and bad values each have an error', () => {
  assert.deepEqual(validateConfig(readFileSync('harness/config.yaml', 'utf8')), []);
  const errors = validateConfig('pass_threshold: 180\nmax_loops: 0\ngate_attempts: 1.5\ntest_attempts: 0\ndetective: maybe\ncloud_project: Will\n');
  for (const e of [
    /"pass_threshold" must be/, /"max_loops" must be/, /"gate_attempts" must be an integer/, /"test_attempts" must be an integer/, /"detective" must be on or off/,
    /missing required key "target_query_s"/, /missing required key "score_noise"/,
  ]) assert.ok(errors.some((got) => e.test(got)), `${e} in:\n${errors.join('\n')}`);
  assert.ok(!errors.some((got) => /cloud_project/.test(got)));
  assert.match(validateConfig('a: 1\n  bad: indent')[0], /does not parse/);
});
