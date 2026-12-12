// Build runs/<id>/harness-map.json (PRD §11) from .claude/agents/*.md frontmatter and stats totals.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse as parseYaml } from 'yaml';
import type { Stats } from './compute.ts';

export interface AgentDef {
  name: string;
  model: string | null;
  skills: string[];
  mcps: string[];
}

function toList(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') return v.split(',').map((s) => s.trim()).filter(Boolean);
  if (v && typeof v === 'object') return Object.keys(v); // map form, e.g. mcpServers: {tableau: {...}}
  return [];
}

const uniq = (xs: string[]) => [...new Set(xs)].sort();

/** Parse an agent .md file's YAML frontmatter. Never throws; returns null if there is no usable frontmatter. */
export function parseAgentFile(text: string, fallbackName: string): AgentDef | null {
  const m = text.match(/^﻿?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  let fm: any;
  try {
    fm = parseYaml(m[1]);
  } catch {
    return null;
  }
  if (!fm || typeof fm !== 'object') return null;

  const mcps: string[] = [];
  for (const s of toList(fm.mcpServers ?? fm.mcp_servers ?? fm.mcps)) {
    if (typeof s === 'string') mcps.push(s);
    else if (s && typeof s === 'object') mcps.push(...Object.keys(s)); // inline definition {name: {...}}
  }
  // Tools like mcp__tableau__get-view-image or mcp__tableau-public__* also imply the server.
  for (const t of toList(fm.tools)) {
    const mm = typeof t === 'string' ? t.match(/^mcp__(.+?)__/) : null;
    if (mm) mcps.push(mm[1]);
  }
  const skills = toList(fm.skills).filter((s): s is string => typeof s === 'string');
  return {
    name: typeof fm.name === 'string' ? fm.name : fallbackName,
    model: typeof fm.model === 'string' ? fm.model : null,
    skills: uniq(skills),
    mcps: uniq(mcps),
  };
}

export function readAgentDefs(repoRoot: string, log: (m: string) => void = () => {}): AgentDef[] {
  const dir = path.join(repoRoot, '.claude', 'agents');
  if (!fs.existsSync(dir)) return [];
  const out: AgentDef[] = [];
  for (const f of fs.readdirSync(dir).sort()) {
    if (!f.endsWith('.md')) continue;
    try {
      const def = parseAgentFile(fs.readFileSync(path.join(dir, f), 'utf8'), f.replace(/\.md$/, ''));
      if (def) out.push(def);
      else log(`no frontmatter in .claude/agents/${f}`);
    } catch (err) {
      log(`could not read .claude/agents/${f}: ${(err as Error).message}`);
    }
  }
  return out;
}

function readJson(p: string): any {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export function harnessVersion(repoRoot: string): string {
  try {
    return execFileSync('git', ['describe', '--tags', '--always', '--dirty'], { cwd: repoRoot, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

function coordinatorDef(repoRoot: string, modelAlias: string): Omit<AgentDef, 'name'> {
  const settings = readJson(path.join(repoRoot, '.claude', 'settings.json')) ?? {};
  const mcpJson = readJson(path.join(repoRoot, '.mcp.json')) ?? {};
  const skillsDir = path.join(repoRoot, '.claude', 'skills');
  let skills: string[] = [];
  try {
    if (fs.existsSync(skillsDir)) skills = fs.readdirSync(skillsDir).filter((d) => fs.statSync(path.join(skillsDir, d)).isDirectory());
  } catch {
    /* ignore */
  }
  return {
    model: typeof settings.model === 'string' ? settings.model : modelAlias,
    skills: uniq(skills),
    mcps: uniq(Object.keys(mcpJson.mcpServers ?? {})),
  };
}

export function buildHarnessMap(repoRoot: string, stats: Stats, loops: number | null, log: (m: string) => void = () => {}) {
  const defs = readAgentDefs(repoRoot, log);
  const totalsFor = (agent: string) => {
    const rows = stats.by_agent.filter((r) => r.agent === agent);
    return {
      tokens: rows.reduce((s, r) => s + r.input_tokens + r.output_tokens + r.cache_read_tokens + r.cache_write_tokens, 0),
      elapsed_s: rows.reduce((s, r) => s + r.elapsed_s, 0),
    };
  };
  const coord = coordinatorDef(repoRoot, stats.model);
  return {
    harness_version: harnessVersion(repoRoot),
    coordinator: { ...coord, ...totalsFor('coordinator') },
    agents: defs.map((d) => ({
      name: d.name,
      model: d.model ?? stats.model,
      skills: d.skills,
      mcps: d.mcps,
      ...totalsFor(d.name),
    })),
    loops,
  };
}
