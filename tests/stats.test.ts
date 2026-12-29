import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { collectSessions, findSessionFiles, normalizeAgent, parseTranscriptText } from '../tools/stats/transcripts.ts';
import { loopWindows, parsePhasesLog, phaseSpans, recordPhase } from '../tools/stats/phases.ts';
import { computeStats, priceFor } from '../tools/stats/compute.ts';
import { parseAgentFile } from '../tools/stats/harness-map.ts';
import { scrub } from '../tools/lib/secrets.ts';
import { buildLoop } from '../tools/lib/gate/report.ts';
import { recordVds } from '../tools/lib/vds-log.ts';
import { agentCall, asst, start, tmpDir, userLine, writeSession } from './helpers.ts';

const D = (t: string) => `2026-12-15T${t}Z`;

function scenario(dir: string): string {
  return writeSession(
    dir,
    [
      userLine(D('10:00:00')),
      asst({ id: 'm1', ts: D('10:00:05'), input: 10, output: 4, cacheWrite: 1000 }), // streamed chunk 1
      asst({ id: 'm1', ts: D('10:00:06'), input: 10, output: 50, cacheWrite: 1000 }), // chunk 2: same id, final usage
      agentCall(D('10:01:00'), 't1', 'scout'),
      agentCall(D('10:05:00'), 't2', 'builder'),
      'this is not json {',
      asst({ id: 'm2', ts: D('10:30:00'), input: 5, output: 20, cacheRead: 2000 }),
    ],
    [
      { id: 'aaa', meta: { agentType: 'scout', toolUseId: 't1' }, lines: [userLine(D('10:01:10')), asst({ id: 's1', ts: D('10:04:00'), input: 100, output: 200, cacheWrite: 500 })] },
      {
        id: 'bbb',
        meta: { toolUseId: 't2' }, // no agentType: resolved from the main transcript's Agent call
        lines: [
          userLine(D('10:05:30')),
          asst({ id: 'b1', ts: D('10:06:00'), output: 100 }),
          asst({ id: 'b2', ts: D('10:20:00'), output: 300, cacheWrite: 400, cacheWrite1h: 400 }),
          userLine(D('10:21:00')),
        ],
      },
      { id: 'ccc', meta: { agentType: 'critic' }, lines: [userLine(D('10:12:00')), asst({ id: 'c1', ts: D('10:14:00'), output: 50 })] },
    ],
  );
}

const PHASES = [
  `${D('10:00:00')} START brief`,
  `${D('10:01:00')} END brief`,
  `${D('10:05:00')} START build 1`,
  `${D('10:11:00')} END build 1`,
  `${D('10:11:30')} START critique 01`,
  `${D('10:15:00')} END critique 01`,
  `${D('10:18:00')} START build loop-02`, // never ended
  '# comment',
  'not a line',
].join('\n');

test('normalizeAgent maps subagent types to harness roles', () => {
  for (const [type, role] of [['builder', 'builder'], ['researcher', 'researcher'], ['detective', 'detective'], ['Critic', 'critic'], ['tableau-scout', 'scout'], ['Explore', 'coordinator'], [null, 'coordinator']] as const)
    assert.equal(normalizeAgent(type), role, `${type}`);
});

test('every agent has a role of its own in the stats', () => {
  for (const f of fs.readdirSync('.claude/agents')) assert.equal(normalizeAgent(path.basename(f, '.md')), path.basename(f, '.md'));
});

test('a message streamed in chunks is one record: its first time, its last usage', () => {
  const text = [asst({ id: 'x', ts: D('10:00:00'), input: 3, output: 1 }), 'garbage', '', asst({ id: 'x', ts: D('10:00:02'), input: 3, output: 9 })].join('\n');
  const { records, times } = parseTranscriptText(text, 'f', 'builder');
  assert.deepEqual(records.map((r) => [r.agent, r.timestamp, r.input, r.output]), [['builder', Date.parse(D('10:00:00')), 3, 9]]);
  assert.equal(times.timestamps.length, 2);
});

test('phases the tools write inside a build leave the build, the loop and the other counts alone', () => {
  const dir = tmpDir();
  const log = path.join(dir, 'phases.log');
  const now = Date.now();
  const at = (secondsAgo: number) => new Date(Math.floor(now / 1000) * 1000 - secondsAgo * 1000);
  const mark = (secondsAgo: number, what: string) => fs.appendFileSync(log, `${at(secondsAgo).toISOString()} ${what}\n`);
  mark(600, 'START build 01');
  recordPhase(dir, 'perf', '01', at(300), at(210));
  recordPhase(dir, 'screenshots', '01', at(200), at(140));
  recordPhase(dir, 'screenshots', '01', at(100), at(70)); // a retest
  recordPhase(dir, 'screenshots', 'final', at(40), at(30)); // no loop number
  recordPhase(dir, 'perf', null, at(5));
  assert.equal(buildLoop(dir), '01', 'the Gates still see the loop being built');
  fs.appendFileSync(log, `${new Date(now + 5_000).toISOString()} END build 01\n`);

  const spans = phaseSpans(parsePhasesLog(fs.readFileSync(log, 'utf8')), 0);
  assert.ok(spans.every((s) => !s.open), JSON.stringify(spans));
  assert.deepEqual([...loopWindows(spans).keys()], [1]);
  const records = [{ agent: 'builder', timestamp: at(150).getTime(), model: 'claude-sonnet-5-5', input: 1, output: 1, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 }];
  const s = computeStats('r', 'sonnet', { records, times: [], mainTimes: [] } as any, spans);
  assert.deepEqual(s.by_agent.map((a) => [a.agent, a.loop]), [['builder', 1]]);
  const phase = (name: string, loop: number | null) => s.by_phase.find((p) => p.phase === name && p.loop === loop)!.elapsed_s;
  assert.ok(phase('build', 1) >= 604 && phase('build', 1) <= 606, 'the build keeps its whole time');
  assert.deepEqual([phase('perf', 1), phase('screenshots', 1), phase('screenshots', null)], [90, 60 + 30, 10]);
});

test('computeStats: totals, cache hit rate, cost, per-agent per-loop, phases', () => {
  const data = collectSessions([findSessionFiles(scenario(tmpDir()))]);
  const spans = phaseSpans(parsePhasesLog(PHASES), data.mainTimes.at(-1)!);
  assert.deepEqual(spans.map((s) => s.open), [false, false, false, true]);
  assert.deepEqual(loopWindows(spans).get(1), [Date.parse(D('10:05:00')), Date.parse(D('10:15:00'))]);

  const s = computeStats('run-x', 'sonnet', data, spans);
  assert.deepEqual([s.model, s.model_ids], ['sonnet', ['claude-sonnet-5-5']]);
  const { input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cache_hit_rate, est_cost_usd, elapsed_s } = s.totals;
  assert.deepEqual([input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, elapsed_s], [117, 722, 2000, 1900, 30 * 60]);
  assert.equal(cache_hit_rate, Math.round((2000 / 4017) * 10000) / 10000);
  assert.equal(est_cost_usd, 0.013); // 117*2 + 722*10 + 2000*0.1 + 1500*2.5 + 400*4 = 13004 -> $0.013004

  assert.equal(s.by_agent[0].agent, 'coordinator');
  for (const [agent, loop, output, elapsed] of [
    ['builder', 1, 100, 30],
    ['builder', 2, 300, 60],
    ['critic', 1, 50, 120],
    ['scout', null, 200, 170],
    ['coordinator', null, 51, null], // m1 + Agent call t1
    ['coordinator', 1, 1, null], // Agent call t2 at loop 1 start
    ['coordinator', 2, 20, null],
  ] as const) {
    const row = s.by_agent.find((r) => r.agent === agent && r.loop === loop)!;
    assert.deepEqual([row.output_tokens, elapsed && row.elapsed_s], [output, elapsed], `${agent} in loop ${loop}`);
  }
  assert.deepEqual(s.by_phase, [
    { phase: 'brief', loop: null, elapsed_s: 60 },
    { phase: 'build', loop: 1, elapsed_s: 360 },
    { phase: 'critique', loop: 1, elapsed_s: 210 },
    { phase: 'build', loop: 2, elapsed_s: 720 },
  ]);
});

test('computeStats records the model each role really ran on', () => {
  const main = writeSession(
    tmpDir(),
    [asst({ id: 'm1', ts: D('10:00:00'), model: 'claude-opus-5-5' }), agentCall(D('10:01:00'), 't1', 'builder')],
    [{ id: 'bbb', meta: { agentType: 'builder', toolUseId: 't1' }, lines: [asst({ id: 'b1', ts: D('10:02:00') })] }],
  );
  const s = computeStats('run-x', 'sonnet', collectSessions([findSessionFiles(main)]), []);
  assert.deepEqual(s.models, { coordinator: ['claude-opus-5-5', 'claude-sonnet-5-5'], builder: ['claude-sonnet-5-5'] });
});

test('each agent has its cache writes, restarts inside a loop and longest job', () => {
  const sent = (ts: string) => JSON.stringify({ type: 'user', isMeta: true, origin: { kind: 'coordinator' }, timestamp: ts, message: { role: 'user', content: 'go on' } });
  const turns = (from: number, ...times: string[]) => times.map((t, i) => asst({ id: `b${from + i}`, ts: D(t), cacheWrite: 100, cacheWrite1h: 60 }));
  const main = writeSession(tmpDir(), [userLine(D('09:00:00')), asst({ id: 'm1', ts: D('09:00:01') })], [
    {
      id: 'bbb',
      meta: { agentType: 'builder' },
      lines: [
        JSON.stringify({ type: 'attachment', timestamp: D('08:00:00') }), // copied in from the main session, old time and all
        userLine(D('10:00:00')), ...turns(1, '10:00:10'), // the design, before any loop
        sent(D('10:05:10')), ...turns(2, '10:06:00', '10:06:00', '10:07:00'),
        sent(D('10:08:00')), ...turns(5, '10:09:00'), // a restart
        sent(D('10:18:10')), ...turns(6, '10:19:00', '10:20:00'),
      ],
    },
    { id: 'ccc', meta: { agentType: 'critic' }, lines: [userLine(D('10:12:00')), asst({ id: 'c1', ts: D('10:13:00') })] },
    { id: 'ddd', meta: { agentType: 'critic' }, lines: [userLine(D('10:14:00')), asst({ id: 'c2', ts: D('10:14:30') })] },
  ]);
  const s = computeStats('r', 'sonnet', collectSessions([findSessionFiles(main)]), phaseSpans(parsePhasesLog(PHASES), Date.parse(D('10:30:00'))), { builder: 150 });
  const row = (agent: string, loop: number | null) => s.by_agent.find((r) => r.agent === agent && r.loop === loop)!;
  const jobs = (agent: string, loop: number | null) => { const r = row(agent, loop); return [r.restarts, r.most_turns, r.max_turns]; };
  assert.deepEqual([jobs('builder', null), jobs('builder', 1), jobs('builder', 2)], [[0, 1, 150], [1, 3, 150], [0, 2, 150]]);
  assert.deepEqual(jobs('critic', 1), [0, 1, null], 'two new agents are not a restart');
  assert.equal('restarts' in row('coordinator', null), false);
  assert.deepEqual([row('builder', 1).cache_write_tokens, row('builder', 1).cache_write_5m_tokens, row('builder', 1).cache_write_1h_tokens], [400, 160, 240]);
  assert.equal(row('builder', null).elapsed_s, 10, 'the old attachment is not part of its time');
});

test('collectSessions does not double count the same messages copied twice', () => {
  const session = findSessionFiles(scenario(tmpDir()));
  assert.equal(collectSessions([session, session]).records.length, collectSessions([session]).records.length);
});

test('the Opus Critic is priced as Opus', () => {
  assert.equal(priceFor('claude-opus-5-6').output, 20);
});

test('priceFor matches the longest model prefix and defaults to current Sonnet', () => {
  assert.deepEqual(['claude-sonnet-5', 'claude-sonnet-5-5', 'claude-sonnet-5-6', 'something-else', null].map((m) => priceFor(m).cacheRead), [0.2, 0.1, 0.1, 0.1, 0.1]);
});

test('parseAgentFile reads skills, mcpServers and mcp tools defensively', () => {
  const md = `---\nname: critic\nmodel: sonnet\ntools: Read, Write, mcp__tableau__get-view-image, mcp__tableau-public__search\nskills:\n  - vizcritique-pro\nmcpServers:\n  - tableau\n---\nbody`;
  assert.deepEqual(parseAgentFile(md, 'x'), { name: 'critic', model: 'sonnet', maxTurns: null, skills: ['vizcritique-pro'], mcps: ['tableau', 'tableau-public'] });
  assert.equal(parseAgentFile('no frontmatter', 'x'), null);
  assert.equal(parseAgentFile('---\n: : bad: [yaml\n---\n', 'x'), null);
  assert.deepEqual(parseAgentFile('---\ndescription: hi\n---\n', 'scout'), { name: 'scout', model: null, maxTurns: null, skills: [], mcps: [] });
});

test('scrub removes secret env values and secret-looking strings', () => {
  const env = { TABLEAU_PAT_VALUE: 'pat-secret-123456', ANTHROPIC_API_KEY: 'abc"quoted"secret' } as NodeJS.ProcessEnv; // secrets-scan: allow (test fixture)
  const text = JSON.stringify({ a: 'value pat-secret-123456 here', b: 'abc"quoted"secret', c: 'sk-ant-api03-ABCDEFGHIJKLMNOP', d: 'X-Tableau-Auth: tok123456789' });
  const out = scrub(text, [], env);
  for (const secret of ['pat-secret-123456', 'quoted', 'ABCDEFGHIJKLMNOP', 'tok123456789']) assert.ok(!out.includes(secret), secret);
  assert.ok(out.includes('[REDACTED]'));
});

test('scrub removes what the secrets scan knows, in a transcript line that stays valid JSON', () => {
  const x = (n: number) => 'aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0z'.repeat(4).slice(0, n); // put together here, so the scan doesn't find them in this file
  const tokens = [`${x(22)}==:${x(32)}`, `ghp_${x(36)}`, `github_pat_${x(50)}`, `AKIA${'ABCD'.repeat(4)}`, `xoxb-${x(20)}`, `AIza${x(35)}`, `sk-${x(40)}`];
  for (const token of tokens)
    for (const around of [(t: string) => t, (t: string) => `a\n${t}\nb`, (t: string) => `\t"${t}"`, (t: string) => `C:\\${t}\\`, (t: string) => `x=${t}, ${t}`]) {
      const out = JSON.parse(scrub(JSON.stringify({ text: around(token) }), [], {}));
      assert.equal(out.text, around('[REDACTED]'), around(token));
    }
});

test('scrub leaves ordinary transcript text alone', () => {
  const text = JSON.stringify({ text: [
    'TABLEAU_PAT_VALUE=\nTABLEAU_CONNECTED_APP_CLIENT_ID=\n', 'const PAT_VALUE = process.env.TABLEAU_PAT_VALUE;', 'PAT_VALUE: settings.TABLEAU_PAT_VALUE ?? ""', // secrets-scan: allow (no value)
    `"app_hash": "${'0a1b2c3d'.repeat(8)}"`, `sha512-${'Ab3/'.repeat(21)}==`, `data:image/png;base64,${'iVBORw0KGgo'.repeat(20)}=`, 'req_011CSHoEeqs5C35K2UUqR7Fy toolu_01A09q90qw90lq917835lq9', `task-${'0a1b2c3d'.repeat(5)}`,
    '2026-12-15-001-marathon-mile-splits', 'npx tsx tools/run.ts copy-data 2026-12-15-001', '00000000-0000-4000-8000-000000000001',
  ] });
  assert.equal(scrub(text, [], {}), text);
});

/** Runs a command that must exit 0, whatever happened: a hook may never fail the session. */
async function run(...command: Parameters<typeof start>): Promise<{ stdout: string; stderr: string }> {
  const { status, ...printed } = await start(...command);
  assert.equal(status, 0, printed.stderr);
  return printed;
}

describe('save-stats', { concurrency: true }, () => {
  /** A repo with a run in progress, or with only what `current` says is one. */
  function repoWith(runId: string | null, files: Record<string, string> = {}) {
    const repo = tmpDir('harness-repo-');
    const runDir = path.join(repo, 'runs', runId ?? '');
    fs.mkdirSync(runDir, { recursive: true });
    if (runId) fs.writeFileSync(path.join(repo, 'runs', '.current'), runId + '\n');
    for (const [file, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
      fs.writeFileSync(path.join(repo, file), text);
    }
    return {
      repo, runDir,
      save: (input: object | string, env = {}) => run(process.execPath, ['--import', 'tsx', path.resolve('tools/stats/save-stats.ts')], { input: typeof input === 'string' ? input : JSON.stringify(input), env: { ...process.env, CLAUDE_PROJECT_DIR: repo, ...env } }),
      read: (file: string) => JSON.parse(fs.readFileSync(path.join(runDir, file), 'utf8')),
    };
  }

  test('end to end: copies scrubbed logs, writes stats.json and harness-map.json', async () => {
    const runId = '2026-12-15-001-test-run';
    const r = repoWith(runId, {
      [`runs/${runId}/phases.log`]: PHASES + '\n',
      [`runs/${runId}/run.json`]: JSON.stringify({ run_id: runId, loops: 2, model: 'sonnet' }),
      '.claude/agents/builder.md': '---\nname: builder\nmodel: sonnet\nskills: [dataviz]\nmcpServers: [tableau]\n---\n',
      '.claude/agents/broken.md': '---\nname: [unclosed\n---\n',
    });
    recordVds(r.runDir, { tool: 'screenshot', loop: '01', queries: 14 });
    recordVds(r.runDir, { tool: 'perf', loop: '01', queries: 5 });
    const main = scenario(tmpDir('harness-transcripts-'));
    fs.appendFileSync(main, userLine(D('10:30:01'), 'my pat is pat-secret-999999') + '\n');
    const hook = { session_id: 'sess-1', transcript_path: main, cwd: r.repo, hook_event_name: 'SessionEnd', reason: 'other' };
    const { stderr } = await r.save(hook, { TABLEAU_PAT_VALUE: 'pat-secret-999999' }); // secrets-scan: allow (test fixture)
    assert.match(stderr, /wrote runs.2026-12-15-001-test-run\/stats\.json and harness-map\.json/);

    const stats = r.read('stats.json');
    assert.deepEqual([stats.run_id, stats.sessions, stats.totals.output_tokens], [runId, ['sess-1'], 722]); // no sessions.txt: everything in logs/
    assert.deepEqual(stats.vds_queries, { total: 19, by_tool: [{ tool: 'screenshot', loop: '01', queries: 14 }, { tool: 'perf', loop: '01', queries: 5 }] });
    assert.deepEqual([r.read('run.json').run_id, r.read('run.json').models.builder], [runId, ['claude-sonnet-5-5']]);
    const map = r.read('harness-map.json');
    const builder = map.agents.find((a: any) => a.name === 'builder');
    assert.deepEqual([map.loops, builder.skills, builder.mcps, builder.tokens], [2, ['dataviz'], ['tableau'], 400 + 400]);
    assert.ok(!fs.readFileSync(path.join(r.runDir, 'logs', 'sess-1.jsonl'), 'utf8').includes('pat-secret-999999'));
    for (const file of ['agent-bbb.jsonl', 'agent-bbb.meta.json']) assert.ok(fs.existsSync(path.join(r.runDir, 'logs', 'sess-1', 'subagents', file)), file);
  });

  for (const [what, current, input, said, wrote] of [
    ['no run in progress, and garbage input', null, 'not json', /^\[save-stats\] stdin was not JSON; ignoring it\n$/, []],
    ['a runs/.current that leaves the folder', '../../etc', { transcript_path: '/nope.jsonl' }, /^$/, ['.current']],
    ['a transcript that is gone', 'r1', { transcript_path: '/nope.jsonl' }, /transcript not found: \/nope\.jsonl\n.*wrote runs.r1\/stats\.json.*\(0 responses\)\n$/, ['.current', 'r1', 'r1/harness-map.json', 'r1/logs', 'r1/stats.json']],
  ] as const)
    test(`exits 0 with ${what}`, async () => {
      const r = repoWith(current === 'r1' ? current : null, current ? { 'runs/.current': current } : {});
      const { stdout, stderr } = await r.save(input);
      assert.equal(stdout, '');
      assert.match(stderr, said);
      assert.deepEqual(fs.readdirSync(path.join(r.repo, 'runs'), { recursive: true }).map((f) => `${f}`.replaceAll('\\', '/')).sort(), wrote);
    });

  test('with no stdin it finds the newest project transcript via CLAUDE_CONFIG_DIR', async () => {
    const r = repoWith('2026-12-15-002-no-stdin');
    const config = tmpDir('claude-config-');
    const projDir = path.join(config, 'projects', path.resolve(r.repo).replace(/[^A-Za-z0-9]/g, '-'));
    fs.mkdirSync(projDir, { recursive: true });
    const older = path.join(projDir, 'old.jsonl');
    fs.writeFileSync(older, asst({ id: 'old', ts: D('09:00:00'), output: 999 }) + '\n');
    fs.utimesSync(older, new Date('2026-01-01'), new Date('2026-01-01'));
    scenario(projDir);

    const env: NodeJS.ProcessEnv = { ...process.env, CLAUDE_PROJECT_DIR: r.repo, CLAUDE_CONFIG_DIR: config };
    delete env.CLAUDE_CODE_SESSION_ID;
    const saveStats: [string, string[]] = [process.execPath, ['--import', 'tsx', path.resolve('tools/stats/save-stats.ts')]];
    await run(...saveStats, { env });
    assert.equal(r.read('stats.json').totals.output_tokens, 722); // sess-1 (newest), not old.jsonl
    assert.ok(fs.existsSync(path.join(r.runDir, 'logs', 'sess-1', 'subagents', 'agent-ccc.jsonl')));

    // After the coordinator deletes runs/.current, the real SessionEnd hook is a quiet no-op.
    fs.rmSync(path.join(r.repo, 'runs', '.current'));
    assert.deepEqual(await run(...saveStats, { env, input: '{"transcript_path":"x"}' }), { stdout: '', stderr: '' });
  });

  test('with sessions.txt, only the sessions it lists are copied and counted', async () => {
    const r = repoWith('r3', { 'runs/r3/sessions.txt': 'sess-1\n' });
    const other = path.join(tmpDir('harness-transcripts-'), 'other.jsonl');
    fs.writeFileSync(other, asst({ id: 'o1', ts: D('11:00:00'), output: 999 }) + '\n');
    assert.match((await r.save({ transcript_path: other })).stderr, /skipped session other/);
    assert.deepEqual(fs.readdirSync(r.runDir), ['sessions.txt']);

    fs.mkdirSync(path.join(r.runDir, 'logs'));
    fs.copyFileSync(other, path.join(r.runDir, 'logs', 'other.jsonl')); // a stray copy is not counted either
    await r.save({ transcript_path: scenario(tmpDir('harness-transcripts-')) });
    const { sessions, totals, vds_queries } = r.read('stats.json');
    assert.deepEqual([sessions, totals.output_tokens], [['sess-1'], 722]);
    assert.equal(vds_queries, null); // nothing was counted, which is not the same as 0
  });
});
