#!/usr/bin/env node
// Usage: node scripts/ci/merge-freeze.mjs [--labels '["a","b"]'] [--now ISO]
// Labels also read from env PR_LABELS (JSON array or comma list). Exit 1 when blocked.
import { checkFreeze } from './lib/merge-freeze.mjs';

function parseLabels(raw) {
  if (!raw) return [];
  const t = raw.trim();
  if (t.startsWith('[')) return JSON.parse(t).map((l) => (typeof l === 'string' ? l : l.name));
  return t.split(',').map((s) => s.trim()).filter(Boolean);
}

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const labels = parseLabels(opt('--labels') ?? process.env.PR_LABELS);
const now = new Date(opt('--now') ?? process.env.FREEZE_NOW ?? Date.now());

const r = checkFreeze(now, labels);
console.log(r.reason);
if (process.env.GITHUB_OUTPUT) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(process.env.GITHUB_OUTPUT, `blocked=${r.blocked}\nreason=${r.reason}\n`);
}
process.exit(r.blocked ? 1 : 0);
