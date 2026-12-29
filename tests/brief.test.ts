import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { gaps, outline, pointAt } from '../tools/brief.ts';
import { runTool, tmpDir } from './helpers.ts';

test('outline lists top-level functions and arrow functions with their lines, not nested ones or calls', () => {
  const src = [
    "const $ = (id) => document.getElementById(id);",
    'function renderHist(rows) {',
    '    function inner() {}',
    '    const x = (a) => a;',
    '}',
    '  async function start() {',
    '  const grid = function () {};',
    'const COL = { a: 1 };',
    'renderHist(rows);',
  ].join('\n');
  assert.deepEqual(outline(src), [{ name: '$', line: 1 }, { name: 'renderHist', line: 2 }, { name: 'start', line: 6 }, { name: 'grid', line: 7 }]);
});

/** A run with an app, a critique of the loop before, and a build log. */
function run() {
  const repo = tmpDir('brief-');
  const runDir = path.join(repo, 'runs', 'r1');
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), '<html>\n<body>\n<h2 id="h-grid">Grid</h2>\n</body>\n</html>\n');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), 'function prepare() {}\n\nfunction gridBlock() {}\n');
  fs.writeFileSync(path.join(content, 'src', 'styles.css'), 'body { margin: 0; }\n.notes { width: 75ch; }\n');
  fs.writeFileSync(path.join(content, 'src', 'dataLayer.js'), 'function getData() {}\n');
  fs.writeFileSync(path.join(runDir, 'critique-01.json'), JSON.stringify({
    score: 80,
    fixes: [
      { id: 'F1', severity: 'medium', location: 'app/My App/Packages/com.x/content/src/app.js:gridBlock', issue: 'The grid has no labels. More words here.' },
      { id: 'F2', severity: 'low', location: 'index.html:#h-grid', issue: 'A topic, not a finding.' },
      { id: 'F3', severity: 'low', location: 'src/styles.css .notes', issue: 'Too wide.' },
    ],
    regressions: [{ description: 'The phone chart lost its labels', severity: 'medium' }],
  }));
  fs.writeFileSync(path.join(runDir, 'build-log.md'), '# Build log\n\n## Loop 01\n- published\n\n');
  return { repo, runDir, content };
}

test('pointAt turns a critique location into a file and line', () => {
  const { content } = run();
  assert.equal(pointAt('app/My App/Packages/com.x/content/src/app.js:gridBlock', content), 'src/app.js:3 (gridBlock)');
  assert.equal(pointAt('index.html:#h-grid', content), 'index.html:3 (#h-grid)');
  assert.equal(pointAt('app.js:12-20', content), 'src/app.js:12-20');
  assert.equal(pointAt('src/app.js:nowhere', content), 'src/app.js (nowhere: Grep for it)');
  assert.equal(pointAt('the whole page', content), 'the whole page');
});

test('a Svelte app: a location in story/ is found, by its path or its name alone, and what the harness makes is not listed', () => {
  const { repo, content } = run();
  const story = path.join(repo, 'runs', 'r1', 'app', 'My App', 'story');
  fs.mkdirSync(path.join(story, 'pictures'), { recursive: true });
  fs.writeFileSync(path.join(story, 'main.js'), 'mount();\n');
  fs.writeFileSync(path.join(story, 'Chart.svelte'), '<!-- marks -->\n<script>\n  const standsOut = (item) => item.hot;\n</script>\n<p class="note">a</p>\n<style>\n  .note { color: red; }\n</style>\n');
  fs.writeFileSync(path.join(story, 'pictures', 'Values.svelte'), '<script module>\n  export function placeValues() {}\n</script>\n');
  for (const f of ['kit.js', 'story.js', 'fonts.css']) fs.writeFileSync(path.join(content, 'src', f), 'function made() {}\n');
  assert.equal(pointAt('app/My App/story/Chart.svelte:standsOut', content), 'story/Chart.svelte:3 (standsOut)');
  assert.equal(pointAt('story/Chart.svelte .note', content), 'story/Chart.svelte:7 (.note)');
  assert.equal(pointAt('story/main.js', content), 'story/main.js');
  assert.equal(pointAt('Values.svelte:placeValues', content), 'story/pictures/Values.svelte:2 (placeValues)');
  assert.equal(pointAt('src/app.js:gridBlock', content), 'src/app.js:3 (gridBlock)', 'the built app still comes first');
  assert.equal(pointAt('story/Gone.svelte', content), 'story/Gone.svelte');
  const { stdout } = runTool('brief.ts', ['--run', 'r1', '--loop', '01'], { cwd: repo });
  assert.match(stdout, /Chart\.svelte, \d+ lines: standsOut 3/);
  assert.doesNotMatch(stdout, /made 1|fonts\.css/);
});

test('brief.ts prints the app folder, its functions, the fixes pointed at lines, and the build log anchor', () => {
  const { repo } = run();
  assert.match(runTool('brief.ts', ['--run', 'r1', '--loop', '01'], { cwd: repo }).stdout, /^Loop 01 of 0\d, a local loop: publish nothing[\s\S]*read harness\/first-build\.md before any app code/);
  fs.renameSync(path.join(repo, 'runs/r1/critique-01.json'), path.join(repo, 'runs/r1/critique-02.json')); // the first loops are local
  const r = runTool('brief.ts', ['--run', 'r1', '--loop', '03'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Loop 03 of 0\d/);
  assert.doesNotMatch(r.stdout, /first-build/, 'loop 01 only');
  assert.match(r.stdout, /Publish as `Data App`/);
  assert.match(r.stdout, /App folder \(quote it\): "runs\/r1\/app\/My App\/Packages\/com\.x\/content"/);
  assert.match(r.stdout, /src\/app\.js, \d lines: prepare 1, gridBlock 3/);
  assert.doesNotMatch(r.stdout, /dataLayer/, 'generated files are left out');
  assert.match(r.stdout, /F1 medium: src\/app\.js:3 \(gridBlock\)\. The grid has no labels\.\n/);
  assert.match(r.stdout, /F2 low: index\.html:3 \(#h-grid\)/);
  assert.match(r.stdout, /F3 low: src\/styles\.css:2 \(\.notes\)/);
  assert.match(r.stdout, /Regressions:\n  medium: The phone chart lost its labels\n/);
  assert.match(r.stdout, /build-log\.md ends: "- published"/);
  assert.match(r.stdout, /Read next, all in one message: scratchpad\/notes\.md, style-guide\.md, critique-02\.json, loop-log\.md/);
});

test('brief.ts marks a fix open for a second loop, and sends the Builder to the fix plan', () => {
  const { repo, runDir } = run();
  fs.copyFileSync(path.join(runDir, 'critique-01.json'), path.join(runDir, 'critique-02.json'));
  const first = JSON.parse(fs.readFileSync(path.join(runDir, 'critique-01.json'), 'utf8'));
  fs.writeFileSync(path.join(runDir, 'critique-01.json'), JSON.stringify({ ...first, fixes: first.fixes.slice(0, 1) }));
  fs.writeFileSync(path.join(runDir, 'fix-plan-02.md'), '## grid\nFixes: F1 (Repeat), F2\n');
  const { stdout } = runTool('brief.ts', ['--run', 'r1', '--loop', '03'], { cwd: repo });
  assert.match(stdout, /F1 medium: .*REPEAT/);
  assert.doesNotMatch(stdout, /F2 low: .*REPEAT/);
  assert.match(stdout, /Work from fix-plan-02\.md[\s\S]*fix-plan-02\.md, critique-02\.json/);
  assert.doesNotMatch(stdout, /Live smoke/);
  assert.match(runTool('brief.ts', ['--run', 'r1', '--loop', '01'], { cwd: repo }).stdout, /Live smoke this loop/);
});

test('brief.ts gives every place of a folded fix, keeps its Repeat, and puts a shared cause first', () => {
  const { repo, runDir } = run();
  const fixes = [{ id: 'F9', severity: 'low', location: 'index.html:#h-grid', issue: 'No key.', also: [{ id: 'F1', severity: 'low', location: 'src/styles.css .notes' }] }];
  fs.writeFileSync(path.join(runDir, 'critique-02.json'), JSON.stringify({ score: 80, fixes, domains: [{ domain_id: 3, domain_name: 'Chart Usage', score: 8, ten_looks_like: 'one route at a glance' }] }));
  fs.writeFileSync(path.join(runDir, 'fix-plan-02.md'), '## whole piece\nFixes: F9\nShared cause: one mark, two meanings\n');
  const { stdout } = runTool('brief.ts', ['--run', 'r1', '--loop', '03'], { cwd: repo });
  assert.match(stdout, /F9 low: index\.html:3 \(#h-grid\)\. No key\. The same fault: F1 at src\/styles\.css:2 \(\.notes\)\. REPEAT/);
  assert.match(stdout, /Work from fix-plan-02\.md: `whole piece` first, then beat by beat/);
  assert.match(stdout, /Chart Usage 8, 3\.6 points left\. A 10: one route at a glance/);
});

test('gaps lists each domain below 10 by the points left in it, with what a 10 is', () => {
  const d = (domain_id: number, domain_name: string, score: number | string) => ({ domain_id, domain_name, score, ten_looks_like: `ten for ${domain_name}` });
  assert.deepEqual(gaps([d(1, 'Audience', 8), d(3, 'Chart', 8), d(4, 'Layout', 10), d(7, 'Interaction', 'unscanned')]), ['  Chart 8, 3.6 points left. A 10: ten for Chart', '  Audience 8, 2.4 points left. A 10: ten for Audience']);
});

test('brief.ts before the app is scaffolded, in a test run, and with a bad loop', () => {
  const repo = tmpDir('brief-');
  fs.mkdirSync(path.join(repo, 'runs', 'r2'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', 'r2', 'test-mode'), '');
  const r = runTool('brief.ts', ['--run', 'r2', '--loop', '03'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Publish as `Data App test`/);
  assert.match(r.stdout, /App: not built yet/);
  assert.match(r.stdout, /build-log\.md: empty or missing/);
  assert.equal(runTool('brief.ts', ['--run', 'r2', '--loop', '1'], { cwd: repo }).status, 1);
});

test('after a loop that left no critique, the Builder still gets the fixes of the one before', () => {
  const { repo, runDir } = run();
  fs.writeFileSync(path.join(runDir, 'art-01.json'), JSON.stringify({ verdict: 'lift', biggest_move: { what: 'Draw the tide' } }));
  const { stdout } = runTool('brief.ts', ['--run', 'r1', '--loop', '03'], { cwd: repo });
  assert.match(stdout, /Loop 02 ended without a critique, so what follows is loop 01's/);
  assert.match(stdout, /The one move: Draw the tide[^]*critique-01\.json, score 80[^]*F1 medium/);
  assert.doesNotMatch(stdout, /REPEAT/, 'nobody has tried them yet');
  assert.match(stdout, /Keep the last one for the readers' repairs/);
});
