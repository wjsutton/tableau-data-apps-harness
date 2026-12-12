// Dependency-free validation of Claude Code config files (PRD §12.3 "Agent, skill and config
// files are valid"). Parses the small YAML subset used in frontmatter and harness/config.yaml:
// top-level `key: scalar`, inline `[a, b]` lists, `- item` block lists, `|`/`>` block scalars,
// and `#` comments. Nested maps are kept as raw text (not validated).

function stripComment(v) {
  let q = null;
  for (let i = 0; i < v.length; i++) {
    const c = v[i];
    if (q) { if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === '#' && (i === 0 || /\s/.test(v[i - 1]))) return v.slice(0, i).trimEnd();
  }
  return v;
}

function scalar(raw) {
  const v = raw.trim();
  if (v === '') return '';
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    const inner = v.slice(1, -1);
    return v[0] === '"' ? inner.replace(/\\"/g, '"').replace(/\\n/g, '\n') : inner.replace(/''/g, "'");
  }
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim();
    return inner === '' ? [] : inner.split(',').map((s) => scalar(s));
  }
  if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
  if (/^(null|~)$/i.test(v)) return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

/** Parse a YAML document (subset). Throws on lines it cannot understand. */
export function parseSimpleYaml(text) {
  const out = {};
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(#.*)?$/.test(line)) continue;
    if (/^\s/.test(line)) throw new Error(`line ${i + 1}: unexpected indentation: ${line.trim()}`);
    const m = line.match(/^([A-Za-z0-9_.-]+)\s*:(?:\s+(.*))?$/);
    if (!m) throw new Error(`line ${i + 1}: expected "key: value": ${line}`);
    const key = m[1];
    if (key in out) throw new Error(`line ${i + 1}: duplicate key "${key}"`);
    const rest = stripComment(m[2] ?? '').trim();
    // Collect the indented block that follows (block list, block scalar or nested map).
    const block = [];
    while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || /^\s*$/.test(lines[i + 1]))) {
      // stop at a blank line followed by a top-level key
      if (/^\s*$/.test(lines[i + 1])) {
        let j = i + 1;
        while (j < lines.length && /^\s*$/.test(lines[j])) j++;
        if (j >= lines.length || !/^\s/.test(lines[j])) break;
      }
      block.push(lines[++i]);
    }
    if (/^[|>][+-]?$/.test(rest)) {
      const body = block.map((l) => l.replace(/^\s+/, ''));
      out[key] = rest[0] === '|' ? body.join('\n').trim() : body.join(' ').replace(/\s+/g, ' ').trim();
    } else if (rest === '' && block.length && block.every((l) => /^\s*(-\s|-$|#|$)/.test(l))) {
      out[key] = block.filter((l) => /^\s*-/.test(l)).map((l) => scalar(stripComment(l.replace(/^\s*-\s?/, ''))));
    } else if (rest === '' && block.length) {
      out[key] = { __raw: block.join('\n') };
    } else {
      if (block.length) throw new Error(`line ${i + 1}: value for "${key}" followed by an indented block`);
      out[key] = scalar(rest);
    }
  }
  return out;
}

/** Split `---` frontmatter from a markdown file. Returns { data, body } or throws. */
export function parseFrontmatter(text) {
  const t = text.replace(/^﻿/, '');
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
  if (!m) throw new Error('missing YAML frontmatter (file must start with a --- block)');
  return { data: parseSimpleYaml(m[1]), body: t.slice(m[0].length) };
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
  flat_loops_stop: (v) => (Number.isInteger(v) && v >= 1) || 'must be an integer ≥ 1',
  cloud_project: (v) => nonEmptyString(v) || 'must be a non-empty string',
  site: (v) => nonEmptyString(v) || 'must be a non-empty string',
};

/** Validate harness/config.yaml. Returns a list of error strings. */
export function validateConfig(text) {
  let data;
  try { data = parseSimpleYaml(text); } catch (e) { return [`does not parse: ${e.message}`]; }
  const errs = [];
  for (const [k, rule] of Object.entries(CONFIG_RULES)) {
    if (!(k in data)) { errs.push(`missing required key "${k}"`); continue; }
    const ok = rule(data[k]);
    if (ok !== true) errs.push(`"${k}" ${ok} (got ${JSON.stringify(data[k])})`);
  }
  return errs;
}
