// Validation of Claude Code config files (PRD §12.3 "Agent, skill and config files are valid").
import { parse } from 'yaml';

/** Parse a YAML document that must be a map of keys. Throws if it isn't valid YAML. */
export function parseYamlMap(text) {
  const data = parse(text);
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error('expected "key: value" lines');
  return data;
}

/** Read the `---` frontmatter of a markdown file. Returns { data } or throws. */
export function parseFrontmatter(text) {
  const m = text.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!m) throw new Error('missing YAML frontmatter (file must start with a --- block)');
  return { data: parseYamlMap(m[1]) };
}

const nonEmptyString = (v) => typeof v === 'string' && v.trim() !== '';
const toolsOk = (v) => nonEmptyString(v) || (Array.isArray(v) && v.length > 0 && v.every(nonEmptyString));

/** Makes a validator of frontmatter. `rules` lists [is it wrong, what to say]; the validator returns what to say. */
const validator = (rules) => (text, name) => {
  let data;
  try { ({ data } = parseFrontmatter(text)); } catch (e) { return [e.message]; }
  return rules(data, name).filter(([wrong]) => wrong).map(([, message]) => message);
};

/** Validate .claude/agents/<name>.md. Returns a list of error strings. */
export const validateAgent = validator((data, fileBase) => [
  ...['name', 'description', 'model', 'tools'].map((k) => [!(k in data), `missing "${k}"`]),
  ['name' in data && !nonEmptyString(data.name), '"name" must be a non-empty string'],
  [nonEmptyString(data.name) && fileBase && data.name !== fileBase, `"name" (${data.name}) does not match the file name (${fileBase})`],
  ['description' in data && !nonEmptyString(data.description), '"description" must be a non-empty string'],
  ['model' in data && data.model !== 'sonnet', `"model" must be "sonnet" (PRD §7.2), got ${JSON.stringify(data.model)}`],
  ['tools' in data && !toolsOk(data.tools), '"tools" must be a non-empty comma list or YAML list'],
]);

/** Validate .claude/commands/<name>.md: frontmatter must parse and have a description. */
export const validateCommand = validator((data) => [
  [!nonEmptyString(data.description), 'missing "description"'],
  ['model' in data && data.model !== 'sonnet', `"model" must be "sonnet" if set, got ${JSON.stringify(data.model)}`],
  ['allowed-tools' in data && !toolsOk(data['allowed-tools']), '"allowed-tools" must be a non-empty list or string'],
]);

/** Validate .claude/skills/<dir>/SKILL.md: name + description. */
export const validateSkill = validator((data, dirName) => [
  [!nonEmptyString(data.name), 'missing "name"'],
  [nonEmptyString(data.name) && dirName && data.name !== dirName, `"name" (${data.name}) does not match the folder name (${dirName})`],
  [!nonEmptyString(data.description), 'missing "description"'],
]);

export const CONFIG_RULES = {
  pass_threshold: (v) => (Number.isFinite(v) && v >= 0 && v <= 100) || 'must be a number 0–100',
  max_loops: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  local_loops: (v) => (Number.isInteger(v) && v >= 0) || 'must be an integer, 0 or more',
  live_smoke: (v) => v === 'on' || v === 'off' || 'must be on or off',
  concepts: (v) => (Number.isInteger(v) && v >= 0) || 'must be an integer, 0 or more',
  critics: (v) => (Number.isInteger(v) && v >= 1 && v <= 8 && v % 2 === 1) || 'must be an odd integer, 1 to 7',
  opus_critics: (v) => (Number.isInteger(v) && v >= 0 && v <= 7) || 'must be an integer, 0 to 7',
  detective: (v) => v === 'on' || v === 'off' || 'must be on or off',
  detective_minutes: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  research_searches: (v) => (Number.isInteger(v) && v >= 0) || 'must be an integer, 0 or more',
  question_searches: (v) => (Number.isInteger(v) && v >= 0) || 'must be an integer, 0 or more',
  gate_attempts: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  test_attempts: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  score_noise: (v) => (Number.isFinite(v) && v >= 0) || 'must be a number, 0 or more',
  target_query_s: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  target_app_s: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  cloud_project: (v) => nonEmptyString(v) || 'must be a non-empty string',
};

/** Validate harness/config.yaml. Returns a list of error strings. */
export function validateConfig(text) {
  let data;
  try { data = parseYamlMap(text); } catch (e) { return [`does not parse: ${e.message}`]; }
  return Object.entries(CONFIG_RULES).flatMap(([k, rule]) => {
    if (!(k in data)) return [`missing required key "${k}"`];
    const ok = rule(data[k]);
    return ok === true ? [] : [`"${k}" ${ok} (got ${JSON.stringify(data[k])})`];
  });
}
