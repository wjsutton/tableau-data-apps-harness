import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main } from '../tools/check-facts.ts';
import { writeFacts, type Fact } from '../tools/lib/facts.ts';
import { HyperEngine } from '../tools/lib/hyper-query.ts';
import { qualityFacts } from '../tools/quality-facts.ts';
import { svgToPng } from '../tools/svg-png.ts';
import { tmpDir } from './helpers.ts';

const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;
let tdsx: string | undefined;

function run(files: Record<string, string> = {}) {
  if (!tdsx) {
    tdsx = path.join(tmpDir(), 'splits.tdsx');
    const made = spawnSync('python3', ['-B', 'tools/make_tdsx.py', 'tests/fixtures/hyper-parity/splits.csv', tdsx], { encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);
  }
  const root = tmpDir('check facts-');
  const runDir = path.join(root, 'runs', 'r1');
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(runDir, file)), { recursive: true });
    fs.writeFileSync(path.join(runDir, file), text);
  };
  write('data-profile.md', 'The race is 26.2 miles.');
  for (const [file, text] of Object.entries(files)) write(file, text);
  fs.mkdirSync(path.join(runDir, 'data'), { recursive: true });
  fs.copyFileSync(tdsx, path.join(runDir, 'data', 'splits.tdsx'));
  const go = async (facts: Fact[], ...args: string[]) => {
    writeFacts(runDir, facts);
    const said: string[] = [];
    const code = await main(['--run', 'r1', ...args], { root, say: (m) => said.push(m) });
    return [code, said.join('\n')] as const;
  };
  return { runDir, write, go };
}

const RUNNERS: Fact = { id: 'F1', kind: 'insight', claim: '6 runners started', value: 6, unit: 'runners', check: { fields: [{ fieldCaption: 'name', function: 'COUNTD' }] }, caveat: null };
const scripted = (more: Partial<Fact>): Fact => ({ ...RUNNERS, id: 'F2', check: null, script: 'story/analysis/a.py', claim: '23.4% stopped', value: 23.4, unit: '%', ...more });

test('a Fact is worked out again by its query or its script', { skip: noHyper }, async () => {
  const r = run({ 'story/analysis/a.py': 'import json, os\nassert os.path.exists("data/splits.tdsx")\nprint("working")\nprint(json.dumps({"F2": 23.42, "F3": "Meb é"}))' });
  const engine = await HyperEngine.open(path.join(r.runDir, 'data', 'splits.tdsx'));
  const quality = (await qualityFacts(engine, ['name', 'mile_number'])).facts;
  await engine.close();
  const facts = [...quality, RUNNERS, scripted({}), scripted({ id: 'F3', claim: 'Meb é won', value: 'Meb é', unit: null })];
  assert.deepEqual(await r.go(facts), [0, `OK: ${facts.length} Facts match the data`]);
  const byTool = scripted({ id: 'Q9', kind: 'quality', script: 'tools/quality-facts.ts: counted' });
  assert.deepEqual(await r.go([RUNNERS, byTool]), [0, 'OK: 1 Facts match the data; not worked out again: Q9']);
});

test('each way a Fact can be wrong has its own line', { skip: noHyper }, async () => {
  const r = run({ 'story/analysis/a.py': 'print(\'{"F2": 23.46}\')', 'story/analysis/bad.py': 'raise ValueError("no column")', 'story/analysis/text.py': 'print("done")' });
  const wrong = async (pattern: RegExp, ...facts: Fact[]) => {
    const [code, said] = await r.go(facts);
    assert.equal(code, 3, said);
    assert.match(said, /^FAIL: 1 issue\n/);
    assert.match(said, pattern);
  };
  await wrong(/- F1: it says 7, but the data gives 6$/, { ...RUNNERS, claim: '7 runners started', value: 7 });
  await wrong(/- F1: its claim doesn't state its value, 6 runners: "Few started"/, { ...RUNNERS, claim: 'Few started' });
  await wrong(/- F1: its check can't run on this computer/, { ...RUNNERS, check: { fields: [{ fieldCaption: 'x', calculation: 'SUM([place])' }] } });
  await wrong(/- F1: its check failed: .*nmae/, { ...RUNNERS, check: { fields: [{ fieldCaption: 'nmae', function: 'COUNTD' }] } });
  await wrong(/- F1: it has neither a check nor a script/, { ...RUNNERS, check: null });
  await wrong(/- F1: another Fact has this ID/, RUNNERS, RUNNERS);
  await wrong(/- F2: it says 23\.4, but the data gives 23\.46/, scripted({}));
  await wrong(/- F4: story\/analysis\/a\.py prints no value for it/, scripted({ id: 'F4' }));
  await wrong(/- F2: story\/analysis\/bad\.py failed: ValueError: no column/, scripted({ script: 'story/analysis/bad.py' }));
  await wrong(/- F2: the last line story\/analysis\/text\.py prints is not a JSON object/, scripted({ script: 'story/analysis/text.py' }));
  for (const script of ['story/analysis/none.py', '../../evil.py', 'data/splits.tdsx']) await wrong(/- F2: there is no script/, scripted({ script }));
});

const HEADINGS = ['Summary', 'Assumptions', 'Candidate stories', 'Questions the data can’t answer', '5. Data health', 'Open questions for Will'].map((h) => `## ${h}`).join('\n');
const STORY = {
  'story/00_research.md': '- A record [web: https://example.org, 2026-12-19]\n- Hot [web search: https://example.org/b, 2026-12-19]\n',
  'story/01_domain_brief.md': 'x', 'story/03_question_map.md': 'x', 'story/04_sceptic_report.md': 'x',
  'story/02_audience_profile.md': '**Audience summary:** Casual runners who want to know how hard a marathon is.\n\nMore.',
  'story/06_story_brief.md': `${HEADINGS}\n## Story 2: pace\n1. Only 6 runners started the 26.2 miles [F1].\n- A world record is 2:00:35 [web: https://example.org, 2026-12-19]\n`,
};

test('the story documents: all there, with an Audience summary, and every number a Fact', { skip: noHyper }, async () => {
  const good = run(STORY);
  assert.deepEqual(await good.go([RUNNERS], '--story'), [0, 'OK: 1 Facts match the data, and the story documents are complete']);
  const bad = run({ ...STORY, 'story/02_audience_profile.md': '# Audience\n\nThey think few finish (F1).', 'story/04_sceptic_report.md': ' ', 'story/06_story_brief.md': `${HEADINGS.replace('## 5. Data health\n', '')}\nOf 7 runners, 6 finished [F1, F9].`, 'data/source/unpacked/a.twb': 'x' });
  const [code, said] = await bad.go([RUNNERS], '--story');
  assert.equal(code, 3);
  assert.deepEqual(said.split('\n').slice(1), [
    '- story/04_sceptic_report.md: it is missing or empty',
    '- story/02_audience_profile.md: its first line is not "**Audience summary:** <one line>"',
    '- story/02_audience_profile.md: it cites Facts, but what people want to know is decided before any results',
    '- story/06_story_brief.md: it has no "Data health" heading',
    '- story/06_story_brief.md: it has no "What the original answers" heading',
    '- story/06_story_brief.md: no Fact says 7 in "questions for Will Of 7 runners, 6 finished"',
    "- story/06_story_brief.md: it cites F9, which facts.json doesn't have",
  ]);
  const none = run({ ...STORY, 'story/06_story_brief.md': `${HEADINGS}\nAll well. [web: https://example.org/b, 2026-12-19]` });
  const said2 = (await none.go([RUNNERS], '--story'))[1];
  assert.match(said2, /it cites no insight Facts/);
  assert.match(said2, /06_story_brief\.md: story\/00_research\.md has no \[web: https:\/\/example\.org\/b\]/);
  await assert.rejects(main(['--run', 'nope'], { root: tmpDir() }), /no facts\.json/);
});

test('a Fact is written with its value, not its ID alone, at least once', { skip: noHyper }, async () => {
  const brief = (text: string) => ({ ...STORY, 'story/06_story_brief.md': `${HEADINGS}\n${text}` });
  const only = async (text: string) => (await run(brief(text)).go([RUNNERS], '--story'))[1].split('\n').slice(1);
  assert.deepEqual(await only('A field of [F1] runners.'), ['- story/06_story_brief.md: it cites F1 but never says its value, 6 runners, on the same line']);
  assert.deepEqual(await only('A field of 6 runners [F1].\n- Show F1.'), []);
});

test('--story checks that the Data card is complete', { skip: noHyper }, async () => {
  const card = { source: { status: 'identified', credit: 'USATF' }, changes: [], grain: ['name', 'mile_number'], measures: { split_time_seconds: { kind: 'flow', unit: 'seconds' } } };
  const go = (c: object) => run({ ...STORY, 'data/card.json': JSON.stringify(c) }).go([RUNNERS], '--story');
  assert.equal((await go(card))[0], 0);
  const [code, said] = await go({
    ...card, source: { status: 'supplied', url: 'https://example.org' }, grain: [], levels: { field: 'kind', total: '', adds_up: 'some' },
    measures: { split_time_seconds: { kind: null, unit: null } }, avoid: ['workers'],
  });
  assert.equal(code, 3);
  assert.deepEqual(said.split('\n').slice(1), [
    'the data has no column "kind"', 'source.status is "supplied", so it needs a "credit" line for the app', '"grain" is empty: name the fields that name one row',
    '"split_time_seconds" has no kind: stock, flow or rate', '"split_time_seconds" has no unit', 'levels has no "total"', 'levels.adds_up is not a list of values, or "rest"',
    '"avoid" is not an object of words, each with what to say instead',
  ].map((i) => `- data/card.json: ${i}`));
  await assert.rejects(run({ ...STORY, 'data/card.json': '{' }).go([RUNNERS], '--story'), /data\/card\.json is not valid JSON/);
});

test('svg-png draws each chart, and names one that has no size', async () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'a.svg'), '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="50" height="50"/></svg>');
  assert.deepEqual(await svgToPng(dir), ['a.png']);
  assert.equal(fs.readFileSync(path.join(dir, 'a.png')).readUInt32BE(16), 300);
  fs.writeFileSync(path.join(dir, 'b.svg'), 'nothing');
  await assert.rejects(svgToPng(dir), /b\.svg has no <svg>/);
});
