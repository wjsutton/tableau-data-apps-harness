import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildStart, unhumanized } from '../tools/humanized.ts';
import { appWords, jsStrings } from '../tools/lib/app-words.ts';
import { staleNotes, unfinished } from '../tools/tested-check.ts';
import { runTool, tmpDir } from './helpers.ts';

test('jsStrings reads every string literal, and nothing inside comments or regexes', () => {
  const src = [
    "// 'a comment' is not a string",
    "const a = 'one two', b = \"three \\\"four\\\"\";",
    '/* "nor is this" */',
    "const re = /['’]s/g, half = x / 2 / y;",
    "el.innerHTML = `<p>${n} ran faster${top ? ' and the top four' : ''}.</p>`;",
    'const o = { k: `x ${ {a: 1}.a } y` };',
  ].join('\n');
  assert.deepEqual(jsStrings(src), ['one two', 'three "four"', ' and the top four', '', '<p># ran faster#.</p>', 'x # y']);
});

/** An app with words in its page and its code, and a file of each kind that must not count. */
function app() {
  const runDir = path.join(tmpDir('humanized-'), 'runs', 'r1');
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(path.join(content, 'src'), { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), '<html><head><title>Mile by Mile</title><style>a b { c: d }</style></head><body><button aria-label="Pick a runner">Go</button><p>Most runners slowed down.</p><script>var x = "not this";</script></body></html>');
  fs.writeFileSync(path.join(content, 'src', 'app.js'), "$('lead').textContent = `${n} of the field slowed`; el.classList.add('dots-men'); label = 'Men';");
  fs.writeFileSync(path.join(content, 'src', 'queries.js'), "const q = 'made from queries json';");
  fs.writeFileSync(path.join(content, 'src', 'tableau.extensions.1.latest.min.js'), "var t = 'Tableau own words';");
  return { runDir, js: path.join(content, 'src', 'app.js') };
}

test('appWords lists what the reader sees: page text, labels, and code strings of two words or more', () => {
  assert.deepEqual(appWords(path.dirname(app().js).replace(/[\\/]src$/, '')), ['# of the field slowed', 'Mile by Mile', 'Most runners slowed down.', 'Pick a runner']);
});

test('humanized.ts records a pass; a word changed after it fails the loop until it is recorded again', () => {
  const { runDir, js } = app();
  const repo = path.resolve(runDir, '..', '..');
  fs.writeFileSync(path.join(runDir, 'phases.log'), '2026-01-01T00:00:00Z START build 01\n2026-01-01T01:00:00Z START build 02\n');
  const saveLoop = () => fs.cpSync(path.join(runDir, 'app'), path.join(runDir, 'tmp', 'loop-02', 'app'), { recursive: true });
  saveLoop();
  assert.match(unhumanized(runDir, '02')!, /no humanizer pass was recorded in loop 02/);

  const r = runTool('humanized.ts', ['--run', 'r1'], { cwd: repo });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /over 4 lines .* tmp\/loop-02\/humanized\.json/, 'the last build loop in phases.log');
  assert.equal(unhumanized(runDir, '02'), null);

  fs.writeFileSync(js, "$('lead').textContent = `${n} of the field slowed`; el.classList.add('dots-women'); label = 'Women';");
  saveLoop();
  assert.equal(unhumanized(runDir, '02'), null, 'a class name or a one-word label is not a change of words');
  fs.writeFileSync(js, "$('lead').textContent = `Nearly all of the ${n} runners slowed`;");
  saveLoop();
  assert.match(unhumanized(runDir, '02')!, /changed after the last humanizer pass .* 1 line\(s\) it never saw, such as "Nearly all of the # runners slowed"/);
  assert.equal(runTool('humanized.ts', ['--run', 'r1', '--loop', '02'], { cwd: repo }).status, 0);
  assert.equal(unhumanized(runDir, '02'), null);
  assert.equal(runTool('humanized.ts', ['--run', 'r1', '--loop', '2'], { cwd: repo }).status, 1);
});

test('notes.md must change after the loop starts: the next loop\'s Builder knows nothing else', () => {
  const runDir = tmpDir('notes-');
  assert.match(staleNotes(runDir, '01')!, /no START build 01/);
  fs.writeFileSync(path.join(runDir, 'phases.log'), '2026-01-01T00:00:00Z START build 01\n2026-01-01T00:30:00Z END build 01\n');
  assert.deepEqual(buildStart(runDir), { loop: '01', at: new Date('2026-01-01T00:00:00Z') });
  assert.match(staleNotes(runDir, '01')!, /notes\.md is missing/);
  const notes = path.join(runDir, 'scratchpad', 'notes.md');
  fs.mkdirSync(path.dirname(notes));
  fs.writeFileSync(notes, '# Notes\n');
  fs.utimesSync(notes, new Date('2025-12-31T23:59:00Z'), new Date('2025-12-31T23:59:00Z'));
  assert.match(staleNotes(runDir, '01')!, /last changed at 2025-12-31T23:59:00Z, before build 01 started \(2026-01-01T00:00:00Z\)/);
  fs.utimesSync(notes, new Date(), new Date());
  assert.equal(staleNotes(runDir, '01'), null);
});

const REAL = 'runs/2026-12-21-001-marathon-mile-splits';
test('the 21 Dec marathon run would have been sent back every loop: notes from the design only, no humanizer pass', { skip: !fs.existsSync(path.join(REAL, 'phases.log')) && 'that run folder is not on this computer' }, () => {
  for (const loop of ['01', '02', '03']) {
    assert.match(staleNotes(REAL, loop)!, new RegExp(`before build ${loop} started`), loop);
    assert.match(unhumanized(REAL, loop)!, /no humanizer pass was recorded/, loop);
    assert.equal(unfinished(REAL, loop).length, 2);
  }
});

test('the Builder is told to record its humanizer pass and check its palette, and is a new agent each loop', () => {
  const builder = fs.readFileSync('.claude/agents/builder.md', 'utf8');
  for (const tool of ['tools/humanized.ts --run <run-id>', 'tools/palette-check.ts --run <run-id>']) assert.ok(builder.includes(tool), tool);
  const coordinator = fs.readFileSync('.claude/commands/data-app.md', 'utf8');
  assert.doesNotMatch(coordinator, /continue the \*\*same\*\* Builder/);
  assert.match(coordinator, /tested-check\.ts[\s\S]*exits 2/);
});
