#!/usr/bin/env node
// tag-on-merge helper.
//   node scripts/ci/release.mjs next-tag [--level minor|patch]   (reads tags, one per line, on stdin)
//   node scripts/ci/release.mjs changelog <file> --tag v1.1.0 --title "..." --number 12 --merged 2026-12-14 [--body-file pr-body.md]
//   node scripts/ci/release.mjs notes <file> --tag v1.1.0   (prints that version's section)
import { readFileSync, writeFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';
import { parseArgs } from 'node:util';
import { nextVersionTag, addChangelogEntry, versionNotes } from './lib/release.mjs';

const string = { type: 'string' };
const { positionals: [cmd, file], values: opt } = parseArgs({ allowPositionals: true, options: { level: string, tag: string, title: string, number: string, merged: string, 'body-file': string } });

if (cmd === 'next-tag') {
  const tags = (await text(process.stdin)).split(/\r?\n/);
  console.log(nextVersionTag(tags, opt.level));
} else if (cmd === 'changelog') {
  const args = { tag: opt.tag, title: opt.title ?? process.env.PR_TITLE, number: opt.number, mergedDate: opt.merged };
  for (const [k, v] of Object.entries(args)) if (!v) { console.error(`missing ${k}`); process.exit(2); }
  const body = opt['body-file'] ? readFileSync(opt['body-file'], 'utf8') : '';
  writeFileSync(file, addChangelogEntry(readFileSync(file, 'utf8'), { ...args, body }));
} else if (cmd === 'notes') {
  const notes = versionNotes(readFileSync(file, 'utf8'), opt.tag);
  if (!notes) { console.error(`no notes for ${opt.tag} in ${file}`); process.exit(1); }
  console.log(notes);
} else {
  console.error('usage: release.mjs next-tag [--level patch] | changelog <file> --tag --title --number --merged [--body-file] | notes <file> --tag');
  process.exit(2);
}
