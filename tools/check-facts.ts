// Work every Fact in facts.json out again from the run's extract, and with --story check the Story Detective's documents.
//   npx tsx tools/check-facts.ts --run <run-id> [--story]
// A Fact's "check" query runs in a local Hyper. A Fact with a "script" instead: the script is run, and the last line it prints
// must be a JSON object of Fact IDs and values, such as {"F7": 10}. Makes no Tableau query.
// Contract: harness/contracts.md "facts.json" and "story/".
// Exit codes: 0 all right; 1 error; 3 a Fact or document is wrong (one line each).
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgs } from 'node:util';
import { parse } from 'yaml';
import { cardIssues, readCard } from './lib/card.ts';
import { runMain } from './lib/cli.ts';
import { readFacts, runFactCheck, type Fact } from './lib/facts.ts';
import { readText } from './lib/files.ts';
import { CannotTranslate, findExtract, HyperEngine } from './lib/hyper-query.ts';
import { around, unknownNumbers } from './lib/known-numbers.ts';
import { matchesValue, numbersIn } from './lib/numbers.ts';
import { quoteProblems, readQuotes, type Quote } from './lib/quotes.ts';
import { runFolder } from './lib/run-folder.ts';

const SCRIPT_TIMEOUT_MS = 120_000;
export const DOCUMENTS = ['01_domain_brief.md', '02_audience_profile.md', '03_question_map.md', '04_sceptic_report.md', '06_story_brief.md'];
const HEADINGS = ['Summary', 'Assumptions', 'Candidate stories', "Questions the data can't answer", 'Data health', 'Open questions for Will'];
export const SUMMARY = /^\*\*Audience summary:\*\* \S.*$/;

const places = (n: number) => /e-(\d+)$/.exec(`${n}`) ? 20 : (`${n}`.split('.')[1] ?? '').length;
/** Equal at the places the Fact gives: 23.4 for 23.42. A whole number must be exact unless the answer rounds to it. */
const same = (said: number | string, got: unknown) => (typeof said === 'number'
  ? got !== null && got !== '' && Math.abs(Number(got) - said) <= 0.5 * 10 ** -places(said) + 1e-9 * Math.abs(said)
  : `${got}` === said);

const states = (text: string, { value, unit }: Fact) => (typeof value === 'number' ? numbersIn(text).some((n) => matchesValue(n, value, unit)) : text.includes(value));

/** Run a script once and read the values it prints. */
function runScript(runDir: string, script: string): Record<string, unknown> | string {
  const file = path.resolve(runDir, script);
  if (!file.startsWith(path.resolve(runDir) + path.sep) || !file.endsWith('.py') || !fs.existsSync(file)) return `there is no script ${script} in the run folder`;
  const { status, stdout, stderr, error } = spawnSync('python3', ['-B', '-X', 'utf8', file], { cwd: runDir, encoding: 'utf8', timeout: SCRIPT_TIMEOUT_MS });
  if (error || status !== 0) return `${script} failed: ${error?.message ?? stderr.trim().split('\n').at(-1)}`;
  try {
    const values = JSON.parse(stdout.trim().split('\n').at(-1)!);
    if (values && typeof values === 'object' && !Array.isArray(values)) return values;
  } catch { /* said below */ }
  return `the last line ${script} prints is not a JSON object of Fact IDs and values`;
}

/** One line per Fact that is wrong, and how many couldn't be worked out again here. */
export async function checkFacts(runDir: string, facts: Fact[], engine: HyperEngine): Promise<{ issues: string[]; unchecked: string[] }> {
  const issues: string[] = [];
  const unchecked: string[] = [];
  const scripts = new Map<string, ReturnType<typeof runScript>>();
  const seen = new Set<string>();
  for (const f of facts) {
    const add = (problem: string) => issues.push(`- ${f.id}: ${problem}`);
    if (seen.has(f.id)) add('another Fact has this ID');
    seen.add(f.id);
    if (f.kind !== 'quality' && f.kind !== 'insight') add(`its kind is "${f.kind}", not insight or quality`);
    if (!states(f.claim ?? '', f)) add(`its claim doesn't state its value, ${f.value}${f.unit ? ` ${f.unit}` : ''}: "${f.claim}"`);

    let got: unknown;
    if (f.check) {
      try {
        got = await runFactCheck((query, options) => engine.query(query, options), f.check);
      } catch (err) {
        add(err instanceof CannotTranslate ? `its check can't run on this computer (${err.message}). Use a script instead` : `its check failed: ${(err as Error).message}`);
        continue;
      }
    } else if (f.script?.startsWith('tools/')) {
      unchecked.push(f.id); // a quality Fact no query can express
      continue;
    } else if (f.script) {
      if (!scripts.has(f.script)) scripts.set(f.script, runScript(runDir, f.script));
      const values = scripts.get(f.script)!;
      if (typeof values === 'string') { add(values); continue; }
      if (!(f.id in values)) { add(`${f.script} prints no value for it`); continue; }
      got = values[f.id];
    } else {
      add('it has neither a check nor a script');
      continue;
    }
    if (!same(f.value, got)) add(`it says ${f.value}, but the data gives ${got}`);
  }
  return { issues, unchecked };
}

/** Are the documents all there, and is every number in the story brief a Fact? Lines with a [web: ...] source are left to the reader. */
export function checkStory(runDir: string, facts: Fact[]): string[] {
  const read = (file: string) => (readText(path.join(runDir, file)) ?? '').replaceAll('\r\n', '\n');
  const issues = DOCUMENTS.filter((d) => !read(`story/${d}`).trim()).map((d) => `- story/${d}: it is missing or empty`);
  const profile = read('story/02_audience_profile.md');
  if (profile.trim() && !SUMMARY.test(profile.split('\n')[0])) issues.push('- story/02_audience_profile.md: its first line is not "**Audience summary:** <one line>"');
  if (/\bF\d+\b/.test(profile)) issues.push('- story/02_audience_profile.md: it cites Facts, but what people want to know is decided before any results');

  let quotes: Quote[] = [];
  try {
    ({ quotes } = readQuotes(runDir));
  } catch (err) {
    issues.push(`- ${(err as Error).message}`);
  }
  issues.push(...quoteProblems(quotes, parse(fs.readFileSync(new URL('../harness/style-rules.yaml', import.meta.url), 'utf8')).quote.words).map((p) => `- quotes.json: ${p}`));

  const brief = read('story/06_story_brief.md');
  const headings = brief.split('\n').filter((line) => line.startsWith('#')).join('\n').replaceAll('’', "'").toLowerCase();
  const wanted = fs.existsSync(path.join(runDir, 'data/source/unpacked')) ? [...HEADINGS, 'What the original answers'] : HEADINGS;
  if (brief.trim()) issues.push(...wanted.filter((h) => !headings.includes(h.toLowerCase())).map((h) => `- story/06_story_brief.md: it has no "${h}" heading`));
  // The detective has no web access, so each page it cites has to be in the researcher's notes, and as the same kind of source.
  const sources = (text: string) => new Set([...text.matchAll(/\[(web(?: search)?): *(https?:\/\/[^\s,\]]+)/g)].map((m) => `${m[1]}: ${m[2]}`));
  const research = sources(read('story/00_research.md'));
  for (const d of DOCUMENTS) for (const s of sources(read(`story/${d}`))) if (!research.has(s)) issues.push(`- story/${d}: story/00_research.md has no [${s}]`);
  const own = brief.split('\n').filter((line) => !/\[web\b/.test(line)).join('\n').replace(/^\s*(?:#+ *)?(?:Story )?\d{1,2}[.):]\s/gim, '');
  issues.push(...unknownNumbers(own, facts, read('data-profile.md')).unknown.map((n) => `- story/06_story_brief.md: no Fact says ${around(own, n)}`));
  const cited = new Set([...brief.matchAll(/\b[FQ]\d+\b/g)].map((m) => m[0]));
  if (brief.trim() && ![...cited].some((id) => id.startsWith('F'))) issues.push('- story/06_story_brief.md: it cites no insight Facts, such as [F3]');
  for (const id of cited) {
    const fact = facts.find((f) => f.id === id);
    if (!fact) issues.push(`- story/06_story_brief.md: it cites ${id}, which facts.json doesn't have`);
    // "A peak of [F3] people" tells a reader nothing. Once is enough: a later mention may be the ID alone.
    else if (id.startsWith('F') && !brief.split('\n').some((line) => new RegExp(`\\b${id}\\b`).test(line) && states(line, fact))) {
      issues.push(`- story/06_story_brief.md: it cites ${id} but never says its value, ${fact.value}${fact.unit ? ` ${fact.unit}` : ''}, on the same line`);
    }
  }
  return issues;
}

export async function main(argv = process.argv.slice(2), { root = process.cwd(), say = console.log as (m: string) => void } = {}): Promise<number> {
  const { values: a } = parseArgs({ args: argv, options: { run: { type: 'string' }, story: { type: 'boolean', default: false } } });
  const runDir = runFolder(a.run, root);
  const facts = readFacts(runDir);
  if (!facts) throw new Error('the run has no facts.json');
  const engine = await HyperEngine.open(findExtract(runDir));
  try {
    const { issues, unchecked } = await checkFacts(runDir, facts, engine);
    if (a.story) {
      issues.push(...checkStory(runDir, facts));
      const card = readCard(runDir);
      if (card) issues.push(...cardIssues(card, engine.table.columns));
    }
    const left = unchecked.length ? `; not worked out again: ${unchecked.join(', ')}` : '';
    if (!issues.length) {
      say(`OK: ${facts.length - unchecked.length} Facts match the data${a.story ? ', and the story documents are complete' : ''}${left}`);
      return 0;
    }
    say(`FAIL: ${issues.length} issue${issues.length === 1 ? '' : 's'}${left}\n${issues.join('\n')}`);
    return 3;
  } finally {
    await engine.close();
  }
}

runMain(import.meta.url, main);
