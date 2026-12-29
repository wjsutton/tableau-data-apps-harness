import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { craftCheck, craftLine, CraftAudit, main } from '../tools/craft-check.ts';
import { contentDir } from '../tools/local-app.ts';
import type { Shot } from '../tools/screenshot.ts';
import { makeTdsx, noHyper, tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();

/** A run folder whose app is this HTML. */
function run(html: string, runDir = tmpDir('craft-')) {
  const content = path.join(runDir, 'app', 'My App', 'Packages', 'com.x', 'content');
  fs.mkdirSync(content, { recursive: true });
  fs.writeFileSync(path.join(content, 'index.html'), `<!doctype html><html lang="en" data-app-state="ready"><title>T</title><body style="margin:0;font:16px Arial">${html}`);
  return runDir;
}
async function check(html: string, shots: Shot[] = []) {
  const runDir = run(html);
  return craftCheck({ browser: browser(), content: contentDir(runDir), query: async () => ({ data: [] }), outDir: path.join(runDir, 'tmp', 'craft'), settleMs: 0 }, shots);
}
const svg = (inside: string, attrs = 'width="300" height="200"') => `<svg ${attrs}>${inside}</svg>`;
const dots = (step: number) => svg(Array.from({ length: 8 }, (_, i) => `<circle class="dot" r="8" cx="${20 + i * step}" cy="50"/>`).join(''));
const panels = (last: string) => `<div style="display:flex">${['height:380px;background:#36c', last].map((s) => `<div style="border:1px solid #333;width:160px;height:400px"><div style="${s}"></div></div>`).join('')}</div>`;
const sticky = (background: string) => `<div style="position:sticky;top:0;${background}"><b>Always on the screen</b></div>${'<p style="margin:0">Words that pass under it as the page scrolls</p>'.repeat(150)}`;
const jump = (hidden: string) => `<button onclick="document.getElementById('r').style.cssText='height:40px'">Japan</button><div id="r" style="height:40px;${hidden}">Reset</div><h2>Below</h2>`;

/** A story of two beats with a chart pinned beside it. Reaching the second runs `turn`. */
const story = (stage: string, turn = '') => `<h1>Ferries</h1><section class="kit-story" data-form="scroll" style="display:flex"><div class="kit-stage" style="position:sticky;top:0;width:500px;height:600px;background:#fff">${stage}</div><div>${['one', 'two'].map((s) => `<div class="kit-step" data-step="${s}" style="height:1200px"><div class="kit-step-words"><h2>Beat ${s}</h2></div></div>`).join('')}</div></section>
  <script>const steps = [...document.querySelectorAll('.kit-step')]; let on; addEventListener('scroll', () => { const s = steps.findLast((x) => x.getBoundingClientRect().top < innerHeight * 0.6); if (s && s !== on) { on?.classList.remove('on'); (on = s).classList.add('on'); if (s.dataset.step === 'two') { ${turn} } } });</script>`;
const tips = (at: string) => story(`<div class="kit-stage-head">Which boats sail in winter</div><div class="kit-tip" style="position:absolute;display:none;width:300px;height:60px;background:#fff;${at}">MV Hebrides</div>${[100, 200, 300].map((x) => `<i tabindex="0" role="img" aria-label="Boat" style="position:absolute;left:${x}px;top:300px;width:20px;height:20px;background:#36c"></i>`).join('')}
  <script>for (const b of document.querySelectorAll('.kit-stage i')) { b.onpointerenter = () => (document.querySelector('.kit-tip').style.display = 'block'); b.onpointerleave = () => (document.querySelector('.kit-tip').style.display = 'none'); }</script>`);

const beside = (attrs: string) => `<text x="100" y="50" text-anchor="end">Red Funnel</text><text x="104" y="50" ${attrs}>Wightlink</text>`;

// Each rule: what sets it off, and the nearest thing that must not.
const CASES: [rule: string, name: string, bad: string, good: string][] = [
  ['text-overlap', 'text on text', svg('<text x="10" y="50">Bramble Bush</text><text x="40" y="54">Fairway</text>'), svg('<text x="10" y="50">Bramble Bush</text><text x="10" y="80">Fairway</text>')],
  ['text-overlap', 'a line through a word, but not a gridline behind it', svg('<text x="50" y="50">Bramble Bush 75</text><line x1="80" y1="0" x2="95" y2="100" stroke="#000"/>'), svg('<line x1="0" y1="45" x2="300" y2="45" stroke="#ccc"/><text x="50" y="50">Bramble Bush 75</text>')],
  ['label-crowd', 'names that read as one, but not a name and its value', svg(beside('')), svg(beside('class="value"'))],
  ['tip-cover', 'a tip over the heading, and one beside its mark', tips('top:0;left:0'), tips('top:400px;left:0')],
  ['text-clipped', 'the edge of the svg', svg('<text x="250" y="50">Northern America</text>'), svg('<text x="290" y="50" text-anchor="end">Northern America</text>')],
  ['text-clipped', 'the border of a panel, but not words for screen readers', '<div style="border:1px solid;width:100px;white-space:nowrap">Northern America 3.3%</div>', '<div style="border:1px solid;width:100px">World<span style="position:absolute;width:1px;height:1px;overflow:hidden">for screen readers only</span></div>'],
  ['font-floor', 'svg text as it is scaled', svg('<text x="20" y="50" font-size="14">Tanglewood</text>', 'viewBox="0 0 600 400" width="300" height="200"'), svg('<text x="20" y="50" font-size="14">Tanglewood</text>')],
  ['orphan-word', 'a heading', '<h2>The swans cost the most in the whole<br>song</h2>', '<h2>The swans cost the most<br>in the whole song</h2>'],
  ['mark-overlap', 'dots', dots(6), dots(20)],
  ['first-screen', 'a chart', `<h1>Swans</h1><div style="height:1200px"></div>${dots(20)}`, `<h1>Swans</h1>${dots(20)}`],
  ['dead-space', 'panels side by side', panels('height:200px;background:#36c'), panels('height:370px;background:#36c')],
  ['repeat-number', 'said three times, but not a year', '<h1>Now</h1><p>808 million</p><p>It is 808 million</p><p>Yes, 808 million</p>', '<h1>Now</h1><p>In 2019</p><p>Since 2019</p><p>By 2019</p>'],
  ['sticky-cover', 'a bar with no background', sticky(''), sticky('background:#fff')],
  ['state-jump', 'a control', jump('display:none'), jump('visibility:hidden')],
  ['invisible-toggle', 'a summary', '<details><summary style="display:flex">Table of every year</summary>x</details>', '<details><summary>Table of every year</summary>x</details>'],
];
test('each rule finds its fault, and leaves the nearest good thing alone', async (t) => {
  for (const [rule, name, bad, good] of CASES) await t.test(`${rule}: ${name}`, async () => {
    const [b, g] = await Promise.all([check(bad), check(good)]);
    const of = (a: CraftAudit) => a.findings.filter((f) => f.rule === rule);
    assert.equal(of(b).length, 1, JSON.stringify(b.findings));
    assert.deepEqual(of(g), []);
  });
});

test('a fault on a later beat is found there, on both devices', async () => {
  const words = '<text x="10" y="50">Red Funnel</text><text x="40" y="54">Wightlink</text>';
  const { findings } = await check(story('<svg width="300" height="200"></svg>', `document.querySelector('.kit-stage svg').innerHTML = '${words}'`));
  const [f] = findings.filter((x) => x.rule === 'text-overlap');
  assert.deepEqual([[...f.viewports].sort(), f.instances[0].states.includes('beat two')], [['desktop', 'phone'], true], JSON.stringify(findings));
});

test('controls are counted, and a set of buttons for one choice is one group', async () => {
  const { controls } = await check('<div role="group"><button>A</button><button>B</button></div><select><option>C</option></select><button hidden>D</button>');
  assert.deepEqual(controls.desktop, { total: 3, groups: 2, early: 2 });
});

test('a fault that only a state shows is found there, at both widths, and a state out of reach is named', async () => {
  const shots: Shot[] = [{ name: 'small', steps: [{ click: 'Shrink' }], expect: [{ text: 'never there' }] }, { name: 'gone', steps: [{ click: 'No such button' }] }];
  const audit = await check(`<h1>Swans</h1><button aria-controls="p" onclick="document.getElementById('p').style.fontSize='9px'">Shrink</button><p id="p">Words</p>`, shots);
  assert.deepEqual(audit.findings.map((f) => [f.rule, f.instances[0].states]), [['font-floor', ['small', 'small at 382px']]]);
  assert.deepEqual(audit.notReached, ['gone']);
});

test('one line lists every instance, with the worst measurement of its states', () => {
  const audit = new CraftAudit();
  const small = (text: string, measured: string, size: number) => ({ rule: 'font-floor', selector: 'text.name in div#net', text, measured, size });
  audit.add([small('Fairway', '11.0px as drawn', 1), small('Tanglewood', '10.0px as drawn', 2)], 'desktop', 'full');
  audit.add([small('Fairway', '10.0px as drawn', 2)], 'phone', 'phone');
  assert.equal(audit.findings.length, 1);
  assert.match(craftLine(audit.findings[0]), /^- font-floor \[desktop and phone; full, phone\] 2 instances: text\.name in div#net "Fairway", "Tanglewood": 10\.0px as drawn\. Draw it at 12px/);
});

test('the command writes craft.json, and exits 3 with findings and 0 without', { skip: noHyper() }, async () => {
  const root = tmpDir('craft-');
  for (const [id, size, code] of [['bad', 9, 3], ['good', 16, 0]] as const) {
    const runDir = run(`<h1>Swans</h1><p style="font-size:${size}px">Words</p>`, path.join(root, 'runs', id));
    makeTdsx(path.join(runDir, 'data', 'splits.tdsx'));
    const said: string[] = [];
    assert.equal(await main(['--run', id], { root, say: (m) => said.push(m) }), code, said.join('\n'));
    assert.equal(JSON.parse(fs.readFileSync(path.join(runDir, 'tmp', 'craft.json'), 'utf8')).findings.length, code ? 1 : 0);
  }
});
