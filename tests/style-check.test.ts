import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { exceptions, judge, judgeFiles, judgeStory, main, moved, RULE_NAMES, untidy } from '../tools/style-check.ts';
import { decodePage, isPublic } from '../tools/check-quotes.ts';
import { onPage, quoteProblems, shownProblems, type Quote } from '../tools/lib/quotes.ts';
import { NAME_SHIM } from '../tools/lib/embed-session.ts';
import { readStyle } from '../tools/lib/style-page.ts';
import { checkStory } from '../tools/check-facts.ts';
import { makeTdsx, noHyper, runTool, tmpDir, useBrowser } from './helpers.ts';

const browser = useBrowser();
const WORDS = (n: number) => Array.from({ length: n }, (_, i) => `word${String.fromCharCode(97 + (i % 26))}`).join(' ');
const dots = (attrs: string) => `<svg width="300" height="200">${[40, 90, 140].map((x) => `<circle cx="${x}" cy="60" r="9" ${attrs}/>`).join('')}</svg>`;
const GOLD = 'fill="#f0b443"', HOLLOW = 'fill="none" stroke="#f0b443" stroke-width="3"';
const swatch = (style: string) => `<div class="k"><i style="display:inline-block;width:14px;height:14px;box-sizing:border-box;${style}"></i> directed</div>`;

const ramp = (ends: string) => `<div class="kit-ramp" data-scale="tide"><i style="display:inline-block;width:100px;height:12px;background:linear-gradient(#cde,#036)"></i>${ends}</div>`;
const tide = `<svg width="300" height="200"><g data-scale="tide">${['#9fc5f0', '#5e9be0', '#2f74c8', '#0f4f9c', '#c2391f', '#8a1f0f'].map((c, i) => `<rect x="${i * 40}" y="40" width="30" height="30" fill="${c}"/>`).join('')}</g></svg>`;
const svgText = (turn: string) => `<svg width="300" height="200"><g transform="${turn}"><text x="100" y="100">Newcastle upon Tyne</text></g></svg>`;

async function look(body: string) {
  const page = await browser().newPage({ viewport: { width: 1440, height: 900 } });
  await page.setContent(`<!doctype html><html><body style="margin:20px;background:#fbf7ef;font:19px/1.5 Georgia"><h1 style="font-size:60px">Swans cost the most</h1>${body}`);
  await page.evaluate(NAME_SHIM);
  const s = await page.evaluate(readStyle);
  await page.close();
  return s;
}
const broken = async (body: string) => judge(await look(body), 'desktop').map((b) => b.rule);

const STORY = (form: string) => `<section class="kit-story" id="story" data-form="${form}"><div class="kit-step">Beat</div></section>`;
const BEATS = (first: number) => `<section class="kit-story" id="story" data-form="scroll"><div class="kit-step" style="height:${first}px">Beat</div><div class="kit-step">Beat</div></section>`;
const CUE = '<a href="#story">Scroll to begin</a>';
const FACING = (way: string, left: number) => `<div data-faces="${way}"><img alt="A swan" style="position:absolute;left:${left}px;top:300px;width:200px;height:200px"></div>`;
const TITLE = (rest: string, height = 900) => `<header class="kit-title" style="height:${height}px"><h1>Swans</h1><p class="kit-hook">One bird costs more than the other eleven days.</p><div class="kit-title-picture"><svg width="300" height="200"></svg></div>${rest}</header>`;

test('quote: on the page, a quote says what its source says, or it is sent back', async () => {
  const q: Quote = { id: 'V1', words: "It's only a swan, isn't it?", speaker: 'Ada Lane', kind: 'said', credit: 'Ada Lane to the Gazette, 1999', url: 'https://gazette.example/swan', opened: true, answers: 'why swans' };
  const page = async (html: string) => { const s = await look(html); return shownProblems(s.quotes, s.looseQuotes, [q], 3); };
  const fig = (id: string, words: string, credit = q.credit) => `<figure class="kit-quote" data-quote="${id}"><blockquote>${words}</blockquote><figcaption>${credit}</figcaption></figure>`;
  assert.deepEqual(await page(fig('V1', '“It’s only a swan, isn’t it?”')), [], 'curly marks are the same words');
  assert.match((await page(fig('V1', "It's just a swan, isn't it?"))).join(), /but the source has/);
  assert.match((await page(fig('V1', q.words, 'Ada Lane'))).join(), /is credited/);
  assert.match((await page(fig('V7', 'Swans!') + '<blockquote>Geese!</blockquote>')).join(), /Geese[^]*V7[^]*isn't in quotes\.json/);
  assert.deepEqual(quoteProblems([q], 14), []);
  const wrong = (more: Partial<Quote>) => quoteProblems([{ ...q, ...more }], 14).join();
  assert.match(wrong({ url: 'https://www.brainyquote.com/x' }), /list of quotes/);
  assert.match(wrong({ opened: false }), /page you opened/);
  assert.match(wrong({ kind: 'role' }), /starts "As/);
  assert.match(wrong({ words: WORDS(15) }), /15 words, over 14/);
  assert.throws(() => exceptions('Style exception: quote: it reads better this way'), /nobody may be quoted wrongly/);
});

test('quotes.json: no file means no quotes, a broken one stops the check', () => {
  const repo = tmpDir('quotes-');
  const dir = path.join(repo, 'runs', 'r1');
  fs.mkdirSync(dir, { recursive: true });
  const check = () => runTool('check-quotes.ts', ['--run', 'r1'], { cwd: repo });
  assert.deepEqual([check().status, checkStory(dir, []).some((i) => i.includes('quotes.json'))], [0, false]);
  for (const [text, why] of [['{"quotes": [{"words": "a "b" c"}]}', /quotes\.json isn't valid JSON/], ['{"quote": []}', /quotes\.json has no "quotes" list/]] as const) {
    fs.writeFileSync(path.join(dir, 'quotes.json'), text);
    const r = check();
    assert.equal(r.status, 1);
    assert.match(r.stderr, why);
    assert.match(checkStory(dir, []).join('\n'), why);
  }
});

test('check-quotes: a dash, an ellipsis or an old encoding does not lose a true quote', () => {
  for (const dash of ['&mdash;', '&#8212;', '\u2014', '\u2013', '-']) assert.ok(onPage(`<p>I tried ${dash} and failed&hellip;</p>`, 'I tried \u2014 and failed\u2026'), dash);
  assert.ok(onPage('<p>The caf&eacute; in Troms&oslash; &amp; &Aring;lesund was full</p>', 'The café in Tromsø & Ålesund was full'));
  assert.ok(onPage('<p>The cafe\u0301 was full</p>', 'The café was full'), 'an accent written apart from its letter');
  assert.ok(!onPage('<p>The cafe was full</p>', 'The café was full'));
  assert.ok(!onPage('<p>I tried and failed</p>', 'I tried \u2014 and failed'));
  const old = (head: string) => new Uint8Array(Buffer.concat([Buffer.from(`${head}<p>I don`), Buffer.from([0x92]), Buffer.from('t swim</p>')]));
  const reads = (bytes: Uint8Array, type: string | null) => onPage(decodePage(bytes, type), 'I don\u2019t swim');
  assert.ok(reads(old(''), 'text/html; charset=windows-1252'), 'from the header');
  assert.ok(reads(old('<meta charset="iso-8859-1">'), 'text/html'), 'from the page');
  assert.ok(reads(new Uint8Array(Buffer.from('<p>I don\u2019t swim</p>')), null), 'UTF-8 when nothing says');
  assert.ok(reads(new Uint8Array(Buffer.from('<p>I don\u2019t swim</p>')), 'text/html; charset=nonsense'));
});

test('check-quotes: exact words on the page, whatever the markup, and only public pages', () => {
  const html = '<script>"Swans are free"</script><p>She said, &ldquo;It&#8217;s <em>only</em> a swan,\n isn&rsquo;t it?&rdquo;</p>';
  assert.deepEqual(["It's only a swan, isn't it?", 'It is only a swan', 'Swans are free'].map((w) => onPage(html, w)), [true, false, false]);
  assert.deepEqual(['https://gazette.example/a', 'http://gazette.example/a', 'https://127.0.0.1/a', 'https://localhost/a', 'https://nas.local/a', 'https://a.example:8443/', 'file:///c:/x'].map(isPublic), [true, false, false, false, false, false, false]);
});

const DESCRIBED = (words: string, dropped = 0) => `<section class="kit-story"><svg width="300" height="200" aria-describedby="d" data-kit-dropped="${dropped}"></svg><p id="d" class="kit-sr" style="position:absolute;width:1px;height:1px">${words}</p></section>`;
// Each rule: what sets it off, and the nearest thing that must not.
const CASES: [rule: string, name: string, bad: string, good: string][] = [
  ['read-size', 'a paragraph, but not a note', `<p style="font-size:13px">${WORDS(8)}</p>`, `<p class="kit-note" style="font-size:13px">${WORDS(8)}</p><p>${WORDS(8)}</p>`],
  ['line-height', 'a paragraph of two lines, but not of one', `<p style="width:300px;line-height:1.1">${WORDS(20)}</p>`, `<p style="line-height:1.1">${WORDS(8)}</p>`],
  ['measure', 'a wide column', `<p style="width:900px">${WORDS(30)}</p>`, `<p style="width:640px">${WORDS(30)}</p>`],
  ['paragraph-words', 'a long paragraph', `<p style="width:640px">${WORDS(50)}</p>`, `<p style="width:640px">${WORDS(35)}</p>`],
  ['beat-words', 'many short paragraphs', `<p style="width:640px">${WORDS(40)}</p>`.repeat(2), `<p style="width:640px">${WORDS(30)}</p>`.repeat(2)],
  ['families', 'a fourth face', ['Arial', 'Verdana', 'Courier'].map((f) => `<div style="font-family:${f}">Words</div>`).join(''), ['Arial', 'Verdana'].map((f) => `<div style="font-family:${f}">Words</div>`).join('')],
  ['heading-words', 'a topic', '<h2>Ferries</h2>', '<h2>Night ferries outsell the rest</h2>'],
  ['unkeyed-colour', 'marks and no key', dots(GOLD), dots(GOLD) + swatch('background:#f0b443')],
  ['unkeyed-colour', 'a word in another colour, then in the marks\' own', `${dots(GOLD)}<p>The <span class="kit-key" style="background:#3366cc">gold</span> ones</p>`, `${dots(GOLD)}<p>The <span class="kit-key" style="background:#f0b443">gold</span> ones</p>`],
  ['unkeyed-colour', 'hollow and solid, when only solid has a name', dots(GOLD) + dots(HOLLOW) + swatch('background:#f0b443'), dots(GOLD) + dots(HOLLOW) + swatch('background:#f0b443') + swatch('border:2px solid #f0b443')],
  ['unkeyed-colour', 'strong colours only', dots('fill="#c2391f"'), dots('fill="#8f897d"')],
  ['hues', 'five colours', ['#c2391f', '#3366cc', '#22aa66', '#f0b443', '#aa33cc'].map((c) => dots(`fill="${c}"`)).join(''), ['#c2391f', '#3366cc'].map((c) => dots(`fill="${c}"`)).join('')],
  ['tilted-text', 'names at an angle, but not an upright axis title', svgText('rotate(-45 100 100)'), svgText('rotate(-90 100 100)') + svgText('')],
  ['decimals', 'a raw value, but not a price or a version', '<div>4.10382 million</div>', '<div>4.99 each, 1,234.5 in all, version 1.2.345</div>'],
  ['dead-link', 'a skip link to nowhere', '<a href="#start">Skip the chart</a>', '<a href="#start">Skip the chart</a><section id="start"></section>'],
  ['title-screen', 'a scroll story that opens on its chart, but not a step story', STORY('scroll'), STORY('step')],
  ['title-screen', 'a title screen with no way down', TITLE('<p>Scroll</p>') + STORY('scroll'), TITLE(CUE) + STORY('scroll')],
  ['title-screen', 'a title screen the story shows under', TITLE(CUE, 500) + STORY('scroll'), TITLE(CUE) + STORY('scroll')],
  ['title-screen', 'a person who looks out of the page', TITLE(FACING('right', 1100) + CUE) + STORY('scroll'), TITLE(FACING('right', 100) + CUE) + STORY('scroll')],
  ['title-screen', 'a photo that does not say which way it faces', TITLE('<img alt="A swan" width="200" height="200">' + CUE) + STORY('scroll'), TITLE(FACING('front', 620) + CUE) + STORY('scroll')],
  ['title-screen', 'a loose chart between the title screen and the story', TITLE(CUE) + '<section style="height:700px"></section>' + STORY('scroll'), TITLE(CUE) + STORY('scroll')],
  ['title-screen', 'a first chart that is gone at once', TITLE(CUE) + BEATS(800), TITLE(CUE) + BEATS(1300)],
  ['hook', 'a number in the hook, but not in the line under it', TITLE(CUE).replace('One bird costs', '7 birds cost') + STORY('scroll'), TITLE(`<p class="stand">Seven of 364 gifts.</p>${CUE}`) + STORY('scroll')],
  ['title-words', 'a title screen that explains', TITLE(`<p>${WORDS(35)}</p>${CUE}`) + STORY('scroll'), TITLE(CUE) + STORY('scroll')],
  ['broken-mark', 'a mark whose sum lacked a number, but not one that is only defined', '<svg width="300" height="200"><line x1="0" y1="9" x2="NaN" y2="9" stroke="#000"/></svg>', '<svg width="300" height="200"><defs><path id="p" d="M NaN 0"/></defs><line x1="0" y1="9" x2="90" y2="9" stroke="#000"/></svg>'],
  ['hues', 'six fills, but not six steps of one scale', tide.replace(' data-scale="tide"', ''), tide],
  ['unkeyed-colour', 'a scale with no key', tide, tide + ramp('<span>low</span><span>high</span>')],
  ['unkeyed-colour', 'a scale whose key names one end', tide + ramp('high'), tide + ramp('<span>low</span><span>high</span>')],
  ['type-sizes', 'nine sizes', [13, 15, 17, 19, 21, 24, 28, 33, 40].map((n) => `<div style="font-size:${n}px">Words</div>`).join(''), '<div style="font-size:15px">Words</div>'],
  ['headline-size', 'a small headline', '<style>h1{font-size:20px!important}</style>', ''],
  ['dead-link', 'a skip link that Tab passes by, but not another link', '<a href="#start" tabindex="-1">Skip the chart</a><section id="start"></section>', '<a href="#start" tabindex="-1">Top</a><section id="start"></section>'],
  ['chart-description', 'a chart described without its number', DESCRIBED('Boats by month'), DESCRIBED('Boats by month: twelve sail in July')],
  ['dropped-names', 'names with no room', DESCRIBED('12 boats', 2), DESCRIBED('12 boats', 0)],
  ['loose-number', 'a large number with no caption', '<div><div class="kit-big">48</div></div>', '<div><div class="kit-big">48</div><span>boats a day</span></div>'],
  ['loose-number', 'a large number nothing explains', '<div class="kit-big">48</div><h2>McKinney came back most often</h2>', '<div class="kit-big">1,048</div><h2>He made 1,048 of them</h2>'],
];
for (const [rule, name, bad, good] of CASES) test(`${rule}: ${name}`, async () => {
  assert.ok((await broken(bad)).includes(rule), 'the fault is found');
  assert.ok(!(await broken(good)).includes(rule), 'its neighbour is left alone');
});

test('brand-lookalike: orange on a near-black page, but not on paper, nor another colour on black', async () => {
  const on = (page: string, colour: string) => broken(`<style>body{background:${page}!important}</style>${dots(`fill="${colour}"`)}`);
  assert.ok((await on('#15120e', '#f0a03c')).includes('brand-lookalike'));
  assert.ok(!(await on('#f4eee1', '#f0a03c')).includes('brand-lookalike'));
  assert.ok(!(await on('#15120e', '#3a9fd0')).includes('brand-lookalike'));
});

test('colour-moved: a name keeps its colour from beat to beat, in a key or in the words', async () => {
  const seen = new Map();
  const beat = async (body: string, where: string) => moved((await look(body)).names, where, seen).map((b) => b.found);
  assert.deepEqual(await beat(swatch('background:#f0b443'), 'one'), []);
  assert.deepEqual(await beat(swatch('border:2px solid #3366cc'), 'two'), [], 'hollow: the shape has the name');
  assert.deepEqual(await beat(swatch('background:#8f897d'), 'three'), [], 'muted for a beat');
  const drawn = (colour: string, ...names: string[]) => names.map((n) => `<div><svg width="14" height="14"><path fill="${colour}" d="M0 0h14v14z"/></svg> ${n}</div>`).join('');
  await beat(drawn('#c2391f', 'acted', 'both') + drawn('#22aa66', 'western'), 'shapes');
  assert.deepEqual(await beat(drawn('#3366cc', 'acted', 'both'), 'more shapes'), [], 'marks told apart by shape');
  assert.deepEqual(await beat(drawn('#3366cc', 'western'), 'last'), ['"western" is #3366cc, but #22aa66 in shapes'], 'a drawn mark whose colour is its name');
  assert.deepEqual(await beat('<p><span class="kit-key" style="background:#3366cc">Directed</span></p>', 'four'), ['"directed" is #3366cc, but #f0b443 in one']);
});

test('the rules that show in the files', () => {
  const dir = tmpDir('style-');
  const rules = (css: string) => { fs.writeFileSync(path.join(dir, 'styles.css'), css); return judgeFiles(dir).map((b) => b.rule); };
  assert.deepEqual(rules('.a{height:60vh}'), ['viewport-units']);
  assert.deepEqual(rules('.a{height:60svh} /* not 60vh */'), []);
  assert.deepEqual(rules('.a{transition: opacity 3s}'), ['transition']);
  assert.deepEqual(rules('.a{transition: opacity 800ms}'), []);
  assert.deepEqual(rules('.a{animation: spin 2s infinite}'), ['endless-motion']);
  fs.writeFileSync(path.join(dir, 'index.html'), '<button>Pause the boats</button>');
  assert.deepEqual(rules('.a{animation: spin 2s infinite}'), [], 'the button may be in another file');
});

test('a Svelte app: the pause button is looked for in story/, not in the bundle, which says "pause" anyway', () => {
  const app = tmpDir('style-story-');
  const content = path.join(app, 'Packages', 'id', 'content'), story = path.join(app, 'story');
  for (const d of [path.join(content, 'src'), story]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(content, 'src', 'story.js'), 'function pause_effect() {}');
  fs.writeFileSync(path.join(content, 'src', 'story.css'), '.a{animation: drift 9s infinite}');
  fs.writeFileSync(path.join(story, 'main.js'), '');
  const write = (html: string) => fs.writeFileSync(path.join(story, 'App.svelte'), html);
  write('<p>Boats</p>');
  assert.deepEqual(judgeFiles(content).map((b) => b.rule), ['endless-motion']);
  write('<button onclick={stop}>Pause</button>');
  assert.deepEqual(judgeFiles(content), []);
});

test('an exception needs a known rule and a reason', () => {
  assert.deepEqual(exceptions('- Style exception: white-page: the drawings are ink on white paper'), [{ rule: 'white-page', beats: null, why: 'the drawings are ink on white paper' }]);
  assert.deepEqual(exceptions('Style exception: `loose-number` @ opening, tide: the number is the picture there'), [{ rule: 'loose-number', beats: ['opening', 'tide'], why: 'the number is the picture there' }]);
  assert.throws(() => exceptions('Style exception: broken-mark @ tide: it looks fine to me'), /says something false/);
  assert.throws(() => exceptions('Style exception: white-page:'), /without saying why/);
  assert.throws(() => exceptions('Style exception: pretty: it looks nicer this way'), /is no rule/);
});

test('phone-stage: a chart that leaves the words no room, on a phone only', async () => {
  const s = await look('<section class="kit-story" data-form="scroll"><div class="kit-stage" style="position:sticky;top:0;height:675px"></div><div class="kit-step">Beat</div></section>');
  const rules = (stage: number, device: 'phone' | 'desktop') => judge({ ...s, stage }, device).filter((b) => b.rule === 'phone-stage').length;
  assert.equal(s.stage, 0.75);
  assert.deepEqual([rules(0.75, 'phone'), rules(0.62, 'phone'), rules(0.75, 'desktop')], [1, 0, 0]);
});

test('what only the whole story shows', () => {
  const story = { beats: 8, storyWords: 300 };
  const big = (...beats: string[]) => beats.map((beat) => ({ device: 'desktop' as const, beat, shown: ['48'] }));
  const rules = (...a: Parameters<typeof judgeStory>) => judgeStory(...a).map((b) => b.rule);
  assert.deepEqual(rules(story, big('a', 'b', 'b')), [], 'two beats, one of them seen twice');
  assert.deepEqual(rules(story, big('a', 'b', 'c')), ['big-numbers']);
  assert.deepEqual(rules({ beats: 40, storyWords: 5000 }, []), ['story-words', 'beats']);
  const grey = (...names: string[]) => names.map((name) => ({ name, colour: '#887f6e' }));
  assert.match(judgeStory(story, [], grey('ferries', 'libraries'))[0].found, /one grey, #887f6e, stands for "ferries", "libraries"/);
  assert.ok(judgeStory(story, [], grey('ferries', 'libraries'))[0].advice, 'and it never sends a loop back');
  assert.deepEqual(rules(story, [], grey('before 60', 'before age 60', 'all others', 'the rest')), []);
});

test('the command: an exception covers its own beat, a key may scroll away after the story, and a beat that throws is reported', { skip: noHyper() }, async () => {
  const root = tmpDir('style-');
  const runDir = path.join(root, 'runs', 'r1'), content = path.join(runDir, 'app', 'A', 'Packages', 'com.x', 'content');
  const app = (beats: string[], script = '') => {
    fs.mkdirSync(path.join(content, 'src'), { recursive: true });
    fs.writeFileSync(path.join(content, 'queries.json'), '{"queries":[]}');
    fs.writeFileSync(path.join(content, 'index.html'), `<!doctype html><html lang="en" data-app-state="ready"><meta name="viewport" content="width=device-width"><title>T</title><body style="margin:0;font:19px/1.5 Georgia;background:#fbf7ef"><h1 style="font-size:60px">Ferries</h1><section class="kit-story" data-form="none">
      ${beats.map((b, i) => `<div class="kit-step" data-step="b${i}" style="height:1100px"><div class="kit-step-words">${b}</div></div>`).join('')}<div class="kit-stage"></div></section>${dots(GOLD)}<div style="height:600px"></div>
      <script>const steps = [...document.querySelectorAll('.kit-step')]; addEventListener('scroll', () => { const on = steps.findLast((s) => s.getBoundingClientRect().top < innerHeight * 0.6); if (!on || on.matches('.on')) return; steps.forEach((s) => s.classList.toggle('on', s === on)); ${script} });</script>`);
  };
  makeTdsx(path.join(runDir, 'data', 'splits.tdsx'));
  const check = async (guide: string) => {
    fs.writeFileSync(path.join(runDir, 'style-guide.md'), guide);
    await main(['--run', 'r1'], root);
    return JSON.parse(fs.readFileSync(path.join(runDir, 'tmp', 'style.json'), 'utf8'));
  };
  const LOOSE = '<h2>The boats came back every day</h2><div class="kit-big">';
  app([`${LOOSE}48</div>`, `${LOOSE}91</div>`]);
  const of = (r: any, rule: string) => r.broken.filter((b: any) => b.rule === rule).map((b: any) => b.found.split(' ')[0]);
  const one = await check('Style exception: loose-number @ opening, b0: the number is the picture here');
  assert.deepEqual(of(one, 'loose-number'), ['91'], 'the other beat still breaks it');
  assert.match(one.excepted[0].hid.join(), /b0 \(desktop\): 48/);
  assert.deepEqual(of(one, 'unkeyed-colour'), [], `the marks after the story need no key: ${JSON.stringify(one.broken)}`);
  assert.deepEqual(of(await check('Style exception: loose-number: the number is the picture here'), 'loose-number'), []);
  await assert.rejects(check('Style exception: loose-number @ harbour: the number is the picture here'), /"harbour", which is no beat\. Beats: opening, b0, b1/);
  app(['<h2>One</h2>', '<h2>Two</h2>'], "if (on === steps[1]) throw new Error('no such boat')");
  const thrown = (await check('')).broken.filter((b: any) => b.rule === 'script-error');
  assert.match(thrown[0].found, /no such boat/);
});

test('a loop is untidy until this very app was checked and keeps the rules', () => {
  const dir = tmpDir('style-');
  assert.match(untidy(dir, 'a')!, /has not looked at this app/);
  fs.mkdirSync(path.join(dir, 'tmp'));
  const write = (broken: object[]) => fs.writeFileSync(path.join(dir, 'tmp', 'style.json'), JSON.stringify({ app_hash: 'a', broken }));
  write([{ rule: 'measure' }]);
  assert.match(untidy(dir, 'a')!, /1 broken rule\(s\) \(measure\)/);
  write([]);
  assert.equal(untidy(dir, 'a'), null);
  assert.match(untidy(dir, 'b')!, /has not looked/);
});

test('every number in style-rules.yaml belongs to a rule', async () => {
  const { RULES } = await import('../tools/style-check.ts');
  assert.deepEqual(Object.keys(RULES).filter((r) => !RULE_NAMES.includes(r)), []);
});
