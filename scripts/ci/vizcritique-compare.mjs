#!/usr/bin/env node
// Byte-compare two directory trees (ours vs upstream checkout).
// Usage: node scripts/ci/vizcritique-compare.mjs <ours> <upstream>   (exit 1 if they differ)
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      if (name === '.git') continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split(sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

export function compareDirs(ours, upstream) {
  const a = new Set(listFiles(ours));
  const b = new Set(listFiles(upstream));
  const missing = [...b].filter((f) => !a.has(f)); // in upstream, not ours
  const extra = [...a].filter((f) => !b.has(f)); // in ours, not upstream
  const different = [...a].filter((f) => b.has(f) && !readFileSync(join(ours, f)).equals(readFileSync(join(upstream, f))));
  return { missing, extra, different, identical: !missing.length && !extra.length && !different.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [ours, upstream] = process.argv.slice(2);
  for (const d of [ours, upstream]) {
    if (!d || !existsSync(d)) { console.log(`::error::directory not found: ${d}`); process.exit(2); }
  }
  const r = compareDirs(ours, upstream);
  for (const f of r.missing) console.log(`::error::missing from our copy: ${f}`);
  for (const f of r.extra) console.log(`::error::not in upstream: ${f}`);
  for (const f of r.different) console.log(`::error::content differs from upstream: ${f}`);
  if (!r.identical) {
    console.log('\nOur VizCritique rubric copy is not byte-identical to upstream (PRD §9). Do not edit the rubric; changes go upstream as issues, and updates come through the vizcritique-sync workflow.');
    process.exit(1);
  }
  console.log('Rubric copy is byte-identical to upstream.');
}
