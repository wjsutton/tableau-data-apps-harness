import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { outline, pointAt } from '../tools/brief.ts';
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
    regressions: [],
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

test('brief.ts prints the app folder, its functions, the fixes pointed at lines, and the build log anchor', () => {
  const { repo } = run();
  const r = runTool('brief.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^Loop 02 of 0\d/);
  assert.match(r.stdout, /Publish as `Data App`/);
  assert.match(r.stdout, /App folder \(quote it\): "runs\/r1\/app\/My App\/Packages\/com\.x\/content"/);
  assert.match(r.stdout, /src\/app\.js, \d lines: prepare 1, gridBlock 3/);
  assert.doesNotMatch(r.stdout, /dataLayer/, 'generated files are left out');
  assert.match(r.stdout, /F1 medium: src\/app\.js:3 \(gridBlock\)\. The grid has no labels\.\n/);
  assert.match(r.stdout, /F2 low: index\.html:3 \(#h-grid\)/);
  assert.match(r.stdout, /F3 low: src\/styles\.css:2 \(\.notes\)/);
  assert.match(r.stdout, /Regressions: none\./);
  assert.match(r.stdout, /build-log\.md ends: "- published"/);
  assert.match(r.stdout, /Read next, all in one message: scratchpad\/notes\.md, style-guide\.md, critique-01\.json, loop-log\.md/);
});

test('brief.ts before the app is scaffolded, in a test run, and with a bad loop', () => {
  const repo = tmpDir('brief-');
  fs.mkdirSync(path.join(repo, 'runs', 'r2'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'runs', 'r2', 'test-mode'), '');
  const r = runTool('brief.ts', ['--run', 'r2', '--loop', '01'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Publish as `Data App test`/);
  assert.match(r.stdout, /App: not built yet/);
  assert.match(r.stdout, /build-log\.md: empty or missing/);
  assert.equal(runTool('brief.ts', ['--run', 'r2', '--loop', '1'], { cwd: repo }).status, 1);
});
