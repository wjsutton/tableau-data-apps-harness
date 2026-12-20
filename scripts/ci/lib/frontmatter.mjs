// Validation of Claude Code config files (PRD §12.3 "Agent, skill and config files are valid").
import { parse } from 'yaml';

/** Parse a YAML document that must be a map of keys. Throws if it isn't valid YAML. */
export function parseYamlMap(text) {
  const data = parse(text);
  if (data === null || typeof data !== 'object' || Array.isArray(data)) throw new Error('expected "key: value" lines');
  return data;
}

/** Split `---` frontmatter from a markdown file. Returns { data, body } or throws. */
export function parseFrontmatter(text) {
  const t = text.replace(/^﻿/, '');
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!m) throw new Error('missing YAML frontmatter (file must start with a --- block)');
  return { data: parseYamlMap(m[1]), body: t.slice(m[0].length) };
}

const nonEmptyString = (v) => typeof v === 'string' && v.trim() !== '';
const toolsOk = (v) => nonEmptyString(v) || (Array.isArray(v) && v.length > 0 && v.every(nonEmptyString));

/** Validate .claude/agents/<name>.md. Returns a list of error strings. */
export function validateAgent(text, fileBase) {
  let data;
  try { ({ data } = parseFrontmatter(text)); } catch (e) { return [e.message]; }
  const errs = [];
  for (const k of ['name', 'description', 'model', 'tools']) if (!(k in data)) errs.push(`missing "${k}"`);
  if ('name' in data && !nonEmptyString(data.name)) errs.push('"name" must be a non-empty string');
  if ('name' in data && nonEmptyString(data.name) && fileBase && data.name !== fileBase) {
    errs.push(`"name" (${data.name}) does not match the file name (${fileBase})`);
  }
  if ('description' in data && !nonEmptyString(data.description)) errs.push('"description" must be a non-empty string');
  if ('model' in data && data.model !== 'sonnet') errs.push(`"model" must be "sonnet" (PRD §7.2), got ${JSON.stringify(data.model)}`);
  if ('tools' in data && !toolsOk(data.tools)) errs.push('"tools" must be a non-empty comma list or YAML list');
  return errs;
}

/** Validate .claude/commands/<name>.md: frontmatter must parse and have a description. */
export function validateCommand(text) {
  let data;
  try { ({ data } = parseFrontmatter(text)); } catch (e) { return [e.message]; }
  const errs = [];
  if (!nonEmptyString(data.description)) errs.push('missing "description"');
  if ('model' in data && data.model !== 'sonnet') errs.push(`"model" must be "sonnet" if set, got ${JSON.stringify(data.model)}`);
  if ('allowed-tools' in data && !toolsOk(data['allowed-tools'])) errs.push('"allowed-tools" must be a non-empty list or string');
  return errs;
}

/** Validate .claude/skills/<dir>/SKILL.md: name + description. */
export function validateSkill(text, dirName) {
  let data;
  try { ({ data } = parseFrontmatter(text)); } catch (e) { return [e.message]; }
  const errs = [];
  if (!nonEmptyString(data.name)) errs.push('missing "name"');
  else if (dirName && data.name !== dirName) errs.push(`"name" (${data.name}) does not match the folder name (${dirName})`);
  if (!nonEmptyString(data.description)) errs.push('missing "description"');
  return errs;
}

export const CONFIG_RULES = {
  pass_threshold: (v) => (Number.isFinite(v) && v >= 0 && v <= 100) || 'must be a number 0–100',
  max_loops: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  detective: (v) => v === 'on' || v === 'off' || 'must be on or off',
  detective_minutes: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  research_searches: (v) => (Number.isInteger(v) && v >= 0) || 'must be an integer, 0 or more',
  gate_attempts: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  test_attempts: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  score_noise: (v) => (Number.isFinite(v) && v >= 0) || 'must be a number, 0 or more',
  target_query_s: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  target_app_s: (v) => (Number.isFinite(v) && v > 0) || 'must be a number above 0',
  cloud_project: (v) => nonEmptyString(v) || 'must be a non-empty string',
  site: (v) => nonEmptyString(v) || 'must be a non-empty string',
};

/** Validate harness/config.yaml. Returns a list of error strings. */
export function validateConfig(text) {
  let data;
  try { data = parseYamlMap(text); } catch (e) { return [`does not parse: ${e.message}`]; }
  const errs = [];
  for (const [k, rule] of Object.entries(CONFIG_RULES)) {
    if (!(k in data)) { errs.push(`missing required key "${k}"`); continue; }
    const ok = rule(data[k]);
    if (ok !== true) errs.push(`"${k}" ${ok} (got ${JSON.stringify(data[k])})`);
  }
  return errs;
}
