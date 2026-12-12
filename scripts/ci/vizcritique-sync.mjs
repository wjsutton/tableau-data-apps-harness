#!/usr/bin/env node
// Weekly VizCritique sync (PRD §9). Compares a fresh upstream checkout with our copy; when the
// content differs, replaces our copy, updates UPSTREAM.json, bumps VERSION (minor) and writes a
// PR body listing every historical run that needs rescoring.
// Usage: node scripts/ci/vizcritique-sync.mjs --upstream-dir <dir> --sha <commit> [--tree-sha <tree>]
//        [--root .] [--body-file pr-body.md]
import { readFileSync, writeFileSync, rmSync, cpSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compareDirs } from './vizcritique-compare.mjs';
import { bumpMinor } from './lib/release.mjs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const root = resolve(opt('--root') ?? '.');
const upstreamDir = opt('--upstream-dir');
const sha = opt('--sha');
const treeSha = opt('--tree-sha');
const bodyFile = opt('--body-file') ?? 'vizcritique-pr-body.md';
if (!upstreamDir || !sha) { console.error('need --upstream-dir and --sha'); process.exit(2); }

const pkg = join(root, 'vendor/vizcritique-pro');
const ours = join(pkg, 'upstream');
const metaPath = join(pkg, 'UPSTREAM.json');
const versionPath = join(pkg, 'VERSION');
const meta = JSON.parse(readFileSync(metaPath, 'utf8'));

const out = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

const diff = compareDirs(ours, upstreamDir);
if (diff.identical) {
  console.log(`No rubric changes upstream (ours pinned at ${meta.sha.slice(0, 7)}, upstream ${meta.ref} at ${sha.slice(0, 7)}).`);
  out('changed', 'false');
  process.exit(0);
}

rmSync(ours, { recursive: true, force: true });
cpSync(upstreamDir, ours, { recursive: true, filter: (src) => !src.split(/[\\/]/).includes('.git') });

const oldSha = meta.sha;
meta.sha = sha;
if (treeSha) meta.tree_sha = treeSha;
meta.fetched_at = new Date().toISOString().slice(0, 10);
writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n');

const oldVersion = readFileSync(versionPath, 'utf8').trim();
const newVersion = bumpMinor(oldVersion);
writeFileSync(versionPath, newVersion + '\n');

// Historical runs to rescore: every runs/*/run.json.
const runsDir = join(root, 'runs');
const runs = [];
if (existsSync(runsDir)) {
  for (const d of readdirSync(runsDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const p = join(runsDir, d.name, 'run.json');
    if (!existsSync(p)) continue;
    try {
      const j = JSON.parse(readFileSync(p, 'utf8'));
      runs.push({ id: j.run_id ?? d.name, url: j.published_url ?? '', v: j.vizcritique_version ?? '?' });
    } catch { runs.push({ id: d.name, url: '', v: '? (run.json unreadable)' }); }
  }
}
runs.sort((a, b) => a.id.localeCompare(b.id));

const list = (xs) => (xs.length ? xs.map((f) => `- \`${f}\``).join('\n') : '- none');
const body = `Upstream \`${meta.repo}\` (\`${meta.path}\`) changed since our pinned copy.

- Upstream: ${oldSha.slice(0, 7)} → ${sha.slice(0, 7)} (https://github.com/${meta.repo}/compare/${oldSha}...${sha})
- VizCritique package version: ${oldVersion} → **${newVersion}**

### Files
Changed:
${list(diff.different)}

Added upstream:
${list(diff.missing)}

Removed upstream:
${list(diff.extra)}

### Historical apps need rescoring
Scores are tied to the VizCritique version that produced them (PRD §9), so every historical app must be rescored on ${newVersion} after this merges. Rescoring runs in a Claude session after merge (Tableau Public MCP, with saved screenshots as backup); this PR only lists the runs.

${runs.length ? runs.map((r) => `- [ ] \`${r.id}\` (scored on ${r.v})${r.url ? ` — ${r.url}` : ''}`).join('\n') : '_No runs yet._'}

### Review
- The rubric copy must stay byte-identical to upstream: do not edit these files by hand.
- Check whether the wrapper (\`.claude/skills/vizcritique-pro/\`) needs updating for any changed fields.
- Watch the merge freeze: this is a harness change, so merge Fri–Mon.
`;
writeFileSync(bodyFile, body);
console.log(`Rubric changed: ${diff.different.length} changed, ${diff.missing.length} added, ${diff.extra.length} removed. Version ${oldVersion} -> ${newVersion}. ${runs.length} run(s) to rescore.`);
out('changed', 'true');
out('version', newVersion);
out('short_sha', sha.slice(0, 7));
