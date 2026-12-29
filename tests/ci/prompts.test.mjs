// What the prompts must not do. A sample hook quoted from one build came back almost word for word in the next (27 December 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const under = (dir, wanted) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && wanted(e.name)).map((e) => path.join(e.parentPath, e.name).replaceAll('\\', '/'));
const PROMPTS = [
  ...['.claude/agents', '.claude/commands', '.claude/skills'].flatMap((d) => under(d, (n) => n.endsWith('.md'))),
  ...under('tools/app', (n) => /\.(js|svelte|html|css|md)$/.test(n)),
  'harness/first-build.md', 'harness/kit.md',
].filter((f) => !/humanizer|\/references\//.test(f));

test('no prompt or starter quotes a benchmark subject', () => {
  const subject = /cowboy|\bwesterns\b|gold rings|marathon|keflezighi/i;
  assert.deepEqual(PROMPTS.filter((f) => subject.test(readFileSync(f, 'utf8'))), []);
});

test('the Critic is never told the target, and the prompts never say what a loop scored', () => {
  const scored = /\bfrom \d\d to \d\d\b|\bscored \d\d\b/;
  assert.deepEqual(PROMPTS.filter((f) => f.startsWith('.claude/') && scored.test(readFileSync(f, 'utf8'))), []);
});
