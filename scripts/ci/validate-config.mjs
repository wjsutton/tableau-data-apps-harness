#!/usr/bin/env node
// Validates agent/command/skill frontmatter, settings.json, .mcp.json and harness/config.yaml.
// Usage: node scripts/ci/validate-config.mjs [repoRoot]   (exit 1 on any error)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { validateAgent, validateCommand, validateSkill, validateConfig } from './lib/frontmatter.mjs';

const root = resolve(process.argv[2] ?? '.');
const errors = [];
let checked = 0;
const list = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)) : []);

/** Check one file, which must be there. `validate` takes its text and returns a list of errors. */
function check(path, validate) {
  if (!existsSync(join(root, path))) { errors.push(`${path}: missing`); return; }
  checked++;
  for (const e of validate(readFileSync(join(root, path), 'utf8'))) errors.push(`${path}: ${e}`);
}

for (const [kind, validate] of [['agent', validateAgent], ['command', validateCommand]]) {
  const files = list(`.claude/${kind}s`).filter((f) => f.endsWith('.md'));
  if (!files.length) errors.push(`.claude/${kind}s/: no ${kind} files found`);
  for (const f of files) check(`.claude/${kind}s/${f}`, (text) => validate(text, basename(f, '.md')));
}

for (const d of list('.claude/skills')) {
  if (statSync(join(root, '.claude/skills', d)).isDirectory()) check(`.claude/skills/${d}/SKILL.md`, (text) => validateSkill(text, d));
}

for (const p of ['.claude/settings.json', '.mcp.json']) {
  check(p, (text) => {
    try {
      const j = JSON.parse(text);
      return p === '.mcp.json' && (typeof j.mcpServers !== 'object' || j.mcpServers === null) ? ['missing "mcpServers" object'] : [];
    } catch (e) { return [`invalid JSON: ${e.message}`]; }
  });
}

check('harness/config.yaml', validateConfig);

if (errors.length) {
  for (const e of errors) console.log(`::error::${e}`);
  console.log(`\n${errors.length} problem(s) in ${checked} file(s) checked.`);
  process.exit(1);
}
console.log(`OK: ${checked} file(s) valid.`);
