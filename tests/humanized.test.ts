import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildStart, unhumanized } from '../tools/humanized.ts';
import { appWords, jsStrings, splitMarkup } from '../tools/lib/app-words.ts';
import { staleNotes, tellsHistory, unproven } from '../tools/tested-check.ts';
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

test('splitMarkup pairs the braces, so a title written as a template keeps its words', () => {
  const { plain, strings } = splitMarkup('<Panel title={`${ranked[0].name} leads the ${rows.length} items`} says={{ a: "one } two" }}>{#if x}Seen here{:else}{@render mark("not seen")}{/if} at the end</Panel>');
  assert.deepEqual(strings, ['# leads the # items', 'one } two', 'not seen']);
  assert.equal(plain, '<Panel title=# says=#>#Seen here### at the end</Panel>');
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

test('the Builder is told to record its humanizer pass and check its palette, and is a new agent each loop', () => {
  const builder = fs.readFileSync('.claude/agents/builder.md', 'utf8');
  for (const tool of ['tools/humanized.ts --run <run-id>', 'tools/palette-check.ts --run <run-id>']) assert.ok(builder.includes(tool), tool);
  const coordinator = fs.readFileSync('.claude/commands/data-app.md', 'utf8');
  assert.doesNotMatch(coordinator, /continue the \*\*same\*\* Builder/);
  assert.match(coordinator, /tested-check\.ts[\s\S]*exits 2/);
});

test('unproven wants a row for every fix, and this loop\'s desktop and phone pictures for each one called fixed', () => {
  const dir = tmpDir('unproven-');
  const write = (f: string, text: string) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  assert.equal(unproven(dir, '01'), null, 'no critique yet');
  write('critique-01.json', JSON.stringify({ fixes: [{ id: 'F1' }, { id: 'F2' }] }));
  assert.match(unproven(dir, '02')!, /F1 has no row; F2 has no row/);
  write('tmp/style/desktop-01-a.png', 'x');
  write('fixes-02.md', '| F1 | fixed | tmp/style/desktop-01-a.png | names show |\n| F2 | left | | |\n');
  assert.match(unproven(dir, '02')!, /F1 is fixed with no phone picture; F2 is left with no reason/);
  write('tmp/style/phone-01-a.png', 'x');
  write('fixes-02.md', '| F1 | fixed | tmp/style/desktop-01-a.png tmp/style/phone-01-a.png | names show |\n| F2 | left | | not in the data |\n');
  assert.equal(unproven(dir, '02'), null);
  assert.match(unproven(dir, '03')!, /fixes-03\.md doesn't prove every fix in critique-01\.json/, 'loop 02 failed and left no critique');
  write('phases.log', '2099-01-01T00:00:00Z START build 02\n');
  assert.match(unproven(dir, '02')!, /isn't a picture from this loop/);
});

test('style-guide.md goes to blind Critics, so it may not tell how the piece got there', () => {
  const dir = tmpDir('guide-');
  const told = (guide: string) => { fs.writeFileSync(path.join(dir, 'style-guide.md'), guide); return tellsHistory(dir); };
  assert.equal(tellsHistory(dir), null, 'no guide');
  for (const guide of ['Loop 02 made the tide line thicker', 'The key moved, as critique-01 asked', 'both Critics liked the reservoir', 'art-02 cut the second heading', 'Critic b read the ferry as a bridge'])
    assert.match(told(guide)!, /Critics read it blind/, guide);
  for (const guide of ['Blue is the ferry (F2 in facts.json).', "Critics' scores run along the bottom", 'Two critics wrote about the library', 'A loop of the island takes 40 minutes', 'Loops: the canal has 12 of them'])
    assert.equal(told(guide), null, guide);
});
