// Put the Facts an app shows into interactions.json, as one entry named "facts" that checks each is on screen.
//   npx tsx tools/truth-checks.ts --run <run-id> --facts F1,F3
// Contract: harness/contracts.md "facts.json".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import type { Check } from './lib/checks.ts';
import { readFacts } from './lib/facts.ts';
import { RUN_ID_RE } from './stats/save-stats.ts';

export function addTruthChecks(runDir: string, ids: string[]): string {
  const facts = readFacts(runDir);
  if (!facts) throw new Error('the run has no facts.json');
  const unknown = ids.filter((id) => !facts.some((f) => f.id === id));
  if (unknown.length || !ids.length) throw new Error(`${unknown.length ? `no Fact ${unknown.join(', ')}` : '--facts names none'}; facts.json has ${facts.map((f) => f.id).join(', ')}`);
  const expect = [...new Set(ids)].map((id): Check => {
    const { value, unit } = facts.find((f) => f.id === id)!;
    return typeof value === 'number' ? { number: value, ...(unit && { unit }) } : { text: value }; // a name, say
  });

  const file = path.join(runDir, 'interactions.json');
  const entries: unknown = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  if (!Array.isArray(entries)) throw new Error('interactions.json is not a list');
  const all = [...entries.filter((e) => e?.name !== 'facts'), { name: 'facts', expect }];
  fs.writeFileSync(file, `[\n  ${all.map((e) => JSON.stringify(e)).join(',\n  ')}\n]\n`);
  return `interactions.json checks ${expect.length} Fact(s)`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values: a } = parseArgs({ options: { run: { type: 'string' }, facts: { type: 'string' } } });
    if (!a.run || !RUN_ID_RE.test(a.run) || !a.facts) throw new Error('usage: truth-checks.ts --run <run-id> --facts F1,F3');
    console.log(addTruthChecks(path.join('runs', a.run), a.facts.split(',').map((s) => s.trim()).filter(Boolean)));
  } catch (err) {
    console.error(`[truth-checks] ${(err as Error).message}`);
    process.exitCode = 1;
  }
}
