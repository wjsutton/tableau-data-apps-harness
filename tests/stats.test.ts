import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { collectSessions, findSessionFiles, normalizeAgent, parseTranscriptText } from '../tools/stats/transcripts.ts';
import { loopWindows, parsePhasesLog, phaseSpans, recordPhase } from '../tools/stats/phases.ts';
import { computeStats, priceFor } from '../tools/stats/compute.ts';
import { parseAgentFile } from '../tools/stats/harness-map.ts';
import { scrub } from '../tools/lib/secrets.ts';
import { buildLoop } from '../tools/lib/gate/report.ts';
import { recordVds } from '../tools/lib/vds-log.ts';
import { agentCall, asst, tmpDir, userLine, writeSession } from './helpers.ts';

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
  `${D('10:18:00')} START build loop-02`,
].join('\n');

test('normalizeAgent maps subagent types to harness roles', () => {
  assert.equal(normalizeAgent('builder'), 'builder');
  assert.equal(normalizeAgent('researcher'), 'researcher');
  assert.equal(normalizeAgent('detective'), 'detective');
  assert.equal(normalizeAgent('Critic'), 'critic');
  assert.equal(normalizeAgent('tableau-scout'), 'scout');
  assert.equal(normalizeAgent('Explore'), 'coordinator');
  assert.equal(normalizeAgent(null), 'coordinator');
});

test('parseTranscriptText dedupes streamed chunks by message id and skips bad lines', () => {
  const text = [asst({ id: 'x', ts: D('10:00:00'), input: 3, output: 1 }), 'garbage', '', asst({ id: 'x', ts: D('10:00:02'), input: 3, output: 9 })].join('\n');
  const p = parseTranscriptText(text, 'f', 'builder');
  assert.equal(p.records.length, 1);
  assert.equal(p.records[0].output, 9);
  assert.equal(p.records[0].input, 3);
  assert.equal(p.records[0].timestamp, Date.parse(D('10:00:00'))); // keeps start time
  assert.equal(p.records[0].agent, 'builder');
  assert.equal(p.times.timestamps.length, 2);
});

test('parseTranscriptText splits cache writes into 5m and 1h', () => {
  const p = parseTranscriptText(asst({ id: 'x', ts: D('10:00:00'), cacheWrite: 700, cacheWrite1h: 200 }), 'f', null);
  assert.equal(p.records[0].cacheWrite5m, 500);
  assert.equal(p.records[0].cacheWrite1h, 200);
});

test('phases: parse, pair, close open phase, loop windows', () => {
  const ev = parsePhasesLog(PHASES + '\n# comment\nnot a line\n');
  assert.equal(ev.length, 7);
  assert.deepEqual(ev.map((e) => e.loop), [null, null, 1, 1, 1, 1, 2]);
  const spans = phaseSpans(ev, Date.parse(D('10:30:00')));
  assert.equal(spans.length, 4);
  const open = spans.find((s) => s.open)!;
  assert.equal(open.phase, 'build');
  assert.equal(open.loop, 2);
  const w = loopWindows(spans);
  assert.deepEqual(w.get(1), [Date.parse(D('10:05:00')), Date.parse(D('10:15:00'))]);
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
  const dir = tmpDir();
  const main = scenario(dir);
  const data = collectSessions([findSessionFiles(main)]);
  const spans = phaseSpans(parsePhasesLog(PHASES), data.mainTimes[data.mainTimes.length - 1]);
  const s = computeStats('run-x', 'sonnet', data, spans);

  assert.equal(s.totals.input_tokens, 117);
  assert.equal(s.totals.output_tokens, 722);
  assert.equal(s.totals.cache_read_tokens, 2000);
  assert.equal(s.totals.cache_write_tokens, 1900);
  assert.equal(s.totals.cache_hit_rate, Math.round((2000 / 4017) * 10000) / 10000);
  // 117*2 + 722*10 + 2000*0.1 + 1500*2.5 + 400*4 = 13004 -> $0.013004
  assert.equal(s.totals.est_cost_usd, 0.013);
  assert.equal(s.totals.elapsed_s, 30 * 60);
  assert.equal(s.model, 'sonnet');
  assert.deepEqual(s.model_ids, ['claude-sonnet-5-5']);

  const row = (agent: string, loop: number | null) => s.by_agent.find((r) => r.agent === agent && r.loop === loop);
  assert.equal(row('builder', 1)?.output_tokens, 100);
  assert.equal(row('builder', 2)?.output_tokens, 300);
  assert.equal(row('builder', 2)?.cache_write_tokens, 400);
  assert.equal(row('builder', 1)?.elapsed_s, 30);
  assert.equal(row('builder', 2)?.elapsed_s, 60);
  assert.equal(row('critic', 1)?.output_tokens, 50);
  assert.equal(row('critic', 1)?.elapsed_s, 120);
  assert.equal(row('scout', null)?.output_tokens, 200);
  assert.equal(row('scout', null)?.elapsed_s, 170);
  assert.equal(row('coordinator', null)?.output_tokens, 51); // m1 + Agent call t1
  assert.equal(row('coordinator', 1)?.output_tokens, 1); // Agent call t2 at loop 1 start
  assert.equal(row('coordinator', 2)?.output_tokens, 20);
  assert.equal(s.by_agent[0].agent, 'coordinator');

  assert.deepEqual(s.by_phase, [
    { phase: 'brief', loop: null, elapsed_s: 60 },
    { phase: 'build', loop: 1, elapsed_s: 360 },
    { phase: 'critique', loop: 1, elapsed_s: 210 },
    { phase: 'build', loop: 2, elapsed_s: 720 },
  ]);
});

test('computeStats records the model each role really ran on', () => {
  const dir = tmpDir();
  const main = writeSession(
    dir,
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
  const dir = tmpDir();
  const main = scenario(dir);
  const once = collectSessions([findSessionFiles(main)]);
  const twice = collectSessions([findSessionFiles(main), findSessionFiles(main)]);
  assert.equal(twice.records.length, once.records.length);
});

test('priceFor matches the longest model prefix and defaults to current Sonnet', () => {
  assert.equal(priceFor('claude-sonnet-5').cacheRead, 0.2);
  assert.equal(priceFor('claude-sonnet-5-5').cacheRead, 0.1);
  assert.equal(priceFor('something-else').input, 2);
  assert.equal(priceFor(null).output, 10);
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
  assert.ok(!out.includes('pat-secret-123456'));
  assert.ok(!out.includes('quoted'));
  assert.ok(!out.includes('ABCDEFGHIJKLMNOP'));
  assert.ok(!out.includes('tok123456789'));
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

test('save-stats end to end: copies scrubbed logs, writes stats.json and harness-map.json, exits 0', () => {
  const repo = tmpDir('harness-repo-');
  const tdir = tmpDir('harness-transcripts-');
  const main = scenario(tdir);
  fs.appendFileSync(main, userLine(D('10:30:01'), 'my pat is pat-secret-999999') + '\n');
  const runId = '2026-12-15-001-test-run';
  fs.mkdirSync(path.join(repo, 'runs', runId), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', '.current'), runId + '\n');
  fs.writeFileSync(path.join(repo, 'runs', runId, 'phases.log'), PHASES + '\n');
  fs.writeFileSync(path.join(repo, 'runs', runId, 'run.json'), JSON.stringify({ run_id: runId, loops: 2, model: 'sonnet' }));
  recordVds(path.join(repo, 'runs', runId), { tool: 'screenshot', loop: '01', queries: 14 });
  recordVds(path.join(repo, 'runs', runId), { tool: 'perf', loop: '01', queries: 5 });
  fs.mkdirSync(path.join(repo, '.claude', 'agents'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.claude', 'agents', 'builder.md'), '---\nname: builder\nmodel: sonnet\nskills: [dataviz]\nmcpServers: [tableau]\n---\n');
  fs.writeFileSync(path.join(repo, '.claude', 'agents', 'broken.md'), '---\nname: [unclosed\n---\n');

  const script = path.resolve('tools/stats/save-stats.ts');
  const hookJson = JSON.stringify({ session_id: 'sess-1', transcript_path: main, cwd: repo, hook_event_name: 'SessionEnd', reason: 'other' });
  execFileSync(process.execPath, ['--import', 'tsx', script], {
    input: hookJson,
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo, TABLEAU_PAT_VALUE: 'pat-secret-999999' }, // secrets-scan: allow (test fixture)
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const runDir = path.join(repo, 'runs', runId);
  const stats = JSON.parse(fs.readFileSync(path.join(runDir, 'stats.json'), 'utf8'));
  assert.equal(stats.run_id, runId);
  assert.deepEqual(stats.sessions, ['sess-1']); // no sessions.txt: everything in logs/
  assert.equal(stats.totals.output_tokens, 722);
  assert.deepEqual(stats.vds_queries, { total: 19, by_tool: [{ tool: 'screenshot', loop: '01', queries: 14 }, { tool: 'perf', loop: '01', queries: 5 }] });
  const run = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(run.run_id, runId);
  assert.deepEqual(run.models.builder, ['claude-sonnet-5-5']);
  const map = JSON.parse(fs.readFileSync(path.join(runDir, 'harness-map.json'), 'utf8'));
  assert.equal(map.loops, 2);
  const builder = map.agents.find((a: any) => a.name === 'builder');
  assert.deepEqual([builder.skills, builder.mcps, builder.tokens], [['dataviz'], ['tableau'], 400 + 400]);
  const copied = fs.readFileSync(path.join(runDir, 'logs', 'sess-1.jsonl'), 'utf8');
  assert.ok(!copied.includes('pat-secret-999999'));
  assert.ok(fs.existsSync(path.join(runDir, 'logs', 'sess-1', 'subagents', 'agent-bbb.jsonl')));
  assert.ok(fs.existsSync(path.join(runDir, 'logs', 'sess-1', 'subagents', 'agent-bbb.meta.json')));
});

test('save-stats exits 0 quietly with no runs/.current, and with garbage input', () => {
  const repo = tmpDir('harness-repo-');
  const script = path.resolve('tools/stats/save-stats.ts');
  const out = execFileSync(process.execPath, ['--import', 'tsx', script], { input: 'not json', env: { ...process.env, CLAUDE_PROJECT_DIR: repo }, stdio: ['pipe', 'pipe', 'pipe'] });
  assert.equal(out.toString(), '');
  fs.mkdirSync(path.join(repo, 'runs'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', '.current'), '../../etc');
  execFileSync(process.execPath, ['--import', 'tsx', script], { input: '{"transcript_path": "/nope.jsonl"}', env: { ...process.env, CLAUDE_PROJECT_DIR: repo } });
});

test('hook script with no stdin finds the newest project transcript via CLAUDE_CONFIG_DIR', () => {
  const repo = tmpDir('harness-repo-');
  // The hook runs tools/stats/save-stats.ts from the repo root, so point it at this checkout's code.
  fs.cpSync(path.resolve('.claude/hooks'), path.join(repo, '.claude', 'hooks'), { recursive: true });
  fs.cpSync(path.resolve('tools'), path.join(repo, 'tools'), { recursive: true });
  fs.cpSync(path.resolve('scripts/ci'), path.join(repo, 'scripts', 'ci'), { recursive: true }); // lib/secrets.ts uses the scan's patterns
  fs.copyFileSync('package.json', path.join(repo, 'package.json')); // "type": "module"
  fs.symlinkSync(path.resolve('node_modules'), path.join(repo, 'node_modules'), 'junction');
  const config = tmpDir('claude-config-');
  const projDir = path.join(config, 'projects', path.resolve(repo).replace(/[^A-Za-z0-9]/g, '-'));
  fs.mkdirSync(projDir, { recursive: true });
  const older = path.join(projDir, 'old.jsonl');
  fs.writeFileSync(older, asst({ id: 'old', ts: D('09:00:00'), output: 999 }) + '\n');
  fs.utimesSync(older, new Date('2026-01-01'), new Date('2026-01-01'));
  scenario(projDir);
  const runId = '2026-12-15-002-no-stdin';
  fs.mkdirSync(path.join(repo, 'runs', runId), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', '.current'), runId);

  const env: NodeJS.ProcessEnv = { ...process.env, CLAUDE_PROJECT_DIR: repo, CLAUDE_CONFIG_DIR: config };
  delete env.CLAUDE_CODE_SESSION_ID;
  execFileSync('bash', [path.join(repo, '.claude', 'hooks', 'save-stats.sh')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const stats = JSON.parse(fs.readFileSync(path.join(repo, 'runs', runId, 'stats.json'), 'utf8'));
  assert.equal(stats.totals.output_tokens, 722); // sess-1 (newest), not old.jsonl
  assert.ok(fs.existsSync(path.join(repo, 'runs', runId, 'logs', 'sess-1', 'subagents', 'agent-ccc.jsonl')));

  // After the coordinator deletes runs/.current, the real SessionEnd hook is a quiet no-op.
  fs.rmSync(path.join(repo, 'runs', '.current'));
  const out = execFileSync('bash', [path.join(repo, '.claude', 'hooks', 'save-stats.sh')], { env, input: '{"transcript_path":"x"}' });
  assert.equal(out.toString(), '');
});

test('save-stats with sessions.txt ignores other sessions and counts only listed ones', () => {
  const repo = tmpDir('harness-repo-');
  const runDir = path.join(repo, 'runs', '2026-12-15-003-sessions');
  fs.mkdirSync(path.join(runDir, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', '.current'), path.basename(runDir));
  fs.writeFileSync(path.join(runDir, 'sessions.txt'), 'sess-1\n');
  const save = (transcript: string) => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', path.resolve('tools/stats/save-stats.ts')], {
      input: JSON.stringify({ transcript_path: transcript }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
      encoding: 'utf8',
    });
    assert.equal(r.status, 0);
    return r.stderr;
  };
  const other = path.join(tmpDir('harness-transcripts-'), 'other.jsonl');
  fs.writeFileSync(other, asst({ id: 'o1', ts: D('11:00:00'), output: 999 }) + '\n');

  assert.match(save(other), /skipped session other/);
  assert.deepEqual(fs.readdirSync(runDir).sort(), ['logs', 'sessions.txt']);
  assert.deepEqual(fs.readdirSync(path.join(runDir, 'logs')), []);

  fs.copyFileSync(other, path.join(runDir, 'logs', 'other.jsonl')); // a stray copy is not counted either
  save(scenario(tmpDir('harness-transcripts-')));
  const stats = JSON.parse(fs.readFileSync(path.join(runDir, 'stats.json'), 'utf8'));
  assert.deepEqual(stats.sessions, ['sess-1']);
  assert.equal(stats.totals.output_tokens, 722);
  assert.equal(stats.vds_queries, null); // nothing was counted, which is not the same as 0
});
