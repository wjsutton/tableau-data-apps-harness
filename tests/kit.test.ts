import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { fontsCss } from '../tools/fonts.ts';

const read = (f: string) => fs.readFileSync(new URL(`../tools/app/kit/${f}`, import.meta.url), 'utf8');
let browser: Browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

/** The starter page with a small app: 60 items stacked by decade, a different highlight per step. */
async function open(form: string, options: { still?: boolean; phone?: boolean } = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: options.phone ? { width: 382, height: 844 } : { width: 1440, height: 900 }, hasTouch: !!options.phone, reducedMotion: options.still ? 'reduce' : 'no-preference' });
  await page.setContent(`<!doctype html><html lang="en"><head><title>t</title><style>${read('kit.css')}</style></head><body>${read('starter.html').replace('data-form="scroll"', `data-form="${form}"`)}</body></html>`);
  await page.addScriptTag({ content: read('kit.js') });
  await page.evaluate(`(() => {
    const data = Array.from({ length: 60 }, (_, i) => ({ id: i, decade: 1950 + 10 * (i * i % 7), name: 'Ferry ' + i }));
    const hot = { key: [0], whole: [], first: [1, 2, 3, 4], turn: [5, 6, 7], answer: [1, 2, 3, 4, 5, 6, 7] };
    window.app = Kit.story(document.querySelector('.kit-story'), {
      setup: (host) => Kit.chart(host, { name: 'Ferries by decade' }),
      draw: (c, step) => {
        const x = Kit.linear([1945, 2015], [c.m.left, c.w - c.m.right]);
        const s = Kit.stack(data, { col: (d) => x(d.decade), base: c.h - c.m.bottom, room: c.h - c.m.bottom - c.m.top - 60, colWidth: (c.w - 60) / 7 - 4 });
        Kit.axis(c, 'bottom', x, { values: [1950, 1970, 1990, 2010] });
        Kit.marks(c, s.at, { key: (p) => p.d.id, attrs: (p) => ({ cx: p.x, cy: p.y, r: s.r, class: 'kit-mark' + (hot[step].includes(p.d.id) ? ' hot' : '') }) });
        window.dropped = Kit.labels(c, s.at.filter((p) => hot[step].includes(p.d.id)).map((p) => ({ x: p.x, y: p.y, r: s.r, text: p.d.name })), { avoid: s.at.map((p) => ({ x: p.x, y: p.y, r: s.r })) });
        Kit.readable(c, { text: (p) => [p.d.name, String(p.d.decade)] });
        c.describe(step + ': ' + hot[step].length + ' ferries');
      } });
  })()`);
  return page;
}
const touching = (selector: string, share: number) => `(() => {
  const b = [...document.querySelectorAll('${selector}')].filter((n) => n.checkVisibility()).map((n) => n.getBoundingClientRect());
  return b.flatMap((p, i) => b.slice(i + 1).filter((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > ${share} && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > ${share})).length;
})()`;

test('scroll form: the same marks live through the story, forwards and back', async () => {
  const page = await open('scroll');
  await page.evaluate("document.querySelectorAll('.kit-mark').forEach((n) => { n.dataset.born = 'first'; })");
  for (const step of ['answer', 'first', 'key']) {
    await page.evaluate((s) => document.querySelector(`[data-step="${s}"]`)!.scrollIntoView({ block: 'center' }), step);
    await page.waitForFunction((s) => document.querySelector('.kit-stage .kit-sr')?.textContent?.startsWith(s), step, { timeout: 3000 });
  }
  assert.equal(await page.locator('.kit-mark[data-born="first"]').count(), 60);
  await page.close();
});

test('scroll form: a jump past the story, and one back above it, still draw the right beat', async () => {
  const page = await open('scroll');
  await page.evaluate("document.body.insertAdjacentHTML('beforeend', '<div style=\"height:3000px\"></div>')");
  const desc = () => document.querySelector('.kit-stage .kit-sr')?.textContent;
  await page.evaluate('scrollTo(0, document.documentElement.scrollHeight)');
  await page.waitForFunction(() => document.querySelector('.kit-stage .kit-sr')?.textContent?.startsWith('answer'), null, { timeout: 3000 });
  await page.evaluate('scrollTo(0, 0)');
  await page.waitForFunction(() => document.querySelector('.kit-stage .kit-sr')?.textContent?.startsWith('key'), null, { timeout: 3000 });
  assert.match((await page.evaluate(desc))!, /^key/);
  await page.close();
});

test('still version: every step has its own chart, saying what the moving one says', async () => {
  const page = await open('scroll', { still: true });
  assert.deepEqual(await page.locator('.kit-still .kit-sr').allTextContents(), ['key: 1 ferries', 'whole: 0 ferries', 'first: 4 ferries', 'turn: 3 ferries', 'answer: 7 ferries']);
  assert.equal(await page.locator('.kit-stage').isVisible(), false);
  await page.close();
});

test('step form: Next, Back and arrow keys move one beat, and the ends stop', async () => {
  const page = await open('step');
  const desc = () => page.locator('.kit-stage .kit-sr').textContent();
  assert.equal(await page.getByRole('button', { name: 'Back' }).isDisabled(), true);
  await page.getByRole('button', { name: 'Next' }).click();
  assert.match((await desc())!, /^whole/);
  await page.keyboard.press('ArrowRight');
  assert.match((await desc())!, /^first/);
  await page.keyboard.press('ArrowLeft');
  assert.match((await desc())!, /^whole/);
  assert.equal(await page.locator('.kit-step:visible').count(), 1);
  await page.close();
});

for (const phone of [false, true])
  test(`stacked marks and labels never overlap, ${phone ? 'phone' : 'desktop'}`, async () => {
    const page = await open('scroll', { phone, still: true });
    assert.equal(await page.evaluate(touching('.kit-still:last-child .kit-mark', 1.2).replace("querySelectorAll('.kit-still:last-child .kit-mark')", "querySelectorAll('[data-step=answer] .kit-mark')")), 0);
    assert.equal(await page.evaluate(touching('[data-step=answer] .kit-label', 0.5)), 0);
    assert.equal(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await page.close();
  });

test('arrow keys walk the marks from one Tab stop, and the tooltip follows', async () => {
  const page = await open('scroll');
  assert.equal(await page.locator('.kit-mark[tabindex="0"]').count(), 1);
  await page.locator('.kit-mark[tabindex="0"]').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.kit-tip').isVisible(), true);
  assert.equal(await page.locator('.kit-tip strong').textContent(), (await page.locator('.kit-mark:focus').getAttribute('aria-label'))!.split('. ')[0]);
  await page.close();
});

test('arrow keys follow the order given, and a second kind of mark has its own Tab stop', async () => {
  const page = await open('scroll');
  const names = await page.evaluate(`(() => {
    const host = document.body.appendChild(document.createElement('div')); host.style.height = '300px';
    const c = Kit.chart(host, { name: 'Two kinds' });
    Kit.marks(c, [1, 2, 3, 4], { key: (d) => d, attrs: (d) => ({ cx: 400 - d * 50, cy: 50, r: 9, class: 'kit-mark ' + (d > 2 ? 'port' : 'ferry') }) });
    Kit.readable(c, { text: (d) => ['Ferry ' + d], order: (d) => d, selector: '.ferry' });
    Kit.readable(c, { text: (d) => ['Port ' + d], order: (d) => d, selector: '.port' });
    return [...host.querySelectorAll('[tabindex="0"]')].map((n) => n.getAttribute('aria-label'));
  })()`);
  assert.deepEqual(names, ['Ferry 1', 'Port 3']);
  await page.locator('[aria-label="Ferry 1"]').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.ferry:focus').getAttribute('aria-label'), 'Ferry 2');
  await page.close();
});

test('read aloud, each beat comes before the marks; on a phone the chart is still on top and the tooltip below it', async () => {
  const page = await open('scroll', { phone: true });
  assert.equal(await page.evaluate("!!(document.querySelector('.kit-steps').compareDocumentPosition(document.querySelector('.kit-stage')) & 4)"), true);
  const box = (s: string) => page.locator(s).first().boundingBox();
  assert.ok((await box('.kit-stage'))!.y < (await box('.kit-step'))!.y);
  await page.evaluate("document.querySelector('.kit-stage').scrollIntoView()");
  await page.locator('.kit-mark[tabindex="0"]').focus();
  const [tip, stage] = [(await box('.kit-tip'))!, (await box('.kit-stage'))!];
  assert.ok(tip.y >= stage.y + stage.height, `tooltip at ${tip.y}, chart ends at ${stage.y + stage.height}`);
  await page.close();
});

for (const phone of [false, true])
  test(`the first chart is pinned for over half a screen before the second beat, ${phone ? 'phone' : 'desktop'}`, async () => {
    const page = await open('scroll', { phone });
    const at = await page.evaluate(`(async () => {
      const story = document.querySelector('.kit-story'), stage = document.querySelector('.kit-stage'), top = story.getBoundingClientRect().top + scrollY;
      const look = async (screens) => {
        scrollTo(0, top + screens * innerHeight);
        await new Promise((r) => setTimeout(r, 120));
        const words = document.querySelector('.kit-step-words').getBoundingClientRect();
        return { beat: document.querySelector('.kit-step.on').dataset.step, chart: Math.round(stage.getBoundingClientRect().top), words: words.bottom > 0 && words.top < innerHeight };
      };
      return [await look(0), await look(0.5), await look(1)];
    })()`);
    const pinned = at as { beat: string; chart: number; words: boolean }[];
    assert.deepEqual(pinned.map((x) => x.beat), ['key', 'key', 'whole']);
    assert.deepEqual(pinned.map((x) => x.chart), [0, 0, 0]);
    assert.ok(pinned[0].words && pinned[1].words, 'the words left before the chart changed');
    await page.close();
  });

for (const phone of [false, true])
  test(`Tab goes through every beat, into its chart and on, ${phone ? 'phone' : 'desktop'}`, async () => {
    const page = await open('scroll', { phone });
    const beat = async () => { await page.waitForTimeout(120); return page.evaluate("document.querySelector('.kit-step.on').dataset.step"); };
    const on = () => page.evaluate("document.activeElement.className.baseVal ?? document.activeElement.className");
    await page.locator('.kit-cue').focus();
    const met: unknown[] = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      met.push(await beat());
      assert.equal(await page.locator('.kit-go:focus').isVisible(), true);
      assert.equal(await page.locator('.kit-go:focus').evaluate((b) => getComputedStyle(b).backgroundColor), 'rgb(38, 38, 38)', 'the words show through it');
      if (i !== 1) continue; // on the second beat, a visit to the chart
      await page.keyboard.press('Enter');
      assert.match(String(await on()), /kit-mark/);
      assert.equal(await beat(), 'whole', 'the visit left the beat');
      await page.keyboard.press('Escape');
      assert.match(String(await on()), /kit-mark/, 'the first Escape closes the tooltip only');
      await page.keyboard.press('Escape');
      assert.match(String(await on()), /kit-go/);
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowRight');
    }
    assert.deepEqual(met, ['key', 'whole', 'first', 'turn', 'answer']);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await beat(), 'turn');
    assert.equal(await page.locator('.kit-go').first().evaluate((b) => b.getBoundingClientRect().width), 1, 'out of sight without the focus');
    await page.close();
  });

test('ticks are round and inside the domain', async () => {
  const page = await open('scroll');
  assert.deepEqual(await page.evaluate('Kit.ticks(0, 97, 5)'), [0, 20, 40, 60, 80]);
  assert.deepEqual(await page.evaluate('Kit.ticks(10, 0, 5)'), [10, 8, 6, 4, 2, 0]);
  await page.close();
});

for (const phone of [false, true])
  test(`Shift+Tab back to the first beat shows the first chart, ${phone ? 'phone' : 'desktop'}`, async () => {
    const page = await open('scroll', { phone });
    await page.locator('.kit-cue').focus();
    for (const k of ['Tab', 'Tab', 'Shift+Tab']) { await page.keyboard.press(k); await page.waitForTimeout(120); }
    assert.equal(await page.evaluate("document.querySelector('.kit-step.on').dataset.step"), 'key');
    await page.close();
  });

for (const [name, extra, keys] of [
  ['a picked mark', '', ['Tab', 'Enter', 'ArrowRight', 'ArrowRight', 'Enter', 'Tab']],
  ['a radio group', '<label><input type="radio" name="r" checked>a</label><label><input type="radio" name="r">b</label>', ['Tab', 'Enter', 'Tab', 'Tab']],
] as const)
  test(`Tab goes on to the next beat from ${name}`, async () => {
    const page = await open('scroll');
    await page.evaluate((html) => {
      document.querySelector('.kit-stage-body')!.insertAdjacentHTML('beforeend', html);
      document.querySelector('.kit-stage')!.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') (window as any).app.redraw(); });
    }, extra);
    await page.locator('.kit-cue').focus();
    for (const k of keys) { await page.keyboard.press(k); await page.waitForTimeout(120); }
    assert.equal(await page.locator('.kit-go:focus').textContent(), 'Explore the chart: 4 WHOLE: everything, in grey');
    await page.close();
  });

for (const phone of [false, true])
  test(`the chart stays inside its stage, also under a two-line heading, ${phone ? 'phone' : 'desktop'}`, async () => {
    const page = await open('scroll', { phone });
    await page.evaluate("document.querySelectorAll('.kit-step h2').forEach((h) => { h.textContent = 'A longer heading, one that takes two lines on any phone'; }); dispatchEvent(new Event('resize'))");
    await page.setViewportSize(phone ? { width: 375, height: 844 } : { width: 1300, height: 900 });
    await page.waitForTimeout(150);
    const past = await page.evaluate("(() => { const a = document.querySelector('.kit-stage .kit-svg').getBoundingClientRect(), b = document.querySelector('.kit-stage-body').getBoundingClientRect(); return [a.right - b.right, a.bottom - b.bottom].map(Math.round); })()");
    assert.ok((past as number[]).every((p) => p <= 0), `past the stage by ${past}`);
    await page.close();
  });

test('the chart says its finding before its marks, and its marks are one Tab stop', async () => {
  const page = await open('scroll');
  assert.equal(await page.evaluate("document.querySelector('.kit-stage-body').firstElementChild.className"), 'kit-sr');
  assert.equal(await page.locator('.kit-stage .kit-axis').getAttribute('aria-hidden'), 'true');
  assert.equal(await page.locator('.kit-stage .kit-marks').evaluate((g) => (g as SVGElement).tabIndex), -1);
  await page.close();
});

const chartIn = (style: string, name: string) => `const host = document.body.appendChild(document.createElement('div')); host.style.cssText = '${style}'; const c = Kit.chart(host, { name: '${name}', margin: { bottom: 0 } });`;
const tapAt = async (page: Page, selector: string, dy = 0) => {
  const b = (await page.locator(selector).boundingBox())!;
  await page.touchscreen.tap(b.x + b.width / 2, b.y + (dy < 0 ? dy : b.height / 2));
};

test('step form: the chart fits what the words and the buttons leave', async () => {
  const page = await open('step');
  const [svg, body] = await page.evaluate("['.kit-stage .kit-svg', '.kit-stage-body'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.height, b.bottom]; })") as number[][];
  assert.ok(Math.abs(svg[0] - body[0]) < 2 && Math.abs(svg[1] - body[1]) < 2, `chart ${svg}, room ${body}`);
  await page.close();
});

test('a face that arrives late: the chart still fits under its heading', async () => {
  const page = await open('scroll', { phone: true });
  await page.evaluate("document.querySelectorAll('.kit-step h2').forEach((h) => { h.textContent = 'A heading that fits two lines in one face'; })");
  await page.addStyleTag({ content: `${fontsCss({ head: 'Zilla Slab' })} .kit-stage-head { font-size: 30px; }` });
  await page.waitForFunction("[...document.fonts].some((f) => f.status === 'loaded')");
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate("document.querySelector('.kit-stage .kit-svg').getBoundingClientRect().bottom <= document.querySelector('.kit-stage').getBoundingClientRect().bottom"));
  await page.close();
});

test('a finger: a near miss reads the nearest mark, and its tooltip goes when the story moves on', async () => {
  const page = await open('scroll', { phone: true });
  await page.evaluate("document.querySelector('.kit-stage').scrollIntoView()");
  await page.waitForTimeout(1000);
  const top = await page.evaluate("(() => { const n = [...document.querySelectorAll('.kit-mark')].sort((a, c) => a.getBoundingClientRect().y - c.getBoundingClientRect().y)[0]; n.id = 'top'; return n.getAttribute('aria-label'); })()");
  await tapAt(page, '#top', -10);
  assert.equal(await page.locator('.kit-tip strong').textContent(), String(top).split('. ')[0]);
  await page.evaluate("document.querySelectorAll('.kit-step')[2].scrollIntoView({ block: 'center' })");
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.kit-tip').isVisible(), false);
  assert.equal(await page.locator('.kit-mark:focus').count(), 0);
  await page.close();
});

test('a finger: the tooltip is at the foot, or beside a mark it would hide; tip: false shows none but still picks', async () => {
  const page = await open('scroll', { phone: true });
  await page.evaluate(`(() => { ${chartIn('height:700px', 'Below the story')}
    Kit.marks(c, [100, 680], { key: (d) => d, attrs: (d) => ({ id: 'at' + d, cx: 90, cy: d, r: 9, class: 'kit-mark' }) });
    Kit.marks(c, [1], { key: (d) => d, className: 'quiet', attrs: () => ({ cx: 250, cy: 300, r: 9 }) });
    Kit.readable(c, { text: (d) => ['Mark ' + d] });
    Kit.readable(c, { selector: '.quiet', tip: false, text: () => ['Quiet'], onPick: () => { window.picked = true; } });
    host.scrollIntoView({ block: 'end' });
  })()`);
  await page.waitForTimeout(200);
  const tip = async () => (await page.locator('.kit-tip').boundingBox())!;
  await tapAt(page, '#at100');
  assert.ok((await tip()).y + (await tip()).height > 820, 'not at the foot');
  await tapAt(page, '#at680');
  const [t, mark] = [await tip(), (await page.locator('#at680').boundingBox())!];
  assert.ok(t.y + t.height <= mark.y && t.y > mark.y - 100, `the tooltip at ${t.y} hides the mark at ${mark.y}, or is far from it`);
  await page.evaluate('document.activeElement.blur()');
  await tapAt(page, '.quiet');
  assert.equal(await page.evaluate('window.picked'), true);
  assert.equal(await page.locator('.kit-tip').isVisible(), false);
  await page.close();
});

test("one chart leaves another chart's tooltip alone", async () => {
  const page = await open('scroll');
  await page.evaluate(`(() => { ${chartIn('height:300px', 'Second')}
    Kit.marks(c, [1], { key: (d) => d, attrs: () => ({ id: 'second', cx: 90, cy: 90, r: 9 }) });
    Kit.readable(c, { text: () => ['Second'] });
    host.scrollIntoView({ block: 'center' });
  })()`);
  await page.waitForTimeout(200);
  await page.keyboard.press('Tab'); // so that focus counts as the keyboard's
  await page.locator('#second').focus();
  await page.evaluate("document.querySelector('.kit-stage .kit-marks').dispatchEvent(new PointerEvent('pointerout'))");
  await page.mouse.wheel(0, 20);
  await page.waitForTimeout(200);
  assert.equal(await page.locator('.kit-tip strong').textContent(), 'Second');
  assert.equal(await page.locator('.kit-tip').isVisible(), true);
  await page.close();
});

test('names: two lines or the short form before giving up, clear of boxes', async () => {
  const page = await open('scroll');
  const said = await page.evaluate(`(() => {
    const host = document.body.appendChild(document.createElement('div')); host.style.cssText = 'width:300px;height:160px';
    const c = Kit.chart(host, { name: 'Names', margin: { bottom: 0 } });
    const wall = { x: 0, y: 0, w: 130, h: 160 };
    const long = Kit.labels(c, [{ x: 150, y: 80, r: 6, text: 'Yorkshire and the Humber region' }], { avoid: [wall] });
    const lines = host.querySelectorAll('.kit-label tspan').length;
    const box = host.querySelector('.kit-label').getBBox();
    const short = Kit.labels(c, [{ x: 150, y: 80, r: 6, text: 'Yorkshireandthehumberregion', short: 'Yorkshire' }], { avoid: [wall] });
    return { long, lines, clear: box.x >= 130, short, words: host.querySelector('.kit-label').textContent };
  })()`);
  assert.deepEqual(said, { long: [], lines: 2, clear: true, short: [], words: 'Yorkshire' });
  await page.close();
});

test('a beat with marks to read says so, and the room for it is there on every beat', async () => {
  for (const phone of [false, true]) {
    const page = await open('scroll', { phone });
    const line = () => page.evaluate("getComputedStyle(document.querySelector('.kit-stage'), '::after').content") as Promise<string>;
    const room = () => page.locator('.kit-stage-body').evaluate((n) => n.clientHeight);
    assert.match(await line(), phone ? /Tap .*a dot/ : /Point at .*a dot/);
    const before = await room();
    await page.evaluate("document.querySelectorAll('.kit-mark').forEach((n) => n.removeAttribute('role'))");
    assert.doesNotMatch(await line(), /dot/);
    assert.equal(await room(), before);
    await page.close();
  }
});

test('a colour scale is one strip in the key, with both ends named', async () => {
  const page = await open('scroll', { phone: true });
  await page.evaluate(`(() => { const host = document.body.appendChild(document.createElement('div')); host.style.height = '200px';
    Kit.chart(host, { name: 'Rates', keyed: true }).key([{ ramp: ['#ddeeff', '#6699cc', '#003366'], from: 'fewer loans', to: 'more', scale: 'rate' }]); })()`);
  const strip = page.locator('.kit-ramp[data-scale="rate"]');
  assert.equal(await strip.innerText().then((t) => t.replace(/\s+/g, ' ')), 'fewer loans more');
  assert.ok((await strip.locator('i').boundingBox())!.width > 60);
  assert.match(await strip.locator('i').evaluate((n) => getComputedStyle(n).backgroundImage), /linear-gradient.*rgb\(0, 51, 102\)/);
  await page.close();
});

for (const width of [1024, 1440])
  test(`what follows the story starts where its words do, ${width} wide`, async () => {
    const page = await open('scroll');
    await page.setViewportSize({ width, height: 900 });
    const [words, yours, foot] = await page.evaluate("['.kit-step-words p', '#yours', '.kit-end p'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().x))") as number[];
    assert.deepEqual([yours, foot], [words, words]);
    await page.close();
  });

for (const form of ['scroll', 'step'])
  test(`a window that only gets lower: the chart gets lower with it, ${form} form`, async () => {
    const page = await open(form);
    await page.setViewportSize({ width: 1440, height: 600 });
    await page.waitForTimeout(300);
    const [svg, body] = await page.evaluate("['.kit-stage .kit-svg', '.kit-stage-body'].map((s) => document.querySelector(s).getBoundingClientRect().height)") as number[];
    assert.ok(body > 100 && Math.abs(svg - body) < 2, `chart ${svg}, room ${body}`);
    await page.close();
  });

test('a tablet that is turned: a beat starts where the new layout says', async () => {
  const page = await open('scroll');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(300);
  await page.evaluate("(() => { const s = document.querySelectorAll('.kit-step')[2]; scrollTo(0, scrollY + s.getBoundingClientRect().top - innerHeight * 0.7); })()");
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.kit-step.on').getAttribute('data-step'), 'first');
  await page.close();
});

test('step form: the focus stays on Next at the last step, so the arrow keys still work', async () => {
  const page = await open('step');
  const step = () => page.locator('.kit-step.on').getAttribute('data-step');
  await page.locator('.kit-next').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
  assert.equal(await step(), 'answer');
  assert.equal(await page.locator('.kit-next').getAttribute('aria-disabled'), 'true');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await step(), 'turn');
  await page.close();
});

test('a mark drawn again reads, picks and moves by the latest functions it was given', async () => {
  const page = await open('scroll');
  await page.evaluate(`(() => { ${chartIn('height:300px', 'Beats')}
    window.picked = [];
    window.beat = (step, way) => {
      Kit.marks(c, [1, 2, 3], { key: (d) => d, attrs: (d) => ({ id: 'm' + d, cx: d * 60, cy: 90, r: 9 }) });
      Kit.readable(c, { text: (d) => [step + ' ' + d], onPick: (d) => window.picked.push(step + d), order: (d) => d * way });
    };
    beat('a', 1); beat('b', -1); host.scrollIntoView({ block: 'center' });
  })()`);
  await page.waitForTimeout(200);
  await page.locator('#m2').focus();
  assert.equal(await page.locator('.kit-tip strong').textContent(), 'b 2');
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate('window.picked'), ['b2']);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate('document.activeElement.id'), 'm1');
  await page.close();
});
