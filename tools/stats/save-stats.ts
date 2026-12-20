// SessionEnd hook body: copy transcripts into runs/<id>/logs/ (secrets scrubbed), then write
// runs/<id>/stats.json and runs/<id>/harness-map.json, and add `models` to run.json. See harness/contracts.md and PRD §10–11.
//
// Usage:
//   (hook)   echo '<SessionEnd JSON>' | npx tsx tools/stats/save-stats.ts
//   (coordinator, no stdin) npx tsx tools/stats/save-stats.ts < /dev/null
//            -> transcript = $CLAUDE_CODE_SESSION_ID.jsonl, else the newest *.jsonl, in
//               ~/.claude/projects/<repo path with non-alphanumerics as '-'>/ (CLAUDE_CONFIG_DIR respected)
//   (manual) npx tsx tools/stats/save-stats.ts [--run <run-id>] [--transcript <main.jsonl>] [--repo <dir>]
// Manual runs without --transcript just recompute from what is already in runs/<id>/logs/.
//
// This must never fail the session: every error is logged to stderr and the exit code is always 0.

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { readJson, readText, writeJson } from '../lib/files.ts';
import { isMain } from '../lib/is-main.mjs';
import { readCurrentRun, readSessions, RUN_ID_RE } from '../lib/run-folder.ts';
import { scrub } from '../lib/secrets.ts';
import { readVds } from '../lib/vds-log.ts';
import { collectSessions, findSessionFiles, type SessionFiles } from './transcripts.ts';
import { parsePhasesLog, phaseSpans } from './phases.ts';
import { computeStats } from './compute.ts';
import { buildHarnessMap, readAgentDefs } from './harness-map.ts';

const log = (m: string) => process.stderr.write(`[save-stats] ${scrub(m)}\n`);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function readStdin(timeoutMs = 2000): Promise<string> {
  if (process.stdin.isTTY) return '';
  return new Promise((resolve) => {
    let data = '';
    const done = () => {
      clearTimeout(t);
      resolve(data);
    };
    const t = setTimeout(done, timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', done);
    process.stdin.on('error', done);
  });
}

function copyScrubbed(src: string, dest: string): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, scrub(fs.readFileSync(src, 'utf8')));
}

/** Copy a session's transcripts into logs/, mirroring Claude's layout: <sid>.jsonl + <sid>/subagents/*. */
export function copyTranscripts(session: SessionFiles, logsDir: string): void {
  const sid = path.basename(session.main, '.jsonl');
  copyScrubbed(session.main, path.join(logsDir, `${sid}.jsonl`));
  for (const s of session.subagents) {
    const dir = path.join(logsDir, sid, 'subagents');
    copyScrubbed(s.file, path.join(dir, path.basename(s.file)));
    if (s.meta) copyScrubbed(s.meta, path.join(dir, path.basename(s.meta)));
  }
}

/** Claude Code's per-project transcript folder: path with every non-alphanumeric char replaced by '-'. */
export function projectTranscriptDir(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string {
  const configDir = env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return path.join(configDir, 'projects', path.resolve(repoRoot).replace(/[^A-Za-z0-9]/g, '-'));
}

/** Fallback when no hook JSON: $CLAUDE_CODE_SESSION_ID's transcript, else the most recently modified one. */
export function findCurrentTranscript(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const dir = projectTranscriptDir(repoRoot, env);
  if (!fs.existsSync(dir)) return null;
  const sid = env.CLAUDE_CODE_SESSION_ID ?? env.CLAUDE_SESSION_ID;
  if (sid && /^[A-Za-z0-9-]+$/.test(sid) && fs.existsSync(path.join(dir, `${sid}.jsonl`))) return path.join(dir, `${sid}.jsonl`);
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(dir, f));
  return all.map((file) => ({ file, at: fs.statSync(file).mtimeMs })).sort((a, b) => b.at - a.at)[0]?.file ?? null;
}

function modelAlias(repoRoot: string): string {
  try {
    const m = fs.readFileSync(path.join(repoRoot, 'harness', 'config.yaml'), 'utf8').match(/^model:\s*([A-Za-z0-9._-]+)/m);
    if (m) return m[1];
  } catch {
    /* ignore */
  }
  return 'sonnet';
}

export async function main(): Promise<void> {
  let hook: any = {};
  const raw = arg('run') && !arg('transcript') ? '' : await readStdin();
  if (raw.trim()) {
    try {
      hook = JSON.parse(raw);
    } catch {
      log('stdin was not JSON; ignoring it');
    }
  }

  const repoRoot = path.resolve(arg('repo') ?? process.env.CLAUDE_PROJECT_DIR ?? hook.cwd ?? process.cwd());
  const runId = arg('run') ?? readCurrentRun(repoRoot);
  if (!runId) return; // no run in progress: nothing to do, stay quiet
  if (!RUN_ID_RE.test(runId)) {
    log(`invalid run id: ${runId}`);
    return;
  }
  const runDir = path.join(repoRoot, 'runs', runId);
  const logsDir = path.join(runDir, 'logs');
  const listed = readSessions(runDir);

  // 1. Copy this session's transcripts (if any) into logs/.
  let transcript: string | undefined = arg('transcript') ?? hook.transcript_path;
  if (!transcript && !arg('run')) {
    transcript = findCurrentTranscript(repoRoot) ?? undefined;
    if (transcript) log(`no hook input; using newest/current transcript ${transcript}`);
    else log(`no hook input and no transcript found in ${projectTranscriptDir(repoRoot)}`);
  }
  // Any session that ends in this folder fires the hook; only the build's own may touch the run.
  const sid = transcript && path.basename(transcript, '.jsonl');
  if (sid && listed && !listed.includes(sid)) {
    log(`skipped session ${sid}: not in runs/${runId}/sessions.txt`);
    return;
  }
  fs.mkdirSync(logsDir, { recursive: true });
  if (transcript) {
    if (fs.existsSync(transcript)) {
      try {
        copyTranscripts(findSessionFiles(transcript), logsDir);
      } catch (err) {
        log(`copying transcripts failed: ${(err as Error).message}`);
      }
    } else {
      log(`transcript not found: ${transcript}`);
    }
  }

  // 2. Parse everything in logs/ so a run spread over several sessions is counted once, in full.
  const sessions = fs
    .readdirSync(logsDir)
    .filter((f) => f.endsWith('.jsonl') && (!listed || listed.includes(path.basename(f, '.jsonl'))))
    .map((f) => findSessionFiles(path.join(logsDir, f)));
  const data = collectSessions(sessions, log);

  // 3. Phases.
  const spans = phaseSpans(parsePhasesLog(readText(path.join(runDir, 'phases.log')) ?? ''), data.mainTimes.at(-1) ?? Date.now());

  const maxTurns = Object.fromEntries(readAgentDefs(repoRoot, log).map((a) => [a.name, a.maxTurns]));
  const stats = computeStats(runId, modelAlias(repoRoot), data, spans, maxTurns);
  writeJson(path.join(runDir, 'stats.json'), { ...stats, vds_queries: readVds(runDir), sessions: sessions.map((s) => path.basename(s.main, '.jsonl')) });

  // 4. Harness map, with the version run.json recorded. Loops: run.json if written yet, else the highest loop in phases.log.
  const runJson = path.join(runDir, 'run.json');
  const run = readJson(runJson); // null: not written yet
  const numbered = spans.flatMap((s) => s.loop ?? []);
  const loops = typeof run?.loops === 'number' ? run.loops : numbered.length ? Math.max(...numbered) : null;
  const version = run?.harness_version?.tag ?? run?.harness_version?.sha ?? null;
  writeJson(path.join(runDir, 'harness-map.json'), buildHarnessMap(repoRoot, stats, loops, version, log));
  if (run && Object.keys(stats.models).length) writeJson(runJson, { ...run, models: stats.models });
  log(`wrote ${path.relative(repoRoot, runDir)}/stats.json and harness-map.json (${data.records.length} responses)`);
}

if (isMain(import.meta.url)) {
  main()
    .catch((err) => log(`failed: ${(err as Error)?.stack ?? err}`))
    .finally(() => process.exit(0));
}
