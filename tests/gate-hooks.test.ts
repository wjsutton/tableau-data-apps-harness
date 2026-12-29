// The hooks that check or record a call after it, the Stop hook, and that every hook is switched on. Those that refuse a call: guards.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse } from 'yaml';
import { install } from '../tools/data-layer.ts';
import { makeTdsx, noHyper, runHook, tmpDir } from './helpers.ts';

/** A repo with the run r1, which the session "build" is building. */
function repo() {
  const root = tmpDir('gate hooks-'); // space in the path on purpose
  const runDir = path.join(root, 'runs', 'r1');
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'sessions.txt'), 'build\r\n');
  fs.writeFileSync(path.join(root, 'runs', '.current'), 'r1\n');
  return { root, runDir };
}

/** The same with the known-good app. save() only tells the hook that a file was saved. */
function build() {
  const r = repo();
  const content = path.join(r.runDir, 'app', 'Splits', 'Packages', 'com.x', 'content');
  fs.cpSync('tests/fixtures/data-gate/good/content', content, { recursive: true });
  fs.copyFileSync('tests/fixtures/data-gate/good/data-profile.md', path.join(r.runDir, 'data-profile.md'));
  install(content);
  const save = (file_path: string, session_id = 'build') => runHook('data-gate-save', r.root, { session_id, agent_id: 'sub1', tool_input: { file_path } });
  return { ...r, content, queries: path.join(content, 'queries.json'), save };
}

test('data-gate-save: a wrong query goes back to the agent; other files and other sessions are left alone', () => {
  const r = build();
  fs.writeFileSync(r.queries, '{');
  const bad = r.save(r.queries);
  assert.equal(bad.status, 2, bad.stderr);
  assert.match(bad.stderr, /^FAIL tier=1 \(static\): 1 issue\n- queries\.json: it is not valid JSON/);
  assert.equal(r.save('runs/r1/app/Splits/Packages/com.x/content/src/app.js').status, 2, "the app's JavaScript is checked too, and the path can be relative");
  const story = 'runs/r1/app/Splits/story';
  fs.mkdirSync(path.join(r.root, story), { recursive: true });
  for (const f of ['Chart.svelte', 'data.js']) assert.equal(r.save(`${story}/${f}`).status, 2, `${f} is the app's code too`);
  const reports = () => fs.readdirSync(path.join(r.runDir, 'gates')).length;
  const before = reports();
  const quiet = (file: string, session?: string) => {
    const { status, stderr } = r.save(file, session);
    assert.deepEqual([status, stderr], [0, ''], `${file} ${session}`);
  };
  for (const file of ['runs/r1/style-guide.md', path.join(r.content, 'src', 'styles.css'), `${story}/README.md`, 'runs/r1/story/notes.js', 'tools/x.js', 'runs/r1/tmp/loop-01/app/queries.json']) quiet(file);
  quiet(r.queries, 'someone-else');
  fs.rmSync(path.join(r.root, 'runs', '.current'));
  quiet(r.queries); // no run in progress
  assert.equal(reports(), before);
});

test("data-gate-save: a good query says nothing; a Gate that can't run doesn't stop the agent", { skip: noHyper() }, () => {
  const r = build();
  const broken = r.save(r.queries); // no extract in data/ yet
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /\[data-gate\]/);
  makeTdsx(path.join(r.runDir, 'data', 'splits.tdsx'));
  const good = r.save(r.queries);
  assert.deepEqual([good.status, good.stderr], [0, '']);
});

test('log-publish: each publish of a build is logged with its time, loop and name', () => {
  const r = repo();
  const start = Math.floor(Date.now() / 1000) * 1000;
  for (const [workbookFilePath, session_id] of [['C:\\repo\\runs\\r1\\tmp\\loop-03\\splits.twbx', 'build'], ['runs/r1/tmp/loop-02/splits.twbx', 'build'], ['runs/r1/splits.twbx', 'build'], ['runs/r1/tmp/loop-03/splits.twbx', 'someone-else']])
    assert.equal(runHook('log-publish', r.root, { session_id, tool_input: { workbookFilePath, name: 'Data App' } }).status, 0);
  const lines = fs.readFileSync(path.join(r.runDir, 'publishes.jsonl'), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => [l.loop, l.workbook]), [['03', 'Data App'], ['02', 'Data App'], [null, 'Data App']]);
  for (const { at } of lines) assert.ok(Date.parse(at) >= start && Date.parse(at) <= Date.now(), at);
});

const UPSTREAM_EXAMPLE = JSON.parse(fs.readFileSync('vendor/vizcritique-pro/examples/critique-02.json', 'utf8'));
/** The vendored example, finished as the hook asks: anchors that start with their score, and a 10 and a ceiling for every domain. */
const EXAMPLE = { ...UPSTREAM_EXAMPLE, domains: UPSTREAM_EXAMPLE.domains.map((d: any) => ({ ...d, anchor_matched: `${d.score}: ${d.anchor_matched}`, ten_looks_like: 'a 10', ceiling: 'nothing more would help' })) };
const HEADLINE = 'Headline check: "Women fade less": holds for 152 of 152, true.';

function critic() {
  const { root, runDir } = repo();
  const write = (file: string, v: object | string) => fs.writeFileSync(path.join(runDir, file), typeof v === 'string' ? v : JSON.stringify(v));
  /** Saves a file as the Critic does, and checks what the hook says: each of `said`, or nothing at all. */
  const save = (file: string, v: object | string, why: string, ...said: RegExp[]) => {
    write(file, v);
    const { status, stderr } = runHook('check-critique', root, { cwd: root, tool_input: { file_path: `runs/r1/${file}` } });
    if (!said.length) assert.equal(stderr, '', why);
    for (const re of said) assert.match(stderr, re, why);
    assert.equal(status, said.length ? 2 : 0, why);
    return stderr;
  };
  return { runDir, write, save };
}

test('check-critique: the Critic is told of a wrong format as it saves; other files are left alone', () => {
  const { save } = critic();
  save('critique-02.json', { ...EXAMPLE, notes: HEADLINE }, 'a good one');
  save('critique-02.json', { ...EXAMPLE, notes: HEADLINE, inputs: { ...EXAMPLE.inputs, loop: 2 } }, 'the error that cost a round trip', /its format is wrong[^]*inputs\.loop/);
  save('critique-02.json', '{', 'not JSON', /its format is wrong/);
  save('critique-02.json', { ...EXAMPLE, notes: 'Headline check: looks fine' }, 'it must say whether the headline is true', /no "Headline check:"[^]*beat 1's heading if the title screen makes none/);
  save('critique-02.json', { ...EXAMPLE, notes: 'Headline check: the title screen makes no claim. Beat 1, "Late boats are full boats": 40 of 40, true.' }, "a hook that claims nothing is judged on beat 1's heading");
  save('handover-check.md', 'text', 'another file');
});

test('check-critique: a domain score that falls a point needs a regression or a reason that names it', () => {
  const { runDir, write, save } = critic();
  const LAYOUT = 'Layout and Hierarchy', CHARTS = 'Chart Usage';
  const score = (name: string) => EXAMPLE.domains.find((d: any) => d.domain_name === name).score;
  /** An earlier critique whose named domains scored this much more. */
  const earlier = (file: string, more: Record<string, number>) => write(file, { domains: EXAMPLE.domains.map((d: any) => ({ ...d, score: d.score + (more[d.domain_name] ?? 0) })) });
  const next = (change: object, why: string, ...said: RegExp[]) => save('critique-02.json', { ...EXAMPLE, regressions: [], notes: HEADLINE, ...change }, why, ...said);

  next({}, 'nothing to compare with');
  earlier('critique-01.json', { [LAYOUT]: 0.5, [CHARTS]: -1 });
  next({}, 'half a point, and a rise');

  earlier('critique-01.json', { [LAYOUT]: 1, [CHARTS]: 2 });
  const fell = (name: string, by: number) => new RegExp(`${name} fell from ${score(name) + by} to ${score(name)}\\.`);
  next({ notes: '' }, 'every problem at once, so one rewrite is enough', /no "Headline check:"/, fell(LAYOUT, 1), fell(CHARTS, 2));
  const regressions = [{ severity: 'medium', description: 'layout and hierarchy: 400px of empty space under the short card' }];
  assert.doesNotMatch(next({ regressions }, 'a regression explains only the domain it names', fell(CHARTS, 2)), /Layout and Hierarchy fell/);
  next({ regressions, notes: `${HEADLINE} No regression: ${CHARTS}: the last critique missed the cut axis.` }, 'one of each');
  next({ regressions, notes: `${HEADLINE} No regression: ${CHARTS}:` }, 'no reason given', fell(CHARTS, 2));

  earlier('critique-00.json', { [LAYOUT]: 3 });
  earlier('critique-01.json', {});
  next({}, 'only the latest earlier critique counts');
  fs.rmSync(path.join(runDir, 'critique-01.json'));
  next({}, 'a loop that was never published has no critique', fell(LAYOUT, 3));
  write('critique-01.json', '{');
  next({}, "an unreadable earlier critique isn't this Critic's fault");
});

test('check-critique: every domain below 10 says what a 10 would be, and has a fix or a ceiling', () => {
  const { runDir, save } = critic();
  const AUDIENCE = 'Audience Adaptation';
  /** EXAMPLE with Audience Adaptation changed. */
  const audience = (change: object, rest: object = {}) => ({ ...EXAMPLE, notes: HEADLINE, ...rest, domains: EXAMPLE.domains.map((d: any) => (d.domain_name === AUDIENCE ? { ...d, ...change } : d)) });
  const noFix = new RegExp(`${AUDIENCE} scored 8 but has no fix[^]*"${AUDIENCE}"`);

  save('critique-02.json', audience({ ceiling: undefined }), 'a gap the builder is never told about', noFix);
  save('critique-02.json', audience({ ceiling: ' ' }), 'a blank ceiling', noFix);
  const fix = { id: 'F9', severity: 'low', area: AUDIENCE, location: 'app/index.html:#lead', issue: 'x', suggested_fix: 'y' };
  save('critique-02.json', audience({ ceiling: undefined }, { fixes: [...EXAMPLE.fixes, fix] }), 'a fix in its area is enough');
  save('critique-02.json', audience({ ten_looks_like: '' }), 'it must say what a 10 would be', new RegExp(`${AUDIENCE} scored 8: add \`ten_looks_like\``));
  save('critique-02.json', audience({ score: 10, anchor_matched: '10: Story 1', ten_looks_like: undefined, ceiling: undefined }), 'a 10 needs neither');

  fs.mkdirSync(path.join(runDir, 'references', 'original'), { recursive: true });
  const original = { ...UPSTREAM_EXAMPLE, fixes: [], domains: UPSTREAM_EXAMPLE.domains.map((d: any) => ({ ...d, anchor_matched: `${d.score}: ${d.anchor_matched}` })) };
  save('references/original/critique.json', original, 'the original has no code to fix, so only the anchors are checked');
  save('references/original/critique.json', UPSTREAM_EXAMPLE, 'its anchors still name their score', /doesn't name the score row in Audience Adaptation, Message Alignment/);
});

test('check-critique: anchor_matched names its score row, and the score is within half a point of it', () => {
  const { save } = critic();
  const CHARTS = 'Chart Usage';
  const charts = (score: number, anchor_matched: string) => ({ ...EXAMPLE, notes: HEADLINE, domains: EXAMPLE.domains.map((d: any) => (d.domain_name === CHARTS ? { ...d, score, anchor_matched } : d)) });
  save('critique-02.json', charts(9, 'Example 3.1'), 'an example with no score', new RegExp(`doesn't name the score row in ${CHARTS}\\.`));
  save('critique-02.json', charts(9, '10: Example 3.1'), 'loop 03 of the marathon run: a 9 matched to a 10', new RegExp(`${CHARTS} scored 9 against an anchor of 10`));
  save('critique-02.json', charts(7, '8-9: score table'), 'below a row', /scored 7 against an anchor of 8-9/);
  for (const [score, anchor] of [[9.5, '10: Story 3'], [8.5, '9: Example 3.1'], [7.5, '8-9: score table'], [9, ' 8 - 9 : score table']] as const)
    save('critique-02.json', charts(score, anchor), `${score} on "${anchor}"`);
});

test('keep-running: an unattended build is held until run.json exists, but five times at most', () => {
  /** What the hook prints when the turn ends this many times. */
  const stop = (root: string, times = 1, HARNESS_UNATTENDED = '1') => {
    const r = spawnSync('bash', ['-c', `for i in $(seq ${times}); do bash .claude/hooks/keep-running.sh || exit 1; done`], { env: { ...process.env, CLAUDE_PROJECT_DIR: root, HARNESS_UNATTENDED }, encoding: 'utf8' });
    assert.deepEqual([r.status, r.stderr], [0, '']);
    return r.stdout.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  };
  const { root, runDir } = repo();
  assert.deepEqual(stop(root, 1, ''), [], 'someone is watching');
  const held = stop(root, 6);
  assert.equal(held.length, 5);
  assert.equal(held[0].decision, 'block');
  assert.match(held[0].reason, /^The run is not finished: runs\/r1\/run\.json does not exist/);

  const finished = repo();
  fs.writeFileSync(path.join(finished.runDir, 'run.json'), '{}');
  assert.deepEqual(stop(finished.root), [], 'finished');
  const dead = repo();
  const sevenHoursAgo = Date.now() / 1000 - 7 * 3600;
  fs.utimesSync(path.join(dead.root, 'runs', '.current'), sevenHoursAgo, sevenHoursAgo);
  assert.deepEqual(stop(dead.root), [], 'left over from a dead run');
  assert.deepEqual(stop(tmpDir('no run-')), [], 'no run in progress');
});

test('token-line: each agent is told its own context use in one line; other sessions and a missing transcript get nothing', () => {
  const { root } = repo();
  const transcript_path = path.join(root, 'build.jsonl');
  const said = (id: string, input: number, cached: number, output: number) => JSON.stringify({ type: 'assistant', message: { id, usage: { input_tokens: input, cache_creation_input_tokens: 0, cache_read_input_tokens: cached, output_tokens: output } } });
  fs.writeFileSync(transcript_path, [said('a', 1000, 0, 2000), said('b', 1000, 60_000, 3000), said('b', 1000, 60_000, 3000), '{"type":"assistant","usage"'].join('\n'));
  fs.mkdirSync(path.join(root, 'build', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build', 'subagents', 'agent-sub1.jsonl'), said('c', 0, 20_000, 1000));
  const line = (input: object) => {
    const { status, stdout, stderr } = runHook('token-line', root, { session_id: 'build', transcript_path, context_window: { context_window_size: 1_000_000 }, ...input });
    assert.deepEqual([status, stderr], [0, '']);
    if (!stdout) return '';
    const { systemMessage, hookSpecificOutput } = JSON.parse(stdout);
    assert.deepEqual(hookSpecificOutput, { hookEventName: 'PostToolBatch', additionalContext: systemMessage });
    return systemMessage;
  };
  assert.equal(line({}), 'Tokens: 64k of 367k context used, 303k left; 5k written so far.');
  assert.equal(line({ agent_id: 'sub1' }), 'Tokens: 21k of 367k context used, 346k left; 1k written so far.');
  assert.equal(line({ context_window: { context_window_size: 200_000 } }), 'Tokens: 64k of 200k context used, 136k left; 5k written so far.');
  assert.equal(line({ session_id: 'other' }), '');
  assert.equal(line({ agent_id: 'gone' }), '');
});

test('every hook is there, and is switched on for the right calls and agents only', () => {
  const settings = (file: string, config: any) => Object.entries<any[]>(config.hooks ?? {}).flatMap(([event, groups]) => groups.flatMap(({ matcher = 'any', hooks }) =>
    hooks.map(({ command }: any) => `${file}: ${event} ${matcher}: ${command.match(/^(?:node|bash|npx --no-install tsx) "\$CLAUDE_PROJECT_DIR\/([\w./-]+)"$/)?.[1]}`)));
  const agents = fs.readdirSync('.claude/agents').flatMap((f) => settings(f, parse(fs.readFileSync(`.claude/agents/${f}`, 'utf8').split(/^---\r?$/m)[1])));
  const on = [...settings('settings.json', JSON.parse(fs.readFileSync('.claude/settings.json', 'utf8'))), ...agents];
  assert.deepEqual(on.sort(), [
    'builder.md: PreToolUse Write|Edit|Bash: .claude/hooks/guard-results.mjs',
    'critic.md: PostToolUse Write: .claude/hooks/check-critique.mjs',
    'critic.md: PreToolUse Bash: .claude/hooks/guard-critic-bash.mjs',
    'researcher.md: PreToolUse Read|Write: .claude/hooks/guard-researcher.mjs',
    'settings.json: PostToolBatch any: .claude/hooks/token-line.mjs',
    'settings.json: PostToolUse Write|Edit: .claude/hooks/data-gate-save.mjs',
    'settings.json: PostToolUse mcp__tableau__publish-workbook: .claude/hooks/log-publish.mjs',
    'settings.json: PreToolUse Agent: .claude/hooks/guard-agents.mjs',
    'settings.json: PreToolUse Bash: .claude/hooks/guard-bash.mjs',
    'settings.json: PreToolUse mcp__tableau__publish-workbook: .claude/hooks/guard-publish.mjs',
    'settings.json: PreToolUse mcp__tableau__publish-workbook|mcp__tableau__publish-datasource: .claude/hooks/guard-names.mjs',
    'settings.json: SessionEnd any: tools/stats/save-stats.ts',
    'settings.json: Stop any: .claude/hooks/keep-running.sh',
  ]);
  for (const hook of on.map((line) => line.split(': ')[2])) assert.ok(fs.existsSync(hook), `${hook} does not exist`);
});
