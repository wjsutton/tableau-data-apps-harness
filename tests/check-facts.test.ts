import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { main } from '../tools/check-facts.ts';
import { readFacts, writeFacts, type Fact } from '../tools/lib/facts.ts';
import { svgToPng } from '../tools/svg-png.ts';
import { makeTdsx, noHyper, runTool, tmpDir } from './helpers.ts';

const skip = noHyper();

/** A run on the marathon's extract. `go` checks these Facts, and gives the exit code and the lines it said. */
function run(files: Record<string, string> = {}) {
  const root = tmpDir('check facts-');
  const runDir = path.join(root, 'runs', 'r1');
  makeTdsx(path.join(runDir, 'data', 'splits.tdsx'));
  for (const [file, text] of Object.entries({ 'data-profile.md': 'The race is 26.2 miles.', ...files })) {
    fs.mkdirSync(path.dirname(path.join(runDir, file)), { recursive: true });
    fs.writeFileSync(path.join(runDir, file), text);
  }
  const go = async (facts: Fact[], ...args: string[]) => {
    writeFacts(runDir, facts);
    const said: string[] = [];
    const code = await main(['--run', 'r1', ...args], { root, say: (m) => said.push(m) });
    return [code, ...said.join('\n').split('\n')] as const;
  };
  return { root, runDir, go };
}

const RUNNERS: Fact = { id: 'F1', kind: 'insight', claim: '6 runners started', value: 6, unit: 'runners', check: { fields: [{ fieldCaption: 'name', function: 'COUNTD' }] }, caveat: null };
const scripted = (id: string, more: Partial<Fact> = {}): Fact => ({ ...RUNNERS, id, check: null, script: 'story/analysis/a.py', claim: '23.4% stopped', value: 23.4, unit: '%', ...more });

test('quality-facts.ts replaces the quality Facts and keeps the insight ones; check-facts.ts works each out again by its query or script', { skip }, async () => {
  const r = run({ 'story/analysis/a.py': 'import json, os\nassert os.path.exists("data/splits.tdsx")\nprint("working")\nprint(json.dumps({"F2": 23.42, "F3": "Meb é"}))' });
  const insights = [RUNNERS, scripted('F2'), scripted('F3', { claim: 'Meb é won', value: 'Meb é', unit: null })];
  writeFacts(r.runDir, [{ ...RUNNERS, id: 'Q99', kind: 'quality' }, ...insights]);
  const made = runTool('quality-facts.ts', ['--run', 'r1', '--grain', 'name,mile_number'], { cwd: r.root });
  assert.deepEqual([made.status, made.stdout], [0, 'wrote 26 quality Facts to facts.json and kept 3 insight Facts\n'], made.stderr); // 1 + 2 + 1 + 10 + 4 * 3
  const facts = readFacts(r.runDir)!;
  const quality = facts.slice(0, 26);
  assert.ok(quality.every((f) => f.kind === 'quality' && f.check && f.id !== 'Q99'));
  assert.deepEqual(facts.slice(26), insights);
  assert.deepEqual([facts[0].value, facts[0].unit], [130, 'rows']);
  for (const [claim, value] of [[/^name has/, 6], [/on more than one row/, 0], [/^elapsed_time_seconds is at least/, 291]] as const)
    assert.equal(quality.find((f) => claim.test(f.claim))?.value, value, String(claim));

  assert.deepEqual(await r.go(facts), [0, 'OK: 29 Facts match the data']);
  const byTool = scripted('Q9', { kind: 'quality', script: 'tools/quality-facts.ts: counted' });
  assert.deepEqual(await r.go([RUNNERS, byTool]), [0, 'OK: 1 Facts match the data; not worked out again: Q9']);
});

test('each way a Fact can be wrong has its own line', { skip }, async () => {
  const a = 'story/analysis';
  const wrong: [Fact, RegExp][] = [
    [{ ...RUNNERS, id: 'F2', claim: '7 runners started', value: 7 }, /^- F2: it says 7, but the data gives 6$/],
    [{ ...RUNNERS, id: 'F3', claim: 'Few started' }, /^- F3: its claim doesn't state its value, 6 runners: "Few started"/],
    [{ ...RUNNERS, id: 'F4', check: { fields: [{ fieldCaption: 'x', calculation: 'SUM([place])' }] } }, /^- F4: its check can't run on this computer/],
    [{ ...RUNNERS, id: 'F5', check: { fields: [{ fieldCaption: 'nmae', function: 'COUNTD' }] } }, /^- F5: its check failed: .*nmae/],
    [{ ...RUNNERS, id: 'F6', check: null }, /^- F6: it has neither a check nor a script/],
    [{ ...RUNNERS, id: 'F1' }, /^- F1: another Fact has this ID/],
    [scripted('F7'), /^- F7: it says 23\.4, but the data gives 23\.46/],
    [scripted('F8'), /^- F8: story\/analysis\/a\.py prints no value for it/],
    [scripted('F9', { script: `${a}/bad.py` }), /^- F9: story\/analysis\/bad\.py failed: ValueError: no column/],
    [scripted('F10', { script: `${a}/text.py` }), /^- F10: the last line story\/analysis\/text\.py prints is not a JSON object/],
    [scripted('F11', { script: `${a}/none.py` }), /^- F11: there is no script/],
    [scripted('F12', { script: '../../evil.py' }), /^- F12: there is no script/],
    [scripted('F13', { script: 'data/splits.tdsx' }), /^- F13: there is no script/],
  ];
  const r = run({ [`${a}/a.py`]: 'print(\'{"F7": 23.46}\')', [`${a}/bad.py`]: 'raise ValueError("no column")', [`${a}/text.py`]: 'print("done")' });
  fs.writeFileSync(path.join(r.root, 'evil.py'), 'print(\'{"F12": 23.4}\')');
  const [code, head, ...issues] = await r.go([RUNNERS, ...wrong.map(([fact]) => fact)]);
  assert.deepEqual([code, head, issues.length], [3, 'FAIL: 13 issues', 13], issues.join('\n'));
  wrong.forEach(([, issue], i) => assert.match(issues[i], issue));
});

const HEADINGS = ['Summary', 'Assumptions', 'Candidate stories', 'Questions the data can’t answer', '5. Data health', 'Open questions for Will'].map((h) => `## ${h}`).join('\n');
const STORY = {
  'story/00_research.md': '- A record [web: https://example.org, 2026-12-19]\n- Hot [web search: https://example.org/b, 2026-12-19]\n',
  'story/01_domain_brief.md': 'x', 'story/03_question_map.md': 'x', 'story/04_sceptic_report.md': 'x',
  'story/02_audience_profile.md': '**Audience summary:** Casual runners who want to know how hard a marathon is.\n\nMore.',
  'story/06_story_brief.md': `${HEADINGS}\n## Story 2: pace\n1. Only 6 runners started the 26.2 miles [F1].\n- A world record is 2:00:35 [web: https://example.org, 2026-12-19]\n`,
};

const brief = (text: string) => ({ 'story/06_story_brief.md': `${HEADINGS}\n${text}` });
const CARD = { source: { status: 'identified', credit: 'USATF' }, changes: [], grain: ['name', 'mile_number'], measures: { split_time_seconds: { kind: 'flow', unit: 'seconds' } } };
const BAD_CARD = {
  ...CARD, source: { status: 'supplied', url: 'https://example.org' }, grain: [], levels: { field: 'kind', total: '', adds_up: 'some' },
  measures: { split_time_seconds: { kind: null, unit: null } }, avoid: ['workers'],
};

describe('--story', { skip, concurrency: true }, () => {
  for (const [what, change, issues] of [
    ['all there, with an Audience summary, every number a Fact, and a complete Data card', { 'data/card.json': JSON.stringify(CARD) }, []],
    ['documents missing, unlabelled, and with a number that is no Fact', {
      'story/02_audience_profile.md': '# Audience\n\nThey think few finish (F1).', 'story/04_sceptic_report.md': ' ', 'data/source/unpacked/a.twb': 'x',
      'story/06_story_brief.md': `${HEADINGS.replace('## 5. Data health\n', '')}\nOf 7 runners, 6 finished [F1, F9].`,
    }, [
      'story/04_sceptic_report.md: it is missing or empty',
      'story/02_audience_profile.md: its first line is not "**Audience summary:** <one line>"',
      'story/02_audience_profile.md: it cites Facts, but what people want to know is decided before any results',
      'story/06_story_brief.md: it has no "Data health" heading',
      'story/06_story_brief.md: it has no "What the original answers" heading',
      'story/06_story_brief.md: no Fact says 7 in "questions for Will Of 7 runners, 6 finished"',
      "story/06_story_brief.md: it cites F9, which facts.json doesn't have",
    ]],
    ['a web page that was only searched for, and no Fact', brief('All well. [web: https://example.org/b, 2026-12-19]'), [
      'story/06_story_brief.md: story/00_research.md has no [web: https://example.org/b]',
      'story/06_story_brief.md: it cites no insight Facts, such as [F3]',
    ]],
    ['a Fact given by its ID alone', brief('A field of [F1] runners.'), ['story/06_story_brief.md: it cites F1 but never says its value, 6 runners, on the same line']],
    ['a Fact given with its value once, then by its ID', brief('A field of 6 runners [F1].\n- Show F1.'), []],
    ['a Data card with everything wrong', { 'data/card.json': JSON.stringify(BAD_CARD) }, [
      'the data has no column "kind"', 'source.status is "supplied", so it needs a "credit" line for the app', '"grain" is empty: name the fields that name one row',
      '"split_time_seconds" has no kind: stock, flow or rate', '"split_time_seconds" has no unit', 'levels has no "total"', 'levels.adds_up is not a list of values, or "rest"',
      '"avoid" is not an object of words, each with what to say instead',
    ].map((i) => `data/card.json: ${i}`)],
  ] as [string, Record<string, string>, string[]][])
    test(what, async () => {
      const [code, head, ...found] = await run({ ...STORY, ...change }).go([RUNNERS], '--story');
      assert.deepEqual(found, issues.map((i) => `- ${i}`));
      assert.deepEqual([code, head], issues.length ? [3, `FAIL: ${issues.length} issue${issues.length === 1 ? '' : 's'}`] : [0, 'OK: 1 Facts match the data, and the story documents are complete']);
    });

  test('a broken Data card, or a run with no Facts, is an error', async () => {
    await assert.rejects(run({ ...STORY, 'data/card.json': '{' }).go([RUNNERS], '--story'), /data\/card\.json is not valid JSON/);
    await assert.rejects(main(['--run', 'nope'], { root: tmpDir() }), /no facts\.json/);
  });
});

test('svg-png draws each chart, and names one that has no size', async () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'a.svg'), '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="50" height="50"/></svg>');
  assert.deepEqual(await svgToPng(dir), ['a.png']);
  assert.equal(fs.readFileSync(path.join(dir, 'a.png')).readUInt32BE(16), 300);
  fs.writeFileSync(path.join(dir, 'b.svg'), 'nothing');
  await assert.rejects(svgToPng(dir), /b\.svg has no <svg>/);
});
