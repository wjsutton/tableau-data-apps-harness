import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { merge } from '../tools/merge-critiques.ts';
import { runTool, tmpDir } from './helpers.ts';

const EXAMPLE = JSON.parse(fs.readFileSync('vendor/vizcritique-pro/examples/critique-02.json', 'utf8'));
/** The example with every domain at this score and these fixes. */
const critique = (score: number, fixes: any[] = [], more: object = {}) => ({ ...EXAMPLE, score: score * 10, overall_score: score * 10, raw_overall_score: score * 10, domains: EXAMPLE.domains.map((d: any) => ({ ...d, score, rationale: `scored ${score}` })), fixes, previous_fixes_verified: [], regressions: [], ethics_violations: [], ethics_cap_applied: false, ethics_cap: { triggered: false, cap_ceiling: null, raw_overall_score: score * 10 }, ...more });
const fix = (issue: string, severity = 'low', location = 'app/src/app.js:draw') => ({ id: 'F1', severity, area: 'Chart Usage', location, issue, suggested_fix: 'x' });

test('each domain is the median, with the words of the Critic who gave it', () => {
  const c = merge([critique(7), critique(9), critique(8)], 1);
  assert.equal(c.score, 80);
  assert.equal(c.band, 'Vizzy Good');
  assert.ok(c.domains.every((d: any) => d.score === 8 && d.rationale === 'scored 8'));
  assert.deepEqual([c.panel, c.panel_mean], [[70, 90, 80], 80]);
});

test('panel_mean is the plain mean before any rounding, not the mean of the rounded scores or the median', () => {
  const half = (c: any, id: number) => ({ ...c, domains: c.domains.map((d: any) => (d.domain_id === id ? { ...d, score: d.score + 0.5 } : d)) });
  // 80.9, 80.6 and 90: the medians give 81.
  const c = merge([half(critique(8), 3), half(critique(8), 1), critique(9)], 1);
  assert.deepEqual([c.score, c.panel_mean], [82, 83.8]);
  assert.equal(merge([critique(8, [], { domains: critique(8).domains.map((d: any, i: number) => (i ? d : { ...d, score: 'unscanned' })) })], 1).panel_mean, 80);
});

test('with two Critics the lower score counts, so a score is always one that was given', () => {
  assert.equal(merge([critique(9), critique(8)], 1).score, 80);
});

test('the same fault seen twice is one fix, at its worst severity; different faults both stay; IDs carry on', () => {
  const c = merge([critique(8, [fix('The Bramble Bush label crosses the dashed leader line')]), critique(8, [fix('A dashed leader line crosses the Bramble Bush label', 'medium'), fix('Bars start at 40 instead of zero')])], 12);
  assert.deepEqual(c.fixes.map((f: any) => [f.id, f.severity, f.seen_by]), [['F12', 'medium', 2], ['F13', 'low', 1]]);
});

test('a fix still open stays open under its old ID, whether or not the blind panel saw it again', () => {
  const previous = [{ ...fix('The Bramble Bush label crosses the dashed leader line'), id: 'F2' }, { ...fix('Phone text is clipped'), id: 'F3' }, { ...fix('Gone'), id: 'F4' }];
  const verified = { previous_fixes_verified: [{ id: 'F2', status: 'partial', evidence: 'desktop only' }, { id: 'F3', status: 'not_fixed', evidence: 'phone-02.png' }, { id: 'F4', status: 'fixed', evidence: '' }] };
  const c = merge([critique(8, [fix('A dashed leader line crosses the Bramble Bush label'), fix('Bars start at 40 instead of zero')])], 5, verified, previous);
  assert.deepEqual(c.fixes.map((f: any) => [f.id, f.seen_by]).sort(), [['F2', 1], ['F3', 0], ['F5', 1]]);
});

test('a partly fixed fault counts for what is left of it, never for more than it was', () => {
  const previous = [{ ...fix('Her place in the line looks exact', 'high'), id: 'F1' }, { ...fix('Phone text is clipped (still open: on one beat)', 'medium'), id: 'F2' }, { ...fix('Bars start at 40 instead of zero', 'high'), id: 'F3' }];
  const verdict = (id: string, status: string, severity?: string) => ({ id, status, severity, evidence: 'now' });
  const c = merge([critique(8)], 9, { previous_fixes_verified: [verdict('F1', 'partial', 'low'), verdict('F2', 'partial', 'high'), verdict('F3', 'not_fixed', 'low')] }, previous);
  assert.deepEqual(Object.fromEntries(c.fixes.map((f: any) => [f.id, f.severity])), { F1: 'low', F2: 'medium', F3: 'high' });
  assert.equal(c.fixes.find((f: any) => f.id === 'F2').issue, 'Phone text is clipped (still open: now)', 'only the latest word on what is open');
});

test('an ethics cap needs most of the panel; one Critic alone makes it a high fix', () => {
  const cap = critique(8, [], { score: 59, overall_score: 59, ethics_cap_applied: true, ethics_cap: { triggered: true, cap_ceiling: 59, raw_overall_score: 80 }, ethics_violations: [{ severity: 'Critical', description: 'The axis is cut' }] });
  assert.equal(merge([cap, cap, critique(9)], 1).score, 59);
  const alone = merge([cap, critique(8), critique(9)], 1);
  assert.equal(alone.score, 80);
  assert.equal(alone.ethics_cap_applied, false);
  assert.match(alone.fixes[0].issue, /One Critic of 3 would cap the score[^]*The axis is cut/);
  assert.equal(alone.fixes[0].severity, 'high');
});

test('the command leaves out a critique that is not valid, and adds what verify-NN.json found', () => {
  const repo = tmpDir('merge-');
  const run = path.join(repo, 'runs', 'r1');
  fs.mkdirSync(run, { recursive: true });
  const write = (f: string, v: unknown) => fs.writeFileSync(path.join(run, f), typeof v === 'string' ? v : JSON.stringify(v));
  write('critique-01.json', { fixes: [{ ...fix('Phone text is clipped'), id: 'F7' }] });
  write('critique-02-a.json', { ...EXAMPLE });
  write('critique-02-b.json', '{}');
  const merged = path.join(run, 'critique-02.json');
  const refused = runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo });
  assert.match(refused.stderr, /verify-02\.json is missing/);
  write('verify-02.json', { previous_fixes_verified: [], regressions: [] });
  assert.match(runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo }).stderr, /says nothing about F7/);
  assert.equal(fs.existsSync(merged), false, 'nothing is written until it is right');
  write('verify-02.json', { previous_fixes_verified: [{ id: 'F7', status: 'partial', evidence: 'seen' }], regressions: [] });
  assert.match(runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo }).stderr, /F7 is partial with no severity/);
  write('verify-02.json', { previous_fixes_verified: [{ id: 'F7', status: 'fixed', evidence: 'seen' }], regressions: [] });
  const r = runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /left out as not valid: critique-02-b\.json/);
  const c = JSON.parse(fs.readFileSync(path.join(run, 'critique-02.json'), 'utf8'));
  assert.equal(c.previous_fixes_verified[0].id, 'F7');
  assert.ok(c.fixes.every((f: any) => Number(f.id.slice(1)) > 7));
  assert.equal(runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02', '--unverified'], { cwd: repo }).status, 0);
  assert.ok(JSON.parse(fs.readFileSync(merged, 'utf8')).fixes.some((f: any) => f.id === 'F7'), 'unverified: the old fix stays open');

  // A fix triage set aside: its ID isn't used again, nobody has to verify it, and it is marked if a new panel raises it.
  const raised = EXAMPLE.fixes[0];
  write('critique-01.json', { fixes: [], set_aside: [{ ...raised, id: 'F90', triage: { verdict: 'park', why: 'taste' } }] });
  assert.equal(runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo }).status, 0);
  const again = JSON.parse(fs.readFileSync(merged, 'utf8')).fixes;
  assert.ok(again.every((f: any) => Number(f.id.slice(1)) > 90));
  assert.equal(again.find((f: any) => f.issue === raised.issue).set_aside_before, 'F90: park, taste');

  // The same when triage had folded it into another fix: the ID stays taken, and its own words are still known.
  write('critique-01.json', { fixes: [], set_aside: [{ ...fix('The ferry timetable has no key'), id: 'F20', also: [{ ...raised, id: 'F95' }], triage: { verdict: 'park', why: 'taste' } }] });
  assert.equal(runTool('merge-critiques.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo }).status, 0);
  const folded = JSON.parse(fs.readFileSync(merged, 'utf8')).fixes;
  assert.ok(folded.every((f: any) => Number(f.id.slice(1)) > 95));
  assert.equal(folded.find((f: any) => f.issue === raised.issue).set_aside_before, 'F20: park, taste');
});
