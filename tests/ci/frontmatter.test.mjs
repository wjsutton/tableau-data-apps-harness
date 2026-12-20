import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  parseFrontmatter, validateAgent, validateCommand, validateSkill, validateConfig,
} from '../../scripts/ci/lib/frontmatter.mjs';

const agent = (fm) => `---\n${fm}\n---\n\nBody text.\n`;
const GOOD = 'name: scout\ndescription: Finds inspiration\nmodel: sonnet\ntools: Read, Grep, WebFetch';

test('valid agent passes', () => {
  assert.deepEqual(validateAgent(agent(GOOD), 'scout'), []);
});

test('tools as a YAML list and description as a folded block', () => {
  const fm = 'name: critic\ndescription: >\n  Scores the app\n  against the rubric\nmodel: sonnet\ntools:\n  - Read\n  - Bash';
  assert.deepEqual(validateAgent(agent(fm), 'critic'), []);
  const { data } = parseFrontmatter(agent(fm));
  assert.equal(data.description, 'Scores the app against the rubric\n');
  assert.deepEqual(data.tools, ['Read', 'Bash']);
});

test('missing keys are reported', () => {
  const errs = validateAgent(agent('name: scout\ndescription: x'), 'scout');
  assert.ok(errs.some((e) => e.includes('"model"')));
  assert.ok(errs.some((e) => e.includes('"tools"')));
});

test('model must be sonnet', () => {
  const errs = validateAgent(agent(GOOD.replace('sonnet', 'opus')), 'scout');
  assert.ok(errs.some((e) => /must be "sonnet"/.test(e)));
});

test('empty tools and description are rejected', () => {
  assert.ok(validateAgent(agent('name: a\ndescription: ""\nmodel: sonnet\ntools: []'), 'a').length >= 2);
});

test('name must match file name', () => {
  assert.ok(validateAgent(agent(GOOD), 'builder').some((e) => /does not match/.test(e)));
});

test('missing or unterminated frontmatter fails', () => {
  assert.match(validateAgent('# no frontmatter', 'x')[0], /frontmatter/);
  assert.match(validateAgent('---\nname: x\n', 'x')[0], /frontmatter/);
});

test('bad YAML line fails', () => {
  assert.match(validateAgent(agent('name scout'), 'scout')[0], /expected "key: value"/);
  assert.match(validateAgent(agent('name: a\nname: b'), 'a')[0], /unique/);
  assert.ok(validateAgent(agent(GOOD.replace('Finds', 'Scout. Modes: finds')), 'scout').length, 'a colon in plain text is not valid YAML');
});

test('commands need a description; model if present must be sonnet', () => {
  assert.deepEqual(validateCommand('---\ndescription: Build one app\nargument-hint: "[inbox-id]"\n---\nGo'), []);
  assert.ok(validateCommand('---\nargument-hint: x\n---\n').some((e) => /description/.test(e)));
  assert.ok(validateCommand('---\ndescription: x\nmodel: haiku\n---\n').some((e) => /sonnet/.test(e)));
});

test('skills need name matching folder + description', () => {
  assert.deepEqual(validateSkill('---\nname: vizcritique-pro\ndescription: x\n---\n', 'vizcritique-pro'), []);
  assert.ok(validateSkill('---\nname: other\ndescription: x\n---\n', 'vizcritique-pro').length === 1);
});

test('CRLF and BOM frontmatter parse', () => {
  const t = '﻿' + agent(GOOD).replace(/\n/g, '\r\n');
  assert.deepEqual(validateAgent(t, 'scout'), []);
});

test('harness/config.yaml in the repo is valid', () => {
  const p = fileURLToPath(new URL('../../harness/config.yaml', import.meta.url));
  assert.deepEqual(validateConfig(readFileSync(p, 'utf8')), []);
});

test('config: missing keys and bad types', () => {
  const errs = validateConfig('pass_threshold: 180\nmax_loops: 0\ngate_attempts: 1.5\ntest_attempts: 0\ndetective: maybe\ncloud_project: Will\n');
  assert.ok(errs.some((e) => /pass_threshold/.test(e)));
  assert.ok(errs.some((e) => /max_loops/.test(e)));
  assert.ok(errs.some((e) => /"gate_attempts" must be an integer/.test(e)));
  assert.ok(errs.some((e) => /"test_attempts" must be an integer/.test(e)));
  assert.ok(errs.some((e) => /"detective" must be on or off/.test(e)));
  assert.ok(errs.some((e) => /missing required key "target_query_s"/.test(e)));
  assert.ok(errs.some((e) => /missing required key "site"/.test(e)));
  assert.match(validateConfig('a: 1\n  bad: indent')[0], /does not parse/);
});
