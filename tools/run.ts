// File jobs of a build, one `npx` command each: the unattended permission mode refuses cp -r, globs and $VAR paths.
//   npx tsx tools/run.ts start <run-id> [--test]            new run folder + runs/.current; prints started_at. Refuses a Claude
//                                                           Code too old to keep a subagent's cache for an hour. --test: guard-names.mjs
//                                                           then lets the run publish only under the test names
//   npx tsx tools/run.ts phase <START|END> <phase> [loop]   one line in phases.log
//   npx tsx tools/run.ts seed <earlier-run-id>            style-guide.md, app/, .twbx and .tdsx -> here and tmp/loop-00/
//   npx tsx tools/run.ts copy-data <earlier-run-id>       data/ -> here (/detective)
//   npx tsx tools/run.ts background <file>                  inbox/data/<file> -> data/background/, where the Researcher may read it
//   npx tsx tools/run.ts save-loop <NN>                     app/ -> tmp/loop-NN/app/. Once the loop has no live test left,
//                                                           refuses any app but the one the last test looked at
//   npx tsx tools/run.ts finalise <NN>                      tmp/loop-NN/ -> <slug>.twbx and app/
//   npx tsx tools/run.ts final-from <NN>                    screenshots/loop-NN/ -> screenshots/final/, performance-NN.json ->
//                                                           performance-final.json. Only for the last loop, if its app is live and tested
//                                                           and its live run took every entry of interactions.json (--all)
//   npx tsx tools/run.ts stamp                              finished_at = now, in run.json
//   npx tsx tools/run.ts finish                             delete runs/.current
// All but `start` act on the run in runs/.current. Contract: harness/contracts.md "Run tools".
import * as fs from 'node:fs';
import * as path from 'node:path';
import { runMain } from './lib/cli.ts';
import { contentDir } from './lib/content-dir.ts';
import { readJson, readLines } from './lib/files.ts';
import { tooLate } from './lib/live-tests.ts';
import { appHash } from './lib/queries.ts';
import { notShot } from './screenshot.ts';
import { storyStale } from './story.ts';
import { untestedWork } from './tested-check.ts';
import { readCurrentRun, readSessions, RUN_ID_RE } from './lib/run-folder.ts';
import { TOOL_PHASES } from './stats/phases.ts';
import { projectTranscriptDir } from './stats/save-stats.ts';

const PHASES = ['brief', 'data', 'story', 'design', 'build', 'critique', 'publish', 'handover'];
const FOLDERS = ['data', 'app', 'references', 'scratchpad', 'screenshots', 'logs'];
const USAGE = 'usage: run.ts start <run-id> [--test] | phase <START|END> <phase> [loop] | seed <earlier-run-id> | copy-data <earlier-run-id> | background <file> | save-loop <NN> | finalise <NN> | final-from <NN> | stamp | finish';
const OLDEST_CLAUDE = '2.1.242'; // the first with subagentPromptCacheTtl (.claude/settings.json)
/** Fewest and most arguments of each command. */
const ARGS = new Map([['start', [1, 2]], ['phase', [2, 3]], ['seed', [1, 1]], ['copy-data', [1, 1]], ['background', [1, 1]], ['save-loop', [1, 1]], ['finalise', [1, 1]], ['final-from', [1, 1]], ['stamp', [0, 0]], ['finish', [0, 0]]]);

const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const hasFiles = (dir: string) => fs.existsSync(dir) && fs.readdirSync(dir).length > 0;

/** A build can span several sessions, so sessions.txt is a list. save-stats.ts counts only these. */
function recordSession(runDir: string, env: NodeJS.ProcessEnv): void {
  const id = env.CLAUDE_CODE_SESSION_ID;
  if (!id || !/^[A-Za-z0-9-]+$/.test(id) || readSessions(runDir)?.includes(id)) return;
  fs.appendFileSync(path.join(runDir, 'sessions.txt'), id + '\n');
}

/** The Claude Code running this session, from its own transcript: `claude` on the PATH can be another one. Null if it can't be told. */
export function claudeVersion(repoRoot: string, env: NodeJS.ProcessEnv): string | null {
  const id = env.CLAUDE_CODE_SESSION_ID ?? '';
  if (!/^[A-Za-z0-9-]+$/.test(id)) return null;
  const entries = readLines(path.join(projectTranscriptDir(repoRoot, env), `${id}.jsonl`));
  return entries.reverse().find((e) => typeof e?.version === 'string')?.version ?? null;
}

/** A loop after `loop` that left a trace in the run folder, or null. */
export function laterLoop(runDir: string, loop: string): string | null {
  const ls = (...p: string[]) => (fs.existsSync(path.join(runDir, ...p)) ? fs.readdirSync(path.join(runDir, ...p)) : []);
  const loops = [...ls(), ...ls('screenshots'), ...ls('tmp')].flatMap((f) => f.match(/^(?:critique-|performance-|loop-)(\d\d)(?:\.json)?$/)?.[1] ?? []);
  return loops.filter((l) => l > loop).sort().at(-1) ?? null;
}

/** Marks screenshots/final/ as a copy of a loop's, for check-run.ts. */
export const FROM_LOOP = 'from-loop.json';

const older = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true }) < 0;

function replaceDir(from: string, to: string): void {
  fs.rmSync(to, { recursive: true, force: true, maxRetries: 3 }); // retries: Windows can hold a file briefly
  fs.cpSync(from, to, { recursive: true });
}

/** Returns the line to print. Throws a one-line error. */
export function main(argv = process.argv.slice(2), repoRoot = process.cwd(), env: NodeJS.ProcessEnv = process.env, tested = untestedWork): string {
  const [command, ...args] = argv;
  const count = ARGS.get(command);
  if (!count || args.length < count[0] || args.length > count[1]) throw new Error(USAGE);
  const marker = path.join(repoRoot, 'runs', '.current');

  if (command === 'start') {
    const id = args[0];
    if (args.length > 1 && args[1] !== '--test') throw new Error(USAGE);
    if (!RUN_ID_RE.test(id)) throw new Error(`"${id}" is not a valid run ID (letters, numbers, ".", "_" and "-" only)`);
    const runDir = path.join(repoRoot, 'runs', id);
    if (fs.existsSync(runDir)) throw new Error(`runs/${id}/ already exists; add -2, -3 and so on to the run ID`);
    const version = claudeVersion(repoRoot, env);
    if (version && older(version, OLDEST_CLAUDE))
      throw new Error(`this is Claude Code ${version}, and a build needs ${OLDEST_CLAUDE} or later: before that, a subagent that waits 5 minutes pays for its whole context again. Run "claude update", then start again in a new session`);
    for (const f of FOLDERS) fs.mkdirSync(path.join(runDir, f), { recursive: true });
    if (args[1]) fs.writeFileSync(path.join(runDir, 'test-mode'), 'Publish only as "Data App test" and "<slug> test data". Leave the inbox alone.\n');
    fs.writeFileSync(marker, id + '\n');
    recordSession(runDir, env);
    return now();
  }

  const id = readCurrentRun(repoRoot);
  if (!id) throw new Error('no run in progress (runs/.current is missing or invalid)');
  if (command === 'finish') {
    fs.rmSync(marker);
    return `finished ${id}`;
  }
  const runDir = path.join(repoRoot, 'runs', id);
  if (!fs.existsSync(runDir)) throw new Error(`runs/.current names ${id}, but runs/${id}/ does not exist`);

  if (command === 'stamp') {
    const file = path.join(runDir, 'run.json');
    let run: unknown;
    try {
      run = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      throw new Error(`runs/${id}/run.json is missing or not valid JSON: write it first`);
    }
    if (!run || typeof run !== 'object' || Array.isArray(run)) throw new Error(`runs/${id}/run.json is not a JSON object`);
    const at = now();
    fs.writeFileSync(file, JSON.stringify({ ...run, finished_at: at }, null, 2) + '\n');
    return at;
  }

  const from = path.join(repoRoot, 'runs', args[0] ?? '');
  if ((command === 'seed' || command === 'copy-data') && (!RUN_ID_RE.test(args[0]) || !fs.existsSync(from))) throw new Error(`no run called "${args[0]}"`);
  // Real paths, because Windows ignores case. A copy onto itself would delete what it copies.
  if ((command === 'seed' || command === 'copy-data') && fs.realpathSync.native(from) === fs.realpathSync.native(runDir)) throw new Error(`"${args[0]}" is the run in progress; name an earlier one`);
  if (command === 'copy-data') {
    if (!hasFiles(path.join(from, 'data'))) throw new Error(`runs/${args[0]}/data/ is missing or empty`);
    replaceDir(path.join(from, 'data'), path.join(runDir, 'data')); // the data only: none of what that run found
    return `copied ${args[0]}'s data/`;
  }
  if (command === 'seed') {
    const built = fs.readdirSync(from).filter((f) => f.endsWith('.twbx'));
    if (!hasFiles(path.join(from, 'app')) || built.length !== 1 || !fs.existsSync(path.join(from, 'style-guide.md')))
      throw new Error(`runs/${args[0]}/ needs app/, style-guide.md and one .twbx`);
    const loop00 = path.join(runDir, 'tmp', 'loop-00');
    replaceDir(path.join(from, 'app'), path.join(loop00, 'app'));
    replaceDir(path.join(from, 'app'), path.join(runDir, 'app')); // the Builder improves this copy
    fs.copyFileSync(path.join(from, built[0]), path.join(loop00, built[0]));
    fs.copyFileSync(path.join(from, 'style-guide.md'), path.join(runDir, 'style-guide.md'));
    const data = path.join(from, 'data');
    const extracts = fs.existsSync(data) ? fs.readdirSync(data).filter((f) => f.endsWith('.tdsx')) : [];
    for (const f of extracts) fs.copyFileSync(path.join(data, f), path.join(runDir, 'data', f)); // the Data Gate checks against it
    return `copied ${args[0]} into app/, data/ and tmp/loop-00/`;
  }

  if (command === 'background') {
    // A plain name, and nothing that could be taken for the build's own data.
    const name = args[0].replace(/^inbox\/data\//, '');
    if (!/^[\w][\w .-]*\.(md|txt|pdf)$/i.test(name)) throw new Error(`"${args[0]}" must be a .md, .txt or .pdf file in inbox/data/`);
    const file = path.join(repoRoot, 'inbox', 'data', name);
    if (!fs.existsSync(file)) throw new Error(`inbox/data/${name} does not exist`);
    fs.mkdirSync(path.join(runDir, 'data', 'background'), { recursive: true });
    fs.copyFileSync(file, path.join(runDir, 'data', 'background', name));
    return `runs/${id}/data/background/${name}`;
  }

  const loop = command === 'phase' ? args[2] : args[0];
  if (loop !== undefined && !/^\d\d$/.test(loop)) throw new Error(`loop must be two digits, such as 01, not "${loop}"`);

  if (command === 'phase') {
    const [kind, phase] = args;
    if (kind !== 'START' && kind !== 'END') throw new Error(`expected START or END, not "${kind}"`);
    if (TOOL_PHASES.includes(phase)) throw new Error(`perf.ts and screenshot.ts write their own phases: don't mark "${phase}"`);
    if (!PHASES.includes(phase)) throw new Error(`phase must be one of ${PHASES.join(', ')}, not "${phase}"`);
    const line = [now(), kind, phase, ...(loop ? [loop] : [])].join(' ');
    fs.appendFileSync(path.join(runDir, 'phases.log'), line + '\n');
    recordSession(runDir, env);
    return line;
  }

  const app = path.join(runDir, 'app');
  const saved = path.join(runDir, 'tmp', `loop-${loop}`);
  if (command === 'save-loop') {
    if (!hasFiles(app)) throw new Error(`runs/${id}/app/ is missing or empty`);
    if (fs.readdirSync(app).some((d) => fs.existsSync(path.join(app, d, 'story'))) && storyStale(contentDir(runDir))) throw new Error('story/ has changed since the app was built and checked: run local-app.ts and both Gates again');
    const late = tooLate(runDir, loop!, () => appHash(contentDir(runDir)));
    if (late) throw new Error(late);
    replaceDir(app, path.join(saved, 'app'));
    return `saved app/ to tmp/loop-${loop}/app/`;
  }

  if (command === 'final-from') {
    const later = laterLoop(runDir, loop!);
    if (later) throw new Error(`loop ${later} came after loop ${loop}: republish loop ${loop} and take new final screenshots`);
    const why = tested(runDir, loop!);
    if (why) throw new Error(`the live app may not be the one loop ${loop} tested: ${why}`);
    const shots = path.join(runDir, 'screenshots', `loop-${loop}`);
    if (!fs.existsSync(path.join(shots, 'manifest.json'))) throw new Error(`runs/${id}/screenshots/loop-${loop}/manifest.json is missing`);
    const missing = notShot(runDir, readJson(path.join(shots, 'manifest.json')) ?? []);
    if (missing.length) throw new Error(`loop ${loop}'s live run was the critic set (no ${missing.join(', ')}), not the full suite: take final screenshots with screenshot.ts --loop final, which runs every entry`);
    const final = path.join(runDir, 'screenshots', 'final');
    replaceDir(shots, final);
    fs.writeFileSync(path.join(final, FROM_LOOP), JSON.stringify({ loop, at: now() }) + '\n');
    const perf = path.join(runDir, `performance-${loop}.json`);
    const perfFinal = path.join(runDir, 'performance-final.json');
    fs.rmSync(perfFinal, { force: true });
    if (fs.existsSync(perf)) fs.copyFileSync(perf, perfFinal);
    return `copied loop ${loop}'s screenshots${fs.existsSync(perf) ? ' and timings' : ''} as the final ones: the live app is the one it tested`;
  }

  // finalise: check both sources before removing anything.
  if (!hasFiles(path.join(saved, 'app'))) throw new Error(`runs/${id}/tmp/loop-${loop}/app/ is missing or empty`);
  const twbx = fs.readdirSync(saved).filter((f) => f.endsWith('.twbx'));
  if (twbx.length !== 1) throw new Error(`need one .twbx in runs/${id}/tmp/loop-${loop}/, found ${twbx.length}`);
  fs.copyFileSync(path.join(saved, twbx[0]), path.join(runDir, twbx[0]));
  replaceDir(path.join(saved, 'app'), app);
  return `copied ${twbx[0]} and app/ from tmp/loop-${loop}/`;
}

runMain(import.meta.url, main);
