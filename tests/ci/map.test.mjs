// The lists people read to find their way: harness/components.md, the guides, and the config keys. Each must name what is really there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { parse } from 'yaml';
import { CONFIG_RULES } from '../../scripts/ci/lib/frontmatter.mjs';

const read = (f) => readFileSync(f, 'utf8');
const files = (d) => readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.endsWith('.d.mts')).map((e) => e.name);

test('components.md has every tool, hook, CI script and agent, and the selector every viz skill', () => {
  const map = read('harness/components.md');
  const code = ['tools', 'tools/lib', 'tools/lib/gate', 'tools/stats', '.claude/hooks', 'scripts/ci', 'scripts/ci/lib'].flatMap(files);
  const agents = files('.claude/agents').map((f) => `\`${basename(f, '.md')}\``);
  assert.deepEqual([...code, ...agents].filter((n) => !map.includes(n)), []);
  const selector = read('.claude/skills/component-selector/SKILL.md');
  assert.deepEqual(readdirSync('.claude/skills').filter((d) => d.startsWith('viz-') && !selector.includes(d)), []);
});

test('every config key is validated', () => {
  assert.deepEqual(Object.keys(parse(read('harness/config.yaml'))).filter((k) => k !== 'model' && !(k in CONFIG_RULES)), []);
});

test('the guides name only files that exist', () => {
  const gone = ['CLAUDE.md', 'README.md', 'harness/components.md', 'harness/contracts.md', 'harness/kit.md']
    .flatMap((f) => [...read(f).matchAll(/(?<![\w/.-])(?:tools|harness|scripts|docs)\/[\w./-]+\.(?:ts|mjs|cjs|py|md|js|css|html|yaml)\b/g)].filter(([p]) => !existsSync(p)).map(([p]) => `${f} names ${p}`));
  assert.deepEqual(gone, []);
});
