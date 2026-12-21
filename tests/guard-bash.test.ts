// guard-bash.mjs: in a build, refuses up front the Bash commands nobody could approve, and says how to rewrite them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { denial, start, tmpDir } from './helpers.ts';

/** A repo with this repo's settings and the run r1, which the session "build" is building. */
function repo() {
  const root = tmpDir('guard bash-'); // space in the path on purpose
  fs.mkdirSync(path.join(root, 'runs', 'r1'), { recursive: true });
  fs.mkdirSync(path.join(root, '.claude'));
  fs.copyFileSync('.claude/settings.json', path.join(root, '.claude', 'settings.json'));
  fs.writeFileSync(path.join(root, 'runs', 'r1', 'sessions.txt'), 'build\r\n');
  fs.writeFileSync(path.join(root, 'runs', '.current'), 'r1\n');
  return root;
}

/** Why the hook refused each command, or null if it let it through. */
const ask = (root: string, commands: string[], { session_id = 'build', env = {} as NodeJS.ProcessEnv } = {}) =>
  Promise.all(commands.map(async (command) => {
    const input = JSON.stringify({ session_id, tool_name: 'Bash', tool_input: { command } });
    const ran = await start(process.execPath, ['.claude/hooks/guard-bash.mjs'], { input, env: { ...process.env, HARNESS_UNATTENDED: undefined, CLAUDE_PROJECT_DIR: root, ...env } });
    assert.equal(ran.stderr, '', command);
    return denial(ran);
  }));

async function refused(root: string, why: RegExp, commands: string[]) {
  const reasons = await ask(root, commands);
  commands.forEach((command, i) => assert.match(reasons[i] ?? '(let through)', why, command));
}

async function allowed(root: string, commands: string[], options = {}) {
  const reasons = await ask(root, commands, options);
  commands.forEach((command, i) => assert.equal(reasons[i], null, command));
}

test('guard-bash: the commands refused in run 2026-12-21 are refused with what to do instead', async () => {
  const root = repo();
  await refused(root, /^Stay in the repo root.*Don't cd\..*`cat harness\/contracts\/<file>`.*Read tool/, ['cd harness/contracts && cat run-folder.md run-tools.md']);
  await refused(root, /Don't cd/, [
    'cd runs/2026-12-21-001 && cp a b && cd ../.. && python3 tools/twbx.py all x',
    'cd runs/X/app/Marathon*/Packages/*/content && grep -n "query" src/app.js',
    'cat a; cd b',
    'pushd runs',
  ]);
  await refused(root, /No globs.*Glob tool/, ['cd runs/X/app/Marathon*/Packages/*/content && grep -n "query" src/app.js', 'ls runs/*/run.json', 'grep -n hyper tools/*.py']);
  await refused(root, /`pip` is not on the allow list.*own call/, ['grep -n "hyper" tools/twbx.py | head -15; python3 --version; pip show tableauhyperapi']);
  await refused(root, /`awk` is not on the allow list/, ['grep -c x runs/r1/data/a.csv | awk \'{print $1}\'']);
  await refused(root, /No heredocs.*Write tool.*`python3 <path>`/, [
    "cat > x.py <<'EOF'\nimport json\nd = {\n  'a': 1\n}\nEOF",
    'python3 - <<EOF\nprint(1)\nEOF',
  ]);
  await refused(root, /No shell variables \(\$\{?R\}?\).*literal value.*run ID/, [
    'R=2026-12-21-001; node tools/x.js runs/$R/facts.json',
    'cat runs/${R}/facts.json',
  ]);
  await refused(root, /No shell variables \(\$URL\)/, ['npx tsx tools/perf.ts --run r1 --loop 01 --view-url "$URL"']);
  await refused(root, /No sed -i.*Edit tool/, ['sed -i "s/a/b/" runs/r1/app/src/app.js', 'sed -i.bak s/a/b/ f', 'sed --in-place s/a/b/ f', 'sed -ni p f']);
  await refused(root, /may only print/, ['sort -o out.txt in.txt', 'sort --output=out.txt in.txt', 'uniq in.txt out.txt']);
});

test('guard-bash: what the harness runs, and read-only pipelines, are let through', async () => {
  const root = repo();
  await allowed(root, [
    'npx tsx tools/run.ts phase END build 01; npx tsx tools/run.ts phase START critique 01',
    'git add runs/2026-12-21-001 && git commit -m "Run 2026-12-21-001: published"',
    'npx tsx tools/stats/save-stats.ts < /dev/null',
    'npx tsx tools/perf.ts --run 2026-12-21-001 --loop 01 --view-url "https://x.online.tableau.com/#/site/s/views/a/b" --click "Men"',
    'python3 tools/clean_csv.py inbox/data/a.csv --out runs/r1/data --name a --source "Kaggle; 5% sample"',
    "git commit -m 'costs $5 and $HOME stays literal in single quotes'",
    'grep -n "hyper" tools/twbx.py | head -15',
    'grep -c x runs/r1/data/a.csv | sort | uniq -c | tail -3',
    'cut -d, -f1 runs/r1/data/a.csv | sort -u | wc -l',
    'uniq -f 1 runs/r1/data/a.csv',
    'npx tsx tools/screenshot.ts --run r1 --loop 01 --view-url https://x/views/a 2>&1',
    'grep -n "a.*b" tools/run.ts',
    'echo done; date',
    'rm runs/.current',
    'python3 runs/r1/story/analysis/check.py',
    'sed -n 1,20p tools/run.ts', // not allowed, but left to the permission system
    'git -C .social pull',
  ]);
});

test('guard-bash: other sessions are left alone, the unattended build is checked from its start, and a bug lets the call through', async () => {
  const root = repo();
  await allowed(root, ['cd runs && ls'], { session_id: 'someone-else' });
  const [reason] = await ask(root, ['cd runs && ls'], { session_id: 'someone-else', env: { HARNESS_UNATTENDED: '1' } });
  assert.match(reason ?? '', /Don't cd/);
  fs.rmSync(path.join(root, '.claude', 'settings.json'));
  const [broken] = await ask(root, ['grep x a | awk 1']);
  assert.equal(broken, null, 'no settings: the hook fails open');
  const ran = await start(process.execPath, ['.claude/hooks/guard-bash.mjs'], { input: '{', env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
  assert.deepEqual([ran.status, ran.stdout, ran.stderr], [0, '', ''], 'unreadable input is let through');
});
