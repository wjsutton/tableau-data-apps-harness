// The PreToolUse hooks that refuse a call. guard-publish.mjs on a real .twbx is in publish-check.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parse } from 'yaml';
import { denial, start, tmpDir } from './helpers.ts';

/** Asks a guard about every input. Each must be refused for the reason `why`, or let through in silence if `why` is null. */
async function check(guard: string, root: string, why: RegExp | null, inputs: (object | string)[], { hooks = '.claude/hooks', env = {} } = {}) {
  const queue = inputs.values(); // shared, so each worker takes the next one
  await Promise.all(Array.from({ length: os.availableParallelism() }, async () => {
    for (const input of queue) {
      const text = typeof input === 'string' ? input : JSON.stringify(input);
      const ran = await start(process.execPath, [path.join(hooks, `${guard}.mjs`)], { input: text, env: { ...process.env, HARNESS_PROTECT: undefined, CLAUDE_PROJECT_DIR: root, ...env } });
      const refused = ran.status === 2 ? ran.stderr : denial(ran);
      if (why) assert.match(refused ?? '(let through)', why, text);
      else assert.deepEqual([refused, ran.stderr], [null, ''], text);
    }
  }));
}

/** A repo with the run r1, which the session "build" is building. */
function repo(current = true) {
  const root = tmpDir('guard hooks-'); // space in the path on purpose
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  write('runs/r1/sessions.txt', 'build\r\n');
  if (current) write('runs/.current', 'r1\n');
  return { root, write };
}

test('guard-agents: a build starts only its four agents, and only from the coordinator', async () => {
  const call = (tool_input: object, more = {}) => ({ session_id: 'build', tool_name: 'Agent', tool_input, ...more });
  await check('guard-agents', repo(false).root, null, [call({ to: 'abc', prompt: 'x' })]);
  const { root } = repo();
  await check('guard-agents', root, null, [
    ...['researcher', 'detective', 'concept', 'art-director', 'builder', 'reader', 'checker', 'critic'].map((subagent_type) => call({ subagent_type })),
    call({ subagent_type: 'Explore' }, { session_id: 'someone-else' }),
  ]);
  await check('guard-agents', root, /^Agent always starts a NEW agent/, [
    call({ to: 'abc', prompt: 'x' }), call({ to: 'abc', subagent_type: 'builder' }), call({ prompt: 'x' }), call({ subagent_type: 'general-purpose' }),
  ]);
  const alone = path.join(root, 'alone', 'hooks');
  fs.cpSync('.claude/hooks', alone, { recursive: true }); // and no agents folder beside it
  await check('guard-agents', root, /could not be read/, [call({ subagent_type: 'builder' })], { hooks: alone });
  await check('guard-agents', root, /^Subagents never start other agents/, [call({ subagent_type: 'builder' }, { agent_id: 'sub1' })]);
});

test('guard-researcher: it writes only its notes, and reads only the run in progress', async () => {
  const { root } = repo();
  const calls = (tool_name: string, files: string[]) => files.map((file_path) => ({ tool_name, cwd: root, tool_input: { file_path } }));
  const refused = /^The researcher can write only/;
  const notes = path.join(root, 'runs', 'r1', 'story', '00_research.md');
  const sessions = path.join(os.homedir(), '.claude', 'projects', 'p');
  await check('guard-researcher', repo(false).root, refused, calls('Write', [notes]));
  await check('guard-researcher', root, null, [
    ...calls('Write', [notes, 'runs/r1/story/00_research.md', 'runs/r1/claims.json', 'runs/r1/quotes.json']),
    ...calls('Read', ['runs/r1/data-profile.md', 'harness/config.yaml', path.join(sessions, 's', 'tool-results', 'a.pdf')]),
  ]);
  await check('guard-researcher', root, refused, [
    ...calls('Write', ['runs/r1/facts.json', 'runs/r2/claims.json', 'runs/r2/story/00_research.md', '.claude/settings.json', 'runs/r1/story/../../../tools/run.ts', '']),
    ...calls('Read', ['runs/r2/facts.json', 'runs/r1/../r2/facts.json', 'harness/learnings.md', path.join(os.homedir(), '.ssh', 'id'), path.join(sessions, 's.jsonl'), 'Z:/another-drive.txt']),
  ]);
});

test('the svelte server gets no Tableau login, and only the Builder has its documentation tools', () => {
  const { svelte } = JSON.parse(fs.readFileSync('.mcp.json', 'utf8')).mcpServers;
  assert.ok(fs.existsSync(svelte.args[0]), svelte.args[0]);
  assert.deepEqual([svelte.command, svelte.args.length, svelte.env], ['node', 1, undefined]);
  for (const f of fs.readdirSync('.claude/agents')) {
    const tools = [...(/^tools: (.*)$/m.exec(fs.readFileSync(`.claude/agents/${f}`, 'utf8'))?.[1] ?? '').matchAll(/mcp__svelte__[\w-]+/g)].map((m) => m[0]);
    assert.deepEqual(tools, f === 'builder.md' ? ['mcp__svelte__get-documentation', 'mcp__svelte__list-sections'] : [], f);
  }
});

test('only the researcher has web tools', () => {
  const agents = fs.readdirSync('.claude/agents').map((f) => parse(fs.readFileSync(`.claude/agents/${f}`, 'utf8').split(/^---\r?$/m)[1]));
  assert.deepEqual(agents.filter((a) => /Web/.test(a.tools)).map((a) => [a.name, a.tools]), [['researcher', 'Read, Write, WebSearch, WebFetch']]);
});

const NOT_YOURS = /^The tests and their results are not yours to change.*say so in your reply/;

test('guard-results: the Builder cannot write or edit tests and results', async () => {
  const { root } = repo();
  const calls = (files: string[]) => ['Write', 'Edit'].flatMap((tool_name) => files.map((file_path) => ({ tool_name, cwd: root, tool_input: { file_path } })));
  await check('guard-results', root, NOT_YOURS, calls([
    'runs/r1/interactions.json', 'runs/r1/performance.json', 'runs/r1/performance-03.json', 'runs/r1/performance-final.json',
    'runs/r1/vds-queries.jsonl', 'runs/r1/publishes.jsonl', 'runs/r1/screenshots/loop-01/full.png', 'runs/r2/interactions.json', 'runs/r1/tmp/loop-02/humanized.json',
    'runs/r1/app/../interactions.json', 'runs\\r1\\interactions.json', 'RUNS/R1/Interactions.JSON', 'runs/r1/interactions.json.',
    path.join(root, 'runs', 'r1', 'Screenshots', 'x.png'),
    'runs/r1/gates/data-01-1.json', 'runs/r1/gates/a11y-01-1.json', 'runs/r1/gates/log.md', 'runs/r1/gates/cache.json', 'RUNS\\r1\\Gates\\x.json',
  ]));
  await check('guard-results', root, null, calls([
    'runs/r1/app/App/content/main.js', 'runs/r1/app/App/content/interactions.json', 'runs/r1/tmp/filters.json', 'runs/r1/tmp/performance.json',
    'runs/r1/build-log.md', 'runs/r1/queries.json', 'interactions.json', 'runs/r1/tmp/humanized.json',
  ]));
});

test('guard-results: nor change them from the shell, or run truth-checks.ts', async () => {
  const { root } = repo();
  const calls = (commands: string[]) => commands.map((command) => ({ tool_name: 'Bash', cwd: root, tool_input: { command } }));
  await check('guard-results', root, NOT_YOURS, calls([
    'echo [] > runs/r1/interactions.json', 'echo x >> runs/r1/publishes.jsonl', 'echo x>"runs/r1/performance.json"', 'node x.js 2> runs/r1/vds-queries.jsonl',
    'cp runs/r1/tmp/a.json runs/r1/interactions.json', 'cp runs/r1/tmp/interactions.json runs/r1/', 'cp runs/r1/tmp/performance.json runs/r1/',
    'cp runs/r1/tmp/vds-queries.jsonl runs/r1/', 'cp runs/r1/tmp/publishes.jsonl runs/r1/', 'cp -r runs/r1/tmp/screenshots runs/r1/', 'cp -r runs/r1/tmp/local runs/r1/screenshots',
    'cp -t runs/r1/screenshots runs/r1/tmp/a.png', 'mv runs/r1/interactions.json runs/r1/tmp/', 'mv runs/r1/tmp/a runs/r1/performance-01.json',
    'rm runs/r1/performance-*.json', 'rm -rf runs/r1/screenshots', 'rm -rf runs/r1', 'rm runs/r1/*', 'ls | tee runs/r1/interactions.json',
    'touch runs\\r1\\publishes.jsonl', 'truncate -s 0 runs/r1/vds-queries.jsonl', "sed -i 's/a/b/' runs/r1/interactions.json",
    'cd runs/r1 && rm interactions.json', 'ls; rm RUNS/r1/app/../Interactions.json', 'npx tsx tools/truth-checks.ts --run r1 --facts F1',
    'timeout 60 node --import tsx tools/truth-checks.ts --run r1',
    'echo {} > runs/r1/gates/data-01-1.json', 'cp runs/r1/tmp/a.json runs/r1/gates/a11y-01-1.json', 'cp runs/r1/tmp/a.json runs/r1/gates/',
    'cp -r runs/r1/tmp/gates runs/r1/', 'mv runs/r1/tmp/gates runs/r1/gates', 'rm -rf runs/r1/gates', 'rm runs/r1/gates/data-01-*.json', 'rm runs/r1/g*',
    'cd runs/r1/gates && rm data-*.json', "sed -i 's/false/true/' runs/r1/gates/data-01-1.json", 'rm runs/r1/screenshots/loop-01/f*.png',
  ]));
  await check('guard-results', root, null, calls([
    'cat runs/r1/interactions.json', 'cat runs/r1/performance.json > runs/r1/tmp/perf.txt', 'cp runs/r1/screenshots/loop-01/full.png runs/r1/tmp/',
    'cp runs/r1/interactions.json runs/r1/tmp/filters.json', "sed -n '1,20p' runs/r1/interactions.json", 'grep "a > b" runs/r1/publishes.jsonl',
    'npx tsx tools/screenshot.ts --run r1 --loop 01 --filters runs/r1/interactions.json', 'npx tsx tools/perf.ts --run r1 --loop 01',
    'npx tsx tools/local-app.ts --run r1 --filters runs/r1/tmp/f.json 2>&1', 'cat tools/truth-checks.ts',
    'cat runs/r1/gates/a11y-01-1.json', 'cat runs/r1/gates/*.json', 'cp runs/r1/gates/data-01-1.json runs/r1/tmp/', 'npx tsx tools/data-gate.ts --run r1',
    'echo x >> runs/r1/build-log.md', 'rm -rf runs/r1/tmp/local', 'cp -r starter runs/r1/app',
  ]));
});

test('guard-names: HARNESS_PROTECT refuses a publish over a live app or its data, under any spelling of the name', async () => {
  const { root } = repo(false);
  const names = (...all: (string | undefined)[]) => all.map((name) => ({ tool_input: { name, overwrite: true } }));
  const live = { env: { HARNESS_PROTECT: 'Data App; marathon-mile-splits data' } };
  const never = 'Never replace these: "Data App", "marathon-mile-splits data"\\.';
  await check('guard-names', root, new RegExp(`^Don't publish: .* is protected for this run\\. ${never}`), names('Data App', 'data app', '  Data  App ', 'Data\u00a0App', '\uff24ata App', 'marathon-mile-splits data'), live);
  await check('guard-names', root, new RegExp(`^Don't publish: the publish has no name\\. ${never}`), [...names(undefined, ''), '{'], live);
  await check('guard-names', root, null, names('Data App v1.1.0 test', 'marathon-mile-splits v1.1.0 test data'), live);
  for (const HARNESS_PROTECT of [undefined, '', ' ; ']) await check('guard-names', root, null, names('Data App'), { env: { HARNESS_PROTECT } });
});

test('guard-names: a test run publishes only under the test names', async () => {
  const { root, write } = repo();
  const publish = (what: string, names: (string | undefined)[], session_id = 'build') => names.map((name) => ({ session_id, tool_name: `mcp__tableau__publish-${what}`, tool_input: { name } }));
  await check('guard-names', root, null, publish('workbook', ['Data App'])); // not a test run yet
  write('runs/r1/test-mode', '');
  await check('guard-names', root, /^Don't publish: this is a test run, so name the workbook "Data App test"/, publish('workbook', ['Data App', 'Data App 2', 'x test', undefined]));
  await check('guard-names', root, /^Don't publish: this is a test run, so name the data source "<slug> test data"/, publish('datasource', ['marathon-mile-splits data', 'Data App test', ' test data', undefined]));
  await check('guard-names', root, null, [...publish('workbook', ['Data App test']), ...publish('datasource', ['marathon-mile-splits test data']), ...publish('workbook', ['Data App'], 'someone-else')]);
});

test('guard-publish: a publish it cannot check is refused, but only in a build', async () => {
  const { root, write } = repo(false);
  const hooks = path.join(root, '.claude', 'hooks');
  fs.cpSync('.claude/hooks', hooks, { recursive: true }); // and no node_modules, so no tsx
  const from = (session_id: string) => ({ session_id, tool_input: { workbookFilePath: 'runs/r1/x.twbx' } });
  const couldNot = /^Don't publish: the check could not run/;
  await check('guard-publish', root, null, [from('build')], { hooks }); // no run in progress
  write('runs/.current', 'r1\n');
  await check('guard-publish', root, couldNot, [from('build'), '', '{', 'null'], { hooks }); // unreadable input may be a build's
  await check('guard-publish', root, null, [from('someone-else')], { hooks });
  fs.rmSync(path.join(hooks, 'gate-run.mjs'));
  await check('guard-publish', root, couldNot, [from('build')], { hooks });
});
