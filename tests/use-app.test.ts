import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';
import { readMoves, visit } from '../tools/use-app.ts';
import { answerProblems, applyAnswers, askAgain, applyTriage, questionProblems, triageProblems, type Claim, type Question, type Verdict } from '../tools/triage.ts';
import { runHook, runTool, tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

async function use(moves: string) {
  const page = await browser().newPage({ viewport: { width: 1000, height: 600 } });
  await page.addInitScript(NAME_SHIM);
  await page.route('http://app.test/', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><html data-app-state="ready"><body>
    <button onclick="out.textContent = 'Ryan Hall'">Show the runner</button><button>Dead</button><p id="out"></p>
    <svg width="200" height="40"><text y="20" onclick="out.textContent = 'McKinney tip'">B. McKinney, <tspan>7 titles</tspan></text></svg>
    <div class="kit-story"><div class="kit-stage" style="width:50%;height:50px"></div>
    <div class="kit-step" data-step="early" style="height:900px">early</div><div class="kit-step" data-step="late" style="height:900px">late</div></div>` }));
  await page.goto('http://app.test/');
  const out = path.join(tmpDir(), 'a');
  const { lines, stuck } = await visit(browser(), page, page.mainFrame(), readMoves(moves), out);
  return { said: lines.join('\n'), stuck, files: fs.readdirSync(out).sort(), at: await page.evaluate(() => scrollY) };
}

test('a visit says what each step changed, finds a control by part of its text, and films movement', async () => {
  const [work, list, lost] = await Promise.all([
    use('[{"click":"Show the runner"},{"click":"Dead"},{"click":"B. McKinney"},{"scroll":"top"},{"beat":"late","film":true}]'), use('[]'), use('[{"click":"Runner list"},{"beat":"late"}]'),
  ]);
  assert.equal(work.stuck, false, work.said);
  assert.match(work.said, /1\. [^]*appeared: Ryan Hall[^]*2\. .*no words changed[^]*appeared: McKinney tip[^]*4\. .*NOTHING CHANGED[^]*as it moved/);
  assert.ok(work.at > 500, 'it scrolled to the beat');
  assert.deepEqual(work.files, ['desktop-01-01-click-show-the-runner.png', 'desktop-01-02-click-dead.png', 'desktop-01-03-click-b-mckinney.png', 'desktop-01-04-scroll-top.png', 'desktop-01-05-beat-late-film.png', 'desktop-01-05-beat-late.png']);
  assert.match(list.said, /Beats: early, late[^]*button "Dead"/);
  assert.equal(lost.stuck, true);
  assert.match(lost.said, /nothing on show is called "Runner list"; near it: button "Show the runner"[^]*Stopped here/);
});

test('a beat of a step-form story is reached by Next and Back', async () => {
  const kit = (f: string) => fs.readFileSync(new URL(`../tools/app/kit/${f}`, import.meta.url), 'utf8');
  const page = await browser().newPage({ viewport: { width: 1000, height: 700 } });
  await page.setContent(`<!doctype html><html data-app-state="ready"><head><style>${kit('kit.css')}</style></head><body>${kit('starter.html').replace('data-form="scroll"', 'data-form="step"')}</body></html>`);
  await page.addScriptTag({ content: kit('kit.js') });
  await page.evaluate("Kit.story(document.querySelector('.kit-story'), { setup: (host) => Kit.chart(host, { name: 'Ferries' }), draw: () => {} })");
  const beats = await page.locator('.kit-step').evaluateAll((all) => all.map((s) => (s as HTMLElement).dataset.step!));
  const on = async (beat: string) => {
    const { stuck, lines } = await visit(browser(), page, page.mainFrame(), [{ beat }], path.join(tmpDir(), 'a'));
    assert.equal(stuck, false, lines.join('\n'));
    return page.locator('.kit-step:visible').getAttribute('data-step');
  };
  assert.equal(await on(beats[3]), beats[3]);
  assert.equal(await on(beats[1]), beats[1]);
  await page.close();
});

test('steps that make no sense are refused', () => {
  for (const [text, why] of [['{}', /JSON list/], ['nope', /aren't JSON/], ['[{"click":"a","key":"Tab"}]', /exactly one/], ['[{"fill":"Age"}]', /needs a "value"/], ['[{"scroll":"left"}]', /down, up, top or end/]] as const)
    assert.throws(() => readMoves(text), why, text);
});

test('triage: every fix gets one verdict, only a low is parked, once, and turning a Critic down takes proof', () => {
  const fixes = [{ id: 'F1', severity: 'high' }, { id: 'F2', severity: 'low' }, { id: 'F3', severity: 'low' }];
  const v = (id: string, verdict: string, evidence?: string) => ({ id, verdict, why: 'because', evidence }) as Verdict;
  const problems = (...all: Verdict[]) => triageProblems(fixes, all, (f) => f === 'seen.png').join('; ');
  assert.equal(problems(v('F1', 'now'), v('F2', 'park'), v('F3', 'reject', 'seen.png')), '');
  assert.equal(problems(v('F1', 'now'), v('F2', 'reject', 'SELECT COUNT(*) FROM t: 40'), v('F3', 'reject', 'against A5')), '');
  assert.match(problems(v('F1', 'park'), v('F2', 'now'), v('F2', 'now')), /F3 has no verdict; F2 is there twice; F1 is high/);
  assert.match(problems(v('F1', 'reject'), v('F2', 'reject', 'gone.png'), v('F3', 'maybe'), v('F9', 'now')), /F1 is rejected without[^]*F2: there is no gone\.png[^]*"maybe" isn't[^]*F9 isn't an open fix/);
  const refused = (fix: object, verdict: object) => triageProblems([{ id: 'F1', severity: 'low', ...fix }], [{ id: 'F1', verdict: 'park', why: 'taste', ...verdict } as Verdict], () => true).join();
  assert.equal(refused({}, {}), '');
  assert.match(refused({ severity: 'medium' }, {}), /F1 is medium, and only a low can be parked/);
  assert.match(refused({ set_aside_before: 'F3: park, taste' }, {}), /F1 was set aside before/);
  assert.equal(refused({ set_aside_before: 'F3: park, taste' }, { verdict: 'reject', evidence: 'seen.png' }), '', 'turned down with proof is fine');
  for (const verdict of ['park', 'reject']) assert.match(refused({}, { verdict, evidence: 'seen.png', why: 'direction.md draws them faint' }), /no reason to set a fault aside/);
  assert.equal(refused({}, { verdict: 'now', why: 'direction.md asked for it' }), '');
  const out = applyTriage({ score: 86, fixes }, [v('F2', 'now'), v('F1', 'now'), v('F3', 'park')]);
  assert.deepEqual([out.score, out.fixes.map((f: any) => f.id), out.set_aside[0].id, out.set_aside[0].triage.verdict], [86, ['F2', 'F1'], 'F3', 'park']);
});

test('triage: one fault raised by several Critics is one fix, with every place and word kept', () => {
  const fixes = [
    { id: 'F5', severity: 'low', seen_by: 1, location: 'a.js:key', issue: 'The routes are a tangle' },
    { id: 'F6', severity: 'medium', seen_by: 1, location: 'b.js:net', issue: 'Lines cross', set_aside_before: 'F2: park, polish' },
    { id: 'F7', severity: 'low', seen_by: 2, location: 'c.js', issue: 'Cannot follow one ferry' }, { id: 'F8', severity: 'low', seen_by: 1 },
  ];
  const v = (id: string, verdict: string, same?: string[]) => ({ id, verdict, why: 'because', same }) as Verdict;
  const problems = (...all: Verdict[]) => triageProblems(fixes, all, () => true).join('; ');
  const good = [v('F5', 'now', ['F6', 'F7']), v('F8', 'park')];
  assert.equal(problems(...good), '');
  assert.match(problems(v('F5', 'now', ['F6', 'F77']), v('F8', 'park')), /F7 has no verdict; F77 isn't an open fix/);
  assert.match(problems(v('F5', 'now', ['F6', 'F7']), v('F6', 'park'), v('F8', 'park', ['F8'])), /F6 is there twice; F8 is there twice/);
  assert.match(problems(v('F5', 'park', ['F6']), v('F7', 'now'), v('F8', 'now')), /F5 is medium/, 'folding a medium into a low does not make it a low');
  const { fixes: open, set_aside } = applyTriage({ panel: [80, 81, 82], fixes }, good);
  assert.deepEqual([open.length, set_aside.length, open[0].id, open[0].severity, open[0].seen_by, open[0].set_aside_before], [1, 1, 'F5', 'medium', 3, 'F2: park, polish']);
  assert.deepEqual(open[0].also, fixes.slice(1, 3));
  const claim = { id: 'Q1', for: 'researcher', claim: 'x', screen: 'x', verdict: 'contradicted', say: 'y' } as Claim;
  assert.equal(applyAnswers({ fixes: [open[0]], set_aside: [] }, [claim], [claim]).fixes[1].id, 'F8', 'a folded ID is not used again');
  assert.equal(applyAnswers({ fixes: [{ id: 'F3', issue: 'x' }] }, [claim], [claim], 10).fixes[1].id, 'F11', 'nor one from an earlier loop');
});

test('triage: a fix has an owner, a question is asked once, and Wikipedia alone confirms nothing', () => {
  const now = (more: object) => [{ id: 'F1', verdict: 'now', why: 'x', ...more }] as Verdict[];
  const q = (id: string, more: object = {}) => ({ id, for: 'researcher', claim: 'He died in 2026', ...more }) as Question;
  const old = [{ ...q('Q1'), verdict: 'confirmed' }] as Claim[];
  assert.deepEqual(questionProblems(now({ owner: 'builder', needs: ['Q1', 'Q2'] }), [q('Q2')], old), []);
  assert.match(questionProblems(now({ needs: ['Q9'] }), [q('Q1'), q('Q3', { for: 'critic' })], old).join('; '), /Q1 is taken: claims\.json goes up to Q1[^]*Q3: "for"[^]*F1 is now: "owner"[^]*F1 needs Q9/);
  const said = (verdict: string, url: string, opened = true) => answerProblems([{ ...q('Q1'), verdict, say: 'as it is', sources: [{ url, opened }] } as Claim]).length;
  assert.deepEqual([said('confirmed', 'https://bfi.org.uk/x'), said('confirmed', 'https://en.wikipedia.org/x'), said('confirmed', 'https://bfi.org.uk/x', false), said('not_found', ''), said('open', '')], [0, 1, 1, 0, 1]);
});

test('triage: a loop merged again can be triaged again, and only its own unanswered questions are asked afresh', () => {
  const repo = tmpDir('triage-');
  const dir = path.join(repo, 'runs', 'r1');
  fs.mkdirSync(dir, { recursive: true });
  const write = (f: string, data: object) => fs.writeFileSync(path.join(dir, f), JSON.stringify(data));
  const q = (id: string, claim: string) => ({ id, for: 'researcher', claim });
  const loop = (questions: object[]) => {
    write('critique-02.json', { score: 80, fixes: [{ id: 'F1', severity: 'high', issue: 'x' }] }); // as merge-critiques.ts leaves it
    write('triage-02.json', { fixes: [{ id: 'F1', verdict: 'now', why: 'x', owner: 'builder', needs: ['Q2'] }], questions });
    const r = runTool('triage.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(fs.readFileSync(path.join(dir, 'claims.json'), 'utf8')).claims.map((c: Claim) => [c.id, c.claim, c.verdict]);
  };
  write('triage-01.json', { fixes: [], questions: [q('Q1', 'old')] });
  write('claims.json', { claims: [{ ...q('Q1', 'old'), verdict: 'open' }] });
  assert.deepEqual(loop([q('Q2', 'a')]), [['Q1', 'old', 'open'], ['Q2', 'a', 'open']]);
  assert.deepEqual(loop([q('Q2', 'b')]), [['Q1', 'old', 'open'], ['Q2', 'b', 'open']]);
  const answered = [{ ...q('Q2', 'b'), verdict: 'confirmed' }] as Claim[];
  assert.deepEqual(askAgain([q('Q2', 'b')] as Question[], answered, new Set(['Q1'])), { claims: answered, questions: [] }, 'an answer is kept');
  assert.equal(askAgain([q('Q2', 'c')] as Question[], answered, new Set()).questions.length, 1, 'another question needs another number');
});

test('triage: a fix made from an answer is numbered on from every earlier loop', () => {
  const repo = tmpDir('triage-ids-');
  const dir = path.join(repo, 'runs', 'r1');
  fs.mkdirSync(dir, { recursive: true });
  const write = (f: string, data: object) => fs.writeFileSync(path.join(dir, f), JSON.stringify(data));
  const q = { id: 'Q1', for: 'researcher', claim: 'x', screen: 'x' };
  write('critique-01.json', { fixes: [{ id: 'F4' }], set_aside: [{ id: 'F2', also: [{ id: 'F10' }] }] });
  write('critique-02.json', { fixes: [{ id: 'F3', issue: 'y' }], set_aside: [] });
  write('triage-02.json', { fixes: [], questions: [q] });
  write('claims.json', { claims: [{ ...q, verdict: 'contradicted', say: 'z', sources: [{ url: 'https://bfi.org.uk/x', opened: true }] }] });
  const r = runTool('triage.ts', ['--run', 'r1', '--loop', '02', '--answers'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'critique-02.json'), 'utf8')).fixes.map((f: any) => f.id), ['F3', 'F11']);
});

test('triage: answers reach the fix that waited, and a wrong claim nobody raised becomes a high fix', () => {
  const claim = (id: string, verdict: string, say: string, more = {}) => ({ id, for: 'researcher', claim: id, screen: `${id} on screen`, verdict, say, ...more }) as Claim;
  const claims = [claim('Q1', 'contradicted', 'A share, not a mark'), claim('Q2', 'contradicted', 'It cost $5m'), claim('Q3', 'not_found', 'as it is'), claim('Q4', 'not_found', 'Wikipedia says so'), claim('Q5', 'will', '')];
  const out = applyAnswers({ fixes: [{ id: 'F1', issue: 'Say it is a mark.', needs: ['Q1'] }, { id: 'F2', issue: 'Plain.' }], set_aside: [{ id: 'F8' }] }, claims, claims);
  assert.match(out.fixes[0].issue, /^Say it is a mark\. \[\[ANSWER[^]*Q1 contradicted: A share, not a mark\]\]$/);
  assert.equal(applyAnswers(out, claims, []).fixes[0].issue, out.fixes[0].issue, 'a fix open for a second loop holds its answer once');
  assert.equal(out.fixes[1].issue, 'Plain.');
  assert.match(out.fixes[2].issue, /\[\[ANSWER: Q2 contradicted: It cost \$5m\]\]$/, 'marked, so brief.ts prints it');
  assert.match(applyAnswers({ fixes: [{ id: 'F1', issue: 'Who?', needs: ['Q3'] }] }, claims, []).fixes[0].issue, /Q3 not found: Q3\]\]$/, '"as it is" gives the claim itself');
  assert.deepEqual(out.fixes.slice(2).map((f: any) => [f.id, f.severity, f.needs[0]]), [['F9', 'high', 'Q2'], ['F10', 'medium', 'Q4']]);
});

test("a blind Critic's critique is sent back until it has used the app on desktop and phone", () => {
  const root = tmpDir('uses-');
  const run = path.join(root, 'runs', 'r1');
  fs.mkdirSync(path.join(run, 'tmp', 'loop-02'), { recursive: true });
  const example = JSON.parse(fs.readFileSync('vendor/vizcritique-pro/examples/critique-02.json', 'utf8'));
  const save = (more: object) => {
    fs.writeFileSync(path.join(run, 'critique-02-a.json'), JSON.stringify({ ...example, ...more }));
    return runHook('check-critique', root, { tool_name: 'Write', cwd: root, tool_input: { file_path: path.join(run, 'critique-02-a.json') } }).stderr;
  };
  assert.match(save({}), /haven't used the app on desktop or phone/);
  assert.doesNotMatch(save({ notes: 'App not used: chromium would not start' }), /haven't used/);
  fs.mkdirSync(path.join(run, 'use-02', 'a'), { recursive: true });
  for (const f of ['desktop-01-01-beat-late.png', 'phone-01-01-beat-late.png']) fs.writeFileSync(path.join(run, 'use-02', 'a', f), '');
  assert.doesNotMatch(save({}), /haven't used/);
  assert.match(save({ fixes: [{ ...example.fixes[0], found_by: 'use' }] }), /was found by using the app: add `steps`/);
});
