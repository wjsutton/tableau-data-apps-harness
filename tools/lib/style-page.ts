// What style-check.ts measures inside the page, on one beat at rest. It runs in the browser: nothing from outside this function exists there.
export interface Paint { colour: string; outline: boolean; marks: number; keyed: boolean }
export interface BeatStyle {
  paragraphs: { text: string; px: number; ratio: number | null; width: number; words: number }[];
  heading: { text: string; words: number } | null;
  h1: number | null;
  families: string[];
  sizes: number[];
  page: string;
  words: number;
  paints: Paint[];
  scales: { name: string; marks: number; key: 'named' | 'no ends' | 'none' }[]; // light-to-dark or two-way fills: one meaning each, whatever number of colours
  brokenMarks: string[]; // drawn from a sum that lacked a number
  beat: string | null; // the data-step on show
  big: string[]; // the numbers this beat sets large
  numbers: string[]; // those of them that nothing says the meaning of
  tilted: string[]; // chart text that lies neither flat nor upright
  figures: string[]; // every number with a decimal point
  names: { name: string; colour: string }[]; // what a key or a key word calls each strong colour
  greys: BeatStyle['names']; // and each grey
  stage: number | null; // share of the screen the pinned chart takes
  wordless: string[]; // charts whose description holds no number
  dropped: number; // names Kit.labels found no room for
  storyWords: number;
  beats: number;
  title: string[]; // what a scroll story's title screen lacks
  titleWords: number;
  hook: string;
  quotes: { id: string; words: string; credit: string }[]; // people's own words, wherever they are on the page
  looseQuotes: string[];
  deadLinks: string[]; // links to a place on this page that isn't there
  dash: { over: number; cut: string[]; panels: number; tiles: number; controls: number; reset: boolean } | null; // a dashboard: px it runs past the screen, panels whose content is cut off, how many of each
  shutLinks: string[]; // skip links that Tab passes by
}

export function readStyle(): BeatStyle {
  const words = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const count = (s: string) => (s.match(/[\p{L}\d][^\s]*/gu) ?? []).length;
  const css = (e: Element) => getComputedStyle(e);
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgb = (c: string): [number, number, number, number] => {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = '#000';
    probe.fillStyle = c;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const strength = (e: Element) => { let o = 1; for (let n: Element | null = e; n; n = n.parentElement) o *= Number(css(n).opacity); return o; };
  const seen = (e: Element) => {
    const b = e.getBoundingClientRect();
    return b.width > 2 && b.height > 2 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && css(e).clipPath !== 'inset(50%)' && !e.closest('.kit-sr');
  };
  const story = document.querySelector('.kit-story');
  const step = document.querySelector('.kit-story:not(.still) .kit-step.on');
  const beat = step && seen(step) && [...step.querySelectorAll('p,h2,h3')].some(seen) ? step : null;
  const here = (e: Element) => seen(e) && (!beat || !e.closest('.kit-step') || beat.contains(e));
  const NOTE = '.kit-hook,.kit-quote,.kit-note,.kit-legend,.kit-tip,.kit-big,figcaption,small,label,details,footer,.kit-end,[role=status],[aria-live],svg,table,button';

  // A key's swatches: small, wordless and coloured, as HTML or as an svg of their own.
  const swatch = (e: Element) => { const b = e.getBoundingClientRect(); return !e.textContent!.trim() && b.width >= 6 && b.width <= 30 && b.height >= 6 && b.height <= 30; };
  const swatches = [...document.querySelectorAll('i,span,b,em,div,svg')].filter((e) => !e.parentElement!.closest('svg,.kit-ramp') && swatch(e) && seen(e) && here(e));
  const paragraphs = [...document.querySelectorAll('p')].filter((p) => here(p) && !p.closest(NOTE) && !p.querySelector('input,select,button') && !swatches.some((w) => p.contains(w)) && count(p.textContent!) > 5).map((p) => {
    const s = css(p), px = parseFloat(s.fontSize), b = p.getBoundingClientRect(), line = parseFloat(s.lineHeight);
    return { text: words(p.textContent), px, ratio: b.height > px * 2 && line ? line / px : null, width: Math.round(b.width), words: count(p.textContent!) };
  });
  const headings = [...(beat ?? document).querySelectorAll('h2,h3')].filter((h) => !h.closest('details,footer,.kit-end') && (beat || seen(h)));
  const h1 = document.querySelector('h1');

  const texts: { e: Element; text: string; px: number }[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement!;
    if (/[\p{L}\d]/u.test(n.textContent!) && !e.closest('script,style,option') && here(e)) texts.push({ e, text: words(n.textContent), px: Math.round(parseFloat(css(e).fontSize)) });
  }

  const tilted = texts.filter(({ e }) => {
    const m = e instanceof SVGGraphicsElement ? e.getScreenCTM() : null;
    const angle = m ? Math.abs((Math.atan2(m.b, m.a) * 180) / Math.PI) % 90 : 0;
    return angle > 5 && angle < 85;
  }).map((t) => t.text);
  const figures = texts.flatMap((t) => t.text.match(/(?<![\d.])\d[\d,]*\.\d+(?![\d.])/g) ?? []);

  // Colours: what the marks are painted with, and what on this beat gives each its name.
  const strong = ([r, g, b, a]: number[]) => a > 0.35 && Math.max(r, g, b) - Math.min(r, g, b) > 60;
  const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const close = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 40;
  const paints: { c: number[]; outline: boolean; marks: number }[] = [];
  const scales = new Map<string, number>();
  for (const svg of document.querySelectorAll('svg')) {
    const all = svg.getBoundingClientRect();
    const onScreen = Math.min(all.bottom, innerHeight) - Math.max(all.top, 0);
    if (!seen(svg) || swatches.includes(svg) || onScreen < Math.min(all.height, innerHeight) * 0.5) continue; // a chart on its way out needs no key
    for (const m of svg.querySelectorAll('circle,rect,path,polygon,ellipse')) {
      if (m.closest('defs,clipPath,mask,pattern,marker,.kit-axis,.kit-labels') || !seen(m)) continue;
      const b = m.getBoundingClientRect(), s = css(m);
      if (b.width * b.height > all.width * all.height * 0.25) continue;
      const scale = m.closest('[data-scale]')?.getAttribute('data-scale');
      if (scale) { scales.set(scale, (scales.get(scale) ?? 0) + 1); continue; }
      const fill = s.fill === 'none' || s.fill.startsWith('url') ? [0, 0, 0, 0] : rgb(s.fill), o = strength(m);
      const solid = fill[3] * Number(s.fillOpacity) * o;
      const stroke = s.stroke === 'none' || s.stroke.startsWith('url') || parseFloat(s.strokeWidth) < 1.5 ? [0, 0, 0, 0] : rgb(s.stroke);
      const filled = strong([fill[0], fill[1], fill[2], solid]);
      const lined = strong([stroke[0], stroke[1], stroke[2], stroke[3] * Number(s.strokeOpacity) * o]);
      if (!filled && !lined) continue;
      const c = filled ? fill : stroke, outline = !filled;
      const same = paints.find((p) => p.outline === outline && close(p.c, c));
      if (same) same.marks++;
      else paints.push({ c, outline, marks: 1 });
    }
  }
  const keyOf = (name: string) => {
    const strip = [...document.querySelectorAll('.kit-ramp')].find((r) => r.getAttribute('data-scale') === name && seen(r));
    if (!strip) return 'none';
    const ends = document.createTreeWalker(strip, NodeFilter.SHOW_TEXT);
    let labels = 0;
    while (ends.nextNode()) if (/[\p{L}\d]/u.test(ends.currentNode.textContent!)) labels++;
    return labels > 1 ? 'named' : 'no ends';
  };
  const named: { c: number[]; outline: boolean }[] = [];
  for (const w of swatches) if (w instanceof SVGElement) for (const m of w.querySelectorAll('circle,rect,path,polygon')) {
    const s = css(m), hollow = s.fill === 'none' || rgb(s.fill)[3] < 0.3;
    named.push({ c: rgb(hollow ? s.stroke : s.fill), outline: hollow });
  }
  for (const e of [...swatches, ...document.querySelectorAll('.kit-key, svg text, svg tspan')]) {
    if (!here(e) || (e instanceof SVGElement && swatches.includes(e))) continue;
    const s = css(e);
    if (e instanceof SVGElement) named.push({ c: rgb(s.fill), outline: false });
    else {
      const ground = rgb(s.backgroundColor);
      if (ground[3] > 0.3) named.push({ c: ground, outline: false });
      else if (parseFloat(s.borderTopWidth) >= 1) named.push({ c: rgb(s.borderTopColor), outline: true });
      if (strong(rgb(s.color))) named.push({ c: rgb(s.color), outline: false });
    }
  }
  // The name beside a swatch, or a key word: later beats must give that name the same colour.
  const names: BeatStyle['names'] = [], greys: BeatStyle['names'] = [];
  const call = (text: string | null | undefined, c: number[]) => { const name = words(text).toLowerCase(); if (/\p{L}/u.test(name) && count(name) <= 6) (strong(c) ? names : greys).push({ name, colour: hex(c) }); };
  for (const w of swatches) {
    if (!here(w) || w.parentElement!.querySelectorAll('i,svg').length > 1) continue; // several swatches under one parent: whose name is it?
    const shapes = w instanceof SVGElement ? [...w.querySelectorAll('circle,rect,path,polygon')] : [w];
    if (shapes.length !== 1) continue; // a ring with a dot in it: the shape has the name, and the colour is free to change
    const fill = rgb(w instanceof SVGElement ? css(shapes[0]).fill : css(w).backgroundColor);
    if (fill[3] <= 0.3) continue; // hollow: the same
    // A drawn mark in a colour that has another name here too is told apart by its shape: the same again.
    if (w instanceof SVGElement && swatches.some((o) => o !== w && close(fill, rgb(o instanceof SVGElement ? css(o.querySelector('circle,rect,path,polygon') ?? o).fill : css(o).backgroundColor)))) continue;
    call(w.parentElement!.textContent, fill);
  }
  for (const e of document.querySelectorAll('.kit-key')) if (here(e)) call(e.textContent, rgb(css(e).backgroundColor)[3] > 0.3 ? rgb(css(e).backgroundColor) : rgb(css(e).color));
  // A hue that is on the screen both solid and hollow means two things, so each needs its own name. Otherwise either will do.
  const both = (p: { c: number[] }) => paints.some((q) => q.outline && close(q.c, p.c)) && paints.some((q) => !q.outline && close(q.c, p.c));

  const said = [...headings.map((h) => h.textContent!), ...paragraphs.map((p) => p.text), h1 && seen(h1) ? h1.textContent! : ''].join(' ');
  const large = [...document.querySelectorAll('.kit-big,[data-big]')].filter(seen).flatMap((e) => texts.filter((t) => e.contains(t.e)).flatMap((t) => t.text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => ({ e, n })));
  // A caption of its own says it too: words inside the number's element, or the few beside it.
  const captioned = (e: Element) => [e, e.parentElement!].some((p) => { const t = words(p.textContent).replace(/\d[\d,.]*/g, ' '); return !p.matches('.kit-stage,.kit-stage-body,.kit-step,section,main,body,svg,:has(h1,h2,h3)') && /\p{L}{3,}/u.test(t) && count(t) <= 15; });
  const loose = large.filter(({ e, n }) => !said.replaceAll(',', '').includes(n.replaceAll(',', '')) && !captioned(e)).map(({ n }) => n);
  const PLACE = ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points', 'transform'];
  const lost = new Map<string, number>();
  for (const m of document.querySelectorAll('svg *')) for (const a of PLACE) {
    const bad = m.getAttribute(a)?.match(/NaN|undefined/)?.[0];
    if (bad && !m.closest('defs') && m.checkVisibility({ visibilityProperty: true, opacityProperty: true })) { const what = `<${m.tagName}> has ${bad} in ${a}`; lost.set(what, (lost.get(what) ?? 0) + 1); }
  }
  const charts = [...document.querySelectorAll(':is(.kit-story, .kit-dash) svg[aria-describedby]')].filter(seen);
  const wordless = charts.filter((c) => { const t = c.getAttribute('aria-describedby')!.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '); return !/\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|none)\b/i.test(t); }).map((c) => c.getAttribute('aria-label') ?? 'a chart');
  const pinned = document.querySelector('.kit-story[data-form="scroll"]:not(.still) .kit-stage');
  const told = [...document.querySelectorAll('h1,.stand,.kit-step h2,.kit-step h3,.kit-step p')].filter((e) => !e.closest('.kit-sr,details,.kit-end')).map((e) => count(e.textContent!));
  // The title screen of a scroll story, wherever the page is scrolled to.
  const title: string[] = [];
  const cover = document.querySelector('.kit-title');
  if (story?.getAttribute('data-form') === 'scroll') {
    if (!cover) title.push('the story has none: it opens on its first chart');
    else {
      const tall = cover.getBoundingClientRect().height / innerHeight;
      const cue = cover.querySelector('a[href^="#"]');
      if (!cover.querySelector('h1')) title.push('it holds no h1');
      if (!cover.querySelector('.kit-hook')?.textContent?.trim()) title.push('nothing sells the story: no .kit-hook');
      // Somebody pictured looks into the page. On a phone the picture is above the words.
      const who = cover.querySelector('[data-faces]'), pic = who?.querySelector('img,svg,canvas,video') ?? who;
      if (cover.querySelector('img') && !who) title.push('no data-faces says which way the person in the picture looks (left, right or front)');
      else if (pic && innerWidth >= 860) {
        const b = pic.getBoundingClientRect(), at = (b.left + b.right) / 2 / innerWidth, faces = who!.getAttribute('data-faces');
        const side = at < 0.42 ? 'left' : at > 0.58 ? 'right' : 'centre', want = { right: 'left', left: 'right', front: 'centre' }[faces ?? ''];
        if (side !== want) title.push(want ? `the picture faces ${faces} and stands ${side}: move it to the ${want}` : `data-faces is "${faces}", not left, right or front`);
      }
      if (!cover.querySelector('.kit-title-picture :is(svg, img, canvas, video), .kit-title-picture .kit-big, .kit-title-picture [data-big]')) title.push('.kit-title-picture is empty');
      if (!cue) title.push('nothing says or links to what is below');
      const gap = story!.getBoundingClientRect().top - cover.getBoundingClientRect().bottom;
      if (gap > innerHeight * 0.15) title.push(`${Math.round(gap)}px of page lies between it and the story: make that the story's first beat, so its chart is pinned`);
      const [, second] = story!.querySelectorAll('.kit-step');
      if (second && !story!.classList.contains('still')) {
        // The kit turns to a beat when its top passes this line (kit.js, place).
        const holds = (second.getBoundingClientRect().top - story!.getBoundingClientRect().top) / innerHeight - (innerWidth < 860 ? 0.8 : 0.6);
        if (holds < 0.5) title.push(`the first chart is pinned for only ${Math.max(0, Math.round(holds * 100))}% of a screen before the second beat replaces it: make the first step taller`);
      }
      if (tall < 0.9) title.push(`it fills ${Math.round(tall * 100)}% of the screen, so the next part shows`);
      if (tall > 1.02 || cover.scrollHeight > cover.clientHeight + 2) title.push('it runs past the first screen');
    }
  }
  const board = document.querySelector('.kit-dash');
  const dash = board && {
    over: Math.round(document.documentElement.scrollHeight - innerHeight),
    cut: [...board.querySelectorAll('.kit-panel-body:not(.scrolls)')].filter((b) => b.scrollHeight > b.clientHeight + 2 || b.scrollWidth > b.clientWidth + 2).map((b) => words(b.closest('.kit-panel')?.querySelector('h2')?.textContent)),
    panels: board.querySelectorAll('.kit-panel').length,
    tiles: board.querySelectorAll('.kit-tile').length,
    controls: board.querySelectorAll('.kit-controls :is(select, input:not([type=radio]), fieldset, [role=radiogroup])').length,
    reset: !!board.querySelector('.kit-reset'),
  };
  const quotes = [...document.querySelectorAll('.kit-quote')].map((q) => ({ id: q.getAttribute('data-quote') ?? '', words: words(q.querySelector('blockquote')?.textContent), credit: words(q.querySelector('figcaption')?.textContent) }));
  const looseQuotes = [...document.querySelectorAll('blockquote,q')].filter((q) => !q.closest('.kit-quote')).map((q) => words(q.textContent));
  const deadLinks = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')!).filter((h) => h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1))));
  return {
    title,
    dash,
    hook: words(cover?.querySelector('.kit-hook')?.textContent),
    titleWords: cover ? [...cover.querySelectorAll('h1,p,a')].reduce((n, e) => n + count(e.textContent!), 0) : 0,
    quotes,
    looseQuotes,
    deadLinks: [...new Set(deadLinks)],
    shutLinks: [...document.querySelectorAll('a[href^="#"][tabindex="-1"]')].map((a) => words(a.textContent)).filter((t) => /^skip/i.test(t)),
    paragraphs,
    heading: headings[0] ? { text: words(headings[0].textContent), words: count(headings[0].textContent!) } : null,
    h1: h1 && seen(h1) ? parseFloat(css(h1).fontSize) : null,
    families: [...new Set(texts.map(({ e }) => css(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()))],
    sizes: [...new Set(texts.map((t) => t.px))].sort((a, b) => a - b),
    page: hex(rgb(css(document.body).backgroundColor === 'rgba(0, 0, 0, 0)' ? css(document.documentElement).backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fff' : css(document.documentElement).backgroundColor : css(document.body).backgroundColor)),
    words: paragraphs.reduce((n, p) => n + p.words, 0) + (headings[0] ? count(headings[0].textContent!) : 0),
    paints: paints.map((p) => ({ colour: hex(p.c), outline: p.outline, marks: p.marks, keyed: named.some((n) => close(n.c, p.c) && (!both(p) || n.outline === p.outline)) })),
    scales: [...scales].map(([name, marks]) => ({ name, marks, key: keyOf(name) })),
    brokenMarks: [...lost].map(([what, n]) => `${what}${n > 1 ? `, on ${n} marks` : ''}`),
    beat: beat?.getAttribute('data-step') ?? null,
    big: [...new Set(large.filter(({ e }) => e.closest('.kit-story')).map(({ n }) => n))],
    numbers: [...new Set(loose)],
    tilted: [...new Set(tilted)],
    figures: [...new Set(figures)],
    names,
    greys,
    stage: pinned && css(pinned).position === 'sticky' ? pinned.getBoundingClientRect().height / innerHeight : null,
    wordless,
    dropped: charts.reduce((n, c) => n + Number(c.getAttribute('data-kit-dropped') ?? 0), 0),
    storyWords: told.reduce((a, b) => a + b, 0),
    beats: story ? story.querySelectorAll('.kit-step').length : 0,
  };
}
