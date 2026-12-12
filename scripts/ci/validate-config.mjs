#!/usr/bin/env node
// Validates agent/command/skill frontmatter, settings.json, .mcp.json and harness/config.yaml.
// Usage: node scripts/ci/validate-config.mjs [repoRoot]   (exit 1 on any error)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, resolve } from 'node:path';
import { validateAgent, validateCommand, validateSkill, validateConfig } from './lib/frontmatter.mjs';

const root = resolve(process.argv[2] ?? '.');
const errors = [];
let checked = 0;
const read = (p) => readFileSync(join(root, p), 'utf8');
const report = (file, errs) => { checked++; for (const e of errs) errors.push(`${file}: ${e}`); };
const listMd = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).filter((f) => f.endsWith('.md')) : null);

const agents = listMd('.claude/agents');
if (!agents || agents.length === 0) errors.push('.claude/agents/: no agent files found');
for (const f of agents ?? []) report(`.claude/agents/${f}`, validateAgent(read(`.claude/agents/${f}`), basename(f, '.md')));

const commands = listMd('.claude/commands');
if (!commands || commands.length === 0) errors.push('.claude/commands/: no command files found');
for (const f of commands ?? []) report(`.claude/commands/${f}`, validateCommand(read(`.claude/commands/${f}`)));

if (existsSync(join(root, '.claude/skills'))) {
  for (const d of readdirSync(join(root, '.claude/skills'))) {
    if (!statSync(join(root, '.claude/skills', d)).isDirectory()) continue;
    const p = `.claude/skills/${d}/SKILL.md`;
    if (!existsSync(join(root, p))) { errors.push(`${p}: missing`); continue; }
    report(p, validateSkill(read(p), d));
  }
}

for (const p of ['.claude/settings.json', '.mcp.json']) {
  if (!existsSync(join(root, p))) { errors.push(`${p}: missing`); continue; }
  try {
    const j = JSON.parse(read(p));
    if (p === '.mcp.json' && (typeof j.mcpServers !== 'object' || j.mcpServers === null)) {
      errors.push(`${p}: missing "mcpServers" object`);
    }
    checked++;
  } catch (e) { errors.push(`${p}: invalid JSON: ${e.message}`); }
}

if (!existsSync(join(root, 'harness/config.yaml'))) errors.push('harness/config.yaml: missing');
else report('harness/config.yaml', validateConfig(read('harness/config.yaml')));

if (errors.length) {
  for (const e of errors) console.log(`::error::${e}`);
  console.log(`\n${errors.length} problem(s) in ${checked} file(s) checked.`);
  process.exit(1);
}
console.log(`OK: ${checked} file(s) valid.`);
