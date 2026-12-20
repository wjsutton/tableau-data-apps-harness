import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { install } from '../tools/data-layer.ts';
import { writeReport } from '../tools/lib/gate/report.ts';
import { appHash } from '../tools/lib/queries.ts';
import { tmpDir } from './helpers.ts';

const noHyper = spawnSync('python3', ['-c', 'import tableauhyperapi']).status ? 'python3 has no tableauhyperapi' : false;
const GOOD = 'tests/fixtures/data-gate/good';

/** The known-good app in a run that is in progress, packaged by Tableau's own script. */
function build() {
  const root = tmpDir('gate hooks-');
  const runDir = path.join(root, 'runs', 'r1');
  const app = path.join(runDir, 'app', 'Splits');
  const pkg = path.join(app, 'Packages', 'com.x');
  const content = path.join(pkg, 'content');
  fs.cpSync(path.join(GOOD, 'content'), content, { recursive: true });
  fs.copyFileSync(path.join(GOOD, 'data-profile.md'), path.join(runDir, 'data-profile.md'));
  install(content);
  fs.mkdirSync(path.join(pkg, 'extensions'));
  fs.writeFileSync(path.join(pkg, 'extensions', 'data-app.trex'), '<manifest/>');
  fs.writeFileSync(path.join(app, 'Splits.twb'), '<workbook/>');
  fs.writeFileSync(path.join(runDir, 'sessions.txt'), 'build-session\r\n');
  fs.writeFileSync(path.join(root, 'runs', '.current'), 'r1\n');
  const python = (...args: string[]) => {
    const r = spawnSync('python3', ['-B', '-X', 'utf8', ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  };
  const hook = (name: string, tool_input: object, session_id = 'build-session') =>
    spawnSync(process.execPath, [`.claude/hooks/${name}`], { input: JSON.stringify({ session_id, agent_id: 'sub1', tool_input }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8' });
  const twbx = path.join(runDir, 'splits.twbx');
  return {
    root, runDir, content, python,
    pack: () => python('vendor/tableau-data-app/scripts/package_twbx.py', app, twbx),
    save: (file: string, session?: string) => hook('data-gate-save.mjs', { file_path: file }, session),
    publish(file = twbx, session?: string) {
      const r = hook('guard-publish.mjs', { workbookFilePath: file }, session);
      assert.equal(r.status, 0, r.stderr);
      const out = r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
      return out && [out.permissionDecision, out.permissionDecisionReason];
    },
  };
}

test('saving a wrong query hands the issue to the agent; other files and other sessions are left alone', () => {
  const r = build();
  const queries = path.join(r.content, 'queries.json');
  fs.writeFileSync(queries, '{');
  const bad = r.save(queries);
  assert.equal(bad.status, 2, bad.stderr);
  assert.match(bad.stderr, /^FAIL tier=1 \(static\): 1 issue\n- queries\.json: it is not valid JSON/);
  assert.equal(r.save(path.join(r.content, 'src', 'app.js')).status, 2, "the app's JavaScript is checked too");
  assert.equal(r.save('runs/r1/app/Splits/Packages/com.x/content/queries.json').status, 2, 'a relative path');
  const reports = fs.readdirSync(path.join(r.runDir, 'gates')).length;
  for (const file of [path.join(r.runDir, 'style-guide.md'), path.join(r.content, 'src', 'styles.css'), path.join(r.root, 'tools', 'x.js'), path.join(r.runDir, 'tmp', 'loop-01', 'app', 'queries.json')]) {
    assert.deepEqual([r.save(file).status, r.save(file).stderr], [0, ''], file);
  }
  assert.equal(r.save(queries, 'someone-else').status, 0);
  fs.rmSync(path.join(r.root, 'runs', '.current'));
  assert.equal(r.save(queries).status, 0, 'no run in progress');
  assert.equal(fs.readdirSync(path.join(r.runDir, 'gates')).length, reports);
});

test("saving a good query says nothing; a Gate that can't run doesn't stop the agent", { skip: noHyper }, () => {
  const r = build();
  const queries = path.join(r.content, 'queries.json');
  const broken = r.save(queries); // no extract in data/ yet
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /\[data-gate\]/);
  fs.mkdirSync(path.join(r.runDir, 'data'));
  r.python('tools/make_tdsx.py', 'tests/fixtures/hyper-parity/splits.csv', path.join(r.runDir, 'data', 'splits.tdsx'));
  const good = r.save(queries);
  assert.deepEqual([good.status, good.stderr], [0, '']);
});

test('a build publishes only a .twbx that passed both Gates', () => {
  const r = build();
  r.pack();
  assert.deepEqual(r.publish()[0], 'deny');
  assert.match(r.publish()[1], /^Don't publish: the Data Gate hasn't passed the app in this \.twbx\. Run npx tsx tools\/data-gate\.ts --run r1/);
  writeReport(r.runDir, { gate: 'data', loop: '01', attempt: 1, trigger: 'run', at: '2026-12-19T10:00:00Z', app_hash: appHash(r.content), passed: true, tier: 4, issues: [], query_hashes: {}, engine: 'hyper', vds_queries: 0 });
  assert.match(r.publish()[1], /^Don't publish: the Accessibility Gate hasn't passed the app/);
  writeReport(r.runDir, { gate: 'a11y', loop: '01', attempt: 1, trigger: 'run', at: '2026-12-19T10:00:00Z', app_hash: appHash(r.content), interactions_hash: null, passed: true, issues: [], feedback: [], states: ['full'], not_reached: [], not_checked: [], reused: null });
  assert.equal(r.publish(), null);
  assert.equal(r.publish('runs/r1/splits.twbx'), null, 'a relative path');
  assert.equal(r.publish('')[0], 'deny');
  fs.appendFileSync(path.join(r.content, 'src', 'app.js'), '// one more thing');
  r.pack();
  assert.equal(r.publish()[0], 'deny');
  assert.equal(r.publish(undefined, 'someone-else'), null);
  fs.writeFileSync(path.join(r.runDir, 'gates', 'data-01-2.json'), '{'); // the check itself fails
  assert.match(r.publish()[1], /the check could not run/);
});

test('both hooks are registered', () => {
  const { hooks } = JSON.parse(fs.readFileSync('.claude/settings.json', 'utf8'));
  const command = (event: string, matcher: string) => hooks[event].find((h: any) => h.matcher === matcher)?.hooks[0].command;
  assert.match(command('PreToolUse', 'mcp__tableau__publish-workbook'), /guard-publish\.mjs/);
  assert.match(command('PreToolUse', 'Agent'), /guard-agents\.mjs/);
  assert.match(command('PostToolUse', 'Write|Edit'), /data-gate-save\.mjs/);
});

test('the Critic is told of a wrong format as it saves; its scores and other files are left alone', () => {
  const root = tmpDir('critique-');
  const dir = path.join(root, 'runs', 'r1');
  fs.mkdirSync(dir, { recursive: true });
  const save = (name: string, text: string) => {
    fs.writeFileSync(path.join(dir, name), text);
    return spawnSync(process.execPath, ['.claude/hooks/check-critique.mjs'], { input: JSON.stringify({ cwd: root, tool_input: { file_path: `runs/r1/${name}` } }), env: { ...process.env, CLAUDE_PROJECT_DIR: root }, encoding: 'utf8' });
  };
  const example = JSON.parse(fs.readFileSync('vendor/vizcritique-pro/examples/critique-02.json', 'utf8'));
  const good = JSON.stringify({ ...example, notes: `${example.notes ?? ''} Headline check: "Women fade less": holds for 152 of 152, true.` });
  assert.deepEqual([save('critique-02.json', good).status, save('critique-02.json', good).stderr], [0, '']);
  const bad = JSON.parse(good);
  bad.inputs.loop = 2; // the error that cost a round trip
  const said = save('critique-02.json', JSON.stringify(bad));
  assert.equal(said.status, 2);
  assert.match(said.stderr, /its format is wrong[^]*inputs\.loop/);
  assert.equal(save('critique-02.json', '{').status, 2);
  const unchecked = save('critique-02.json', JSON.stringify({ ...example, notes: 'Headline check: looks fine' }));
  assert.equal(unchecked.status, 2, 'a critique must say whether the headline is true');
  assert.match(unchecked.stderr, /no "Headline check:"/);
  assert.equal(save('handover-check.md', 'text').status, 0);
  assert.match(fs.readFileSync('.claude/agents/critic.md', 'utf8'), /PostToolUse:\s+- matcher: Write\s[^]*check-critique\.mjs/);
});

test('HARNESS_PROTECT refuses a publish over a live app or its data, under any spelling of the name', () => {
  const publish = (input: string, protect?: string) => {
    const { HARNESS_PROTECT: _, ...env } = process.env;
    return spawnSync(process.execPath, ['.claude/hooks/guard-names.mjs'], { input, env: protect === undefined ? env : { ...env, HARNESS_PROTECT: protect }, encoding: 'utf8' });
  };
  const named = (name?: string) => JSON.stringify({ tool_input: { name, overwrite: true } });
  const live = 'Data App; marathon-mile-splits data';
  for (const name of ['Data App', 'data app', '  Data  App ', 'Data\u00a0App', 'marathon-mile-splits data']) {
    const { status, stderr } = publish(named(name), live);
    assert.equal(status, 2, name);
    assert.match(stderr, /^Don't publish: .* is protected for this run\. Never replace these: "Data App", "marathon-mile-splits data"\./);
  }
  for (const input of [named(), named(''), '{']) assert.equal(publish(input, live).status, 2, 'no name that can be checked');
  for (const name of ['Data App v1.1.0 test', 'marathon-mile-splits v1.1.0 test data']) assert.deepEqual([publish(named(name), live).status, publish(named(name), live).stderr], [0, '']);
  for (const off of [undefined, '', ' ; ']) assert.equal(publish(named('Data App'), off).status, 0);
  const { hooks } = JSON.parse(fs.readFileSync('.claude/settings.json', 'utf8'));
  const both = hooks.PreToolUse.find((h: any) => /guard-names\.mjs/.test(h.hooks[0].command)).matcher.split('|');
  assert.deepEqual(both, ['mcp__tableau__publish-workbook', 'mcp__tableau__publish-datasource']);
});
