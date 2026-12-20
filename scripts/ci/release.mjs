#!/usr/bin/env node
// tag-on-merge helper.
//   node scripts/ci/release.mjs next-tag [--level minor|patch]   (reads tags, one per line, on stdin)
//   node scripts/ci/release.mjs changelog <file> --tag v1.1.0 --title "..." --number 12 --merged 2026-12-14 [--body-file pr-body.md]
//   node scripts/ci/release.mjs notes <file> --tag v1.1.0   (prints that version's section)
import { readFileSync, writeFileSync } from 'node:fs';
import { nextVersionTag, addChangelogEntry, versionNotes } from './lib/release.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };

if (cmd === 'next-tag') {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  const tags = Buffer.concat(chunks).toString('utf8').split(/\r?\n/).filter(Boolean);
  console.log(nextVersionTag(tags, opt('--level') === 'patch' ? 'patch' : 'minor'));
} else if (cmd === 'changelog') {
  const file = rest[0];
  const args = { tag: opt('--tag'), title: opt('--title') ?? process.env.PR_TITLE, number: opt('--number'), mergedDate: opt('--merged') };
  for (const [k, v] of Object.entries(args)) if (!v) { console.error(`missing ${k}`); process.exit(2); }
  const bodyFile = opt('--body-file');
  const body = bodyFile ? readFileSync(bodyFile, 'utf8') : '';
  writeFileSync(file, addChangelogEntry(readFileSync(file, 'utf8'), { ...args, body }));
} else if (cmd === 'notes') {
  const notes = versionNotes(readFileSync(rest[0], 'utf8'), opt('--tag'));
  if (!notes) { console.error(`no notes for ${opt('--tag')} in ${rest[0]}`); process.exit(1); }
  console.log(notes);
} else {
  console.error('usage: release.mjs next-tag [--level patch] | changelog <file> --tag --title --number --merged [--body-file] | notes <file> --tag');
  process.exit(2);
}
