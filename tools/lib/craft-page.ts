// What tools/craft-check.ts measures in the page: craft faults that need no taste to see. These functions run in the browser,
// so each is self-contained. A rule would rather miss a fault than report one that isn't there.

export interface Craft {
  rule: string;
  selector: string; // "text.lbl in svg#treeChart": without the words, which change from state to state
  text: string;
  measured: string;
  size: number; // how bad, to keep the worst of the states
}

/** Everything the rules see without touching the page. `scrolled`: only what a stuck element does to the text under it.
 * `first`: the page as it loads. `pointing`: a hover or tap left a crosshair, which may cross anything. */
export function readCraft({ scrolled = false, first = false, pointing = false }: { scrolled?: boolean; first?: boolean; pointing?: boolean } = {}): Craft[] {
  interface Box { left: number; right: number; top: number; bottom: number }
  interface Line { e: Element; text: string; ink: Box; order: number; px: number }
  const found: Craft[] = [];
  const width = document.documentElement.clientWidth, height = innerHeight;
  const words = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const classOf = (e: Element) => words(e.getAttribute('class')).split(' ')[0];
  const plain = (e: Element) => e.tagName.toLowerCase() + (e.id ? `#${e.id}` : classOf(e) ? `.${classOf(e)}` : '');
  const describe = (e: Element) => {
    const holder = e.id ? null : e instanceof SVGElement && e.ownerSVGElement ? e.ownerSVGElement : e.parentElement?.closest('[id]');
    const near = holder && !holder.id && !classOf(holder) ? holder.parentElement?.closest('[id],[class]') : holder;
    return near && near !== document.body && near !== document.documentElement ? `${plain(e)} in ${plain(near)}` : plain(e);
  };
  const add = (rule: string, e: Element, text: string, measured: string, size: number) => found.push({ rule, selector: describe(e), text: words(text).slice(0, 60), measured, size });
  const styles = new Map<Element, CSSStyleDeclaration>();
  const css = (e: Element) => styles.get(e) ?? styles.set(e, getComputedStyle(e)).get(e)!;
  const alpha = (colour: string) => (colour === 'transparent' || colour === 'none' ? 0 : Number(colour.match(/^rgba\(.*, ([\d.]+)\)$/)?.[1] ?? colour.match(/\/ ([\d.]+)\)$/)?.[1] ?? 1));
  const seen = new Map<Element, number>();
  /** 0 to 1: how strongly it is drawn. A label on its way in or out is not a fault. */
  const strength = (e: Element): number => {
    if (!seen.has(e)) {
      const up = e.parentElement ? strength(e.parentElement) : 1;
      seen.set(e, up && css(e).display !== 'none' ? up * Number(css(e).opacity) : 0);
    }
    return seen.get(e)!;
  };
  const shown = (e: Element) => strength(e) > 0.35 && css(e).visibility === 'visible' && e.checkVisibility();
  const overlap = (a: Box, b: Box) => ({ w: Math.min(a.right, b.right) - Math.max(a.left, b.left), h: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) });
  const isIn = (e: Element, sel: string) => !!e.closest(sel);
  const NOT_DRAWN = 'defs,clipPath,mask,pattern,marker,symbol,title,desc,script,style,noscript,option,select';

  /** The nearest thing that cuts what sticks out of it. A 1 px one is text for screen readers only. */
  const clips = (e: Element, how = /hidden|clip/): Element | null => {
    for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) {
      if (n instanceof SVGElement && !(n instanceof SVGSVGElement)) continue;
      if (how.test(css(n).overflowX + css(n).overflowY) || css(n).clipPath !== 'none') return n;
      if (css(n).position === 'fixed') return null;
    }
    return null;
  };
  const scrolls = (e: Element) => {
    for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) if (/auto|scroll/.test(css(n).overflowX + css(n).overflowY)) return n;
    return null;
  };

  // elementsFromPoint skips what the mouse can't hit, and that is not what is painted.
  const hit = Object.assign(document.createElement('style'), { textContent: '*{pointer-events:auto!important}' });
  if (scrolled) document.head.append(hit);

  // Every line of text as the eye sees it: the letters without the space above and below them. ---------------------------
  const lines: Line[] = [];
  const order = new Map<Element, number>([...document.body.querySelectorAll('*')].map((e, i) => [e, i]));
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement!;
    const text = words(n.textContent);
    if (!/[\p{L}\d]/u.test(text) || isIn(e, NOT_DRAWN) || !shown(e)) continue;
    const s = css(e);
    if (e instanceof SVGElement ? s.fill === 'none' || alpha(s.fill) < 0.2 : alpha(s.color) < 0.2) continue;
    const clip = clips(e), box = clip?.getBoundingClientRect();
    if (box && (box.width <= 2 || box.height <= 2)) continue;
    let scale = 1;
    if (e instanceof SVGGraphicsElement) {
      const m = e.getScreenCTM();
      if (m) scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    } else {
      const block = e.closest('*') as HTMLElement;
      if (block.offsetWidth > 20) scale = block.getBoundingClientRect().width / block.offsetWidth;
    }
    if (scale > 0.97 && scale < 1.03) scale = 1; // rounding
    const px = parseFloat(s.fontSize) * scale;
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const mid = (r.top + r.bottom) / 2; // capitals and figures reach about 0.36 of the size either side of the middle
      const tilted = e instanceof SVGElement && r.height > px * 1.6;
      lines.push({ e, text, order: order.get(e)!, px, ink: { left: r.left, right: r.right, top: tilted ? r.top : mid - px * 0.36, bottom: tilted ? r.bottom : mid + px * 0.36 } });
    }
  }
  const tilted = (l: Line) => l.ink.bottom - l.ink.top > l.px;

  // What stands between two things drawn in one place -------------------------------------------------------------------
  /** The outermost holder of a that b is not in. */
  const branch = (a: Element, b: Element) => {
    let n = a;
    while (n.parentElement && !n.parentElement.contains(b)) n = n.parentElement;
    return n;
  };
  /** On the screen, at the middle of a box: something solid is painted over e there, so e can't be seen to clash with anything. */
  const covered = (e: Element, a: Box): boolean => {
    const stack = document.elementsFromPoint((a.left + a.right) / 2, (a.top + a.bottom) / 2);
    const at = stack.findIndex((n) => n === e || e.contains(n));
    if (at < 0) return true; // scrolled out of its box, or not there after all
    return stack.slice(0, at).some((n) => {
      if (!(n instanceof SVGElement)) return alpha(css(n).backgroundColor) > 0.8 && strength(n) > 0.9;
      const b = n.getBoundingClientRect();
      return n.matches('rect,path') && b.width > 60 && b.height > 20 && css(n).fill !== 'none' && alpha(css(n).fill) * Number(css(n).fillOpacity) * strength(n) > 0.8;
    });
  };
  /** a has a solid ground of its own, such as a tooltip's box, that b is not on. */
  const onCard = (a: Line, b: Element): boolean => {
    for (let n: Element | null = a.e; n && !n.contains(b); n = n.parentElement) {
      if (!(n instanceof SVGElement) && (alpha(css(n).backgroundColor) > 0.8 || css(n).backgroundImage !== 'none')) return true;
      if (n instanceof SVGElement && n.parentElement instanceof SVGElement) {
        for (let p = n.previousElementSibling, i = 0; p && i < 8; p = p.previousElementSibling, i++) {
          if (!p.matches('rect,path,circle,ellipse') || alpha(css(p).fill) * Number(css(p).fillOpacity) < 0.8 || css(p).fill === 'none' || !shown(p)) continue;
          const card = p.getBoundingClientRect(), o = overlap(card, a.ink);
          if (o.w >= (a.ink.right - a.ink.left) * 0.8 && o.h >= (a.ink.bottom - a.ink.top) * 0.8 && !p.contains(b) && order.get(p)! > (order.get(b) ?? 0)) return true;
        }
      }
    }
    return false;
  };
  const halo = (e: Element) => css(e).paintOrder.startsWith('stroke') && parseFloat(css(e).strokeWidth) >= 2 && css(e).stroke !== 'none';

  const stuck = (e: Element): Element | null => {
    for (let n: Element | null = e; n && n !== document.body; n = n.parentElement) if (/sticky|fixed/.test(css(n).position)) return n;
    return null;
  };
  const inView = (b: Box) => b.bottom > 0 && b.top < height && b.right > 0 && b.left < width;

  // 1. Text on text, and 10. text on something that stays while the page scrolls ------------------------------------------
  const byTop = [...lines].sort((a, b) => a.ink.top - b.ink.top);
  for (const [i, a] of byTop.entries()) {
    for (let j = i + 1; j < byTop.length && byTop[j].ink.top < a.ink.bottom; j++) {
      const b = byTop[j];
      const { w, h } = overlap(a.ink, b.ink);
      if (w < 3 || h < Math.min(a.px, b.px) * 0.2 || a.e === b.e || tilted(a) || tilted(b)) continue; // a tilted label's box is mostly air
      if (a.text === b.text && Math.abs(a.ink.left - b.ink.left) < 3) continue; // a halo drawn as a second copy
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const sa = stuck(a.e), sb = stuck(b.e);
      const floats = sa !== sb;
      if (floats !== scrolled || (scrolled && !(inView(a.ink) && inView(b.ink)))) continue;
      const both = { left: Math.max(a.ink.left, b.ink.left), right: Math.min(a.ink.right, b.ink.right), top: Math.max(a.ink.top, b.ink.top), bottom: Math.min(a.ink.bottom, b.ink.bottom) };
      if (scrolled ? covered(a.e, both) || covered(b.e, both) : onCard(a, b.e) || onCard(b, a.e)) continue;
      const cutAway = (l: Line) => { const c = clips(l.e, /hidden|clip|auto|scroll/)?.getBoundingClientRect(); return !!c && (overlap(c, l.ink).h < 2 || overlap(c, l.ink).w < 2); };
      if (cutAway(a) || cutAway(b)) continue;
      const [top, under] = floats ? (sa ? [a, b] : [b, a]) : a.order > b.order ? [a, b] : [b, a];
      const share = Math.round((w / Math.min(a.ink.right - a.ink.left, b.ink.right - b.ink.left)) * 100);
      add(scrolled ? 'sticky-cover' : 'text-overlap', top.e, top.text, `over "${under.text.slice(0, 40)}" (${plain(under.e)}), ${Math.min(share, 100)}% of the shorter one's width`, share);
    }
  }
  if (scrolled) {
    // Its marks and pictures too, when nothing solid is behind them.
    const marks = [...document.querySelectorAll('svg')].filter((s) => stuck(s) && shown(s) && inView(s.getBoundingClientRect()));
    for (const svg of marks) {
      const holder = stuck(svg)!;
      const shapes = [...svg.querySelectorAll('circle,rect,path,polygon,ellipse')].filter((m) => !isIn(m, NOT_DRAWN) && shown(m) && css(m).fill !== 'none' && alpha(css(m).fill) > 0.3).map((m) => m.getBoundingClientRect()).filter((b) => b.width > 3 && b.width < 60 && b.height > 3 && b.height < 60);
      for (const l of lines) {
        if (holder.contains(l.e) || stuck(l.e) || !inView(l.ink)) continue;
        const over = shapes.filter((b) => { const o = overlap(b, l.ink); return o.w > 2 && o.h > 3 && !covered(l.e, b); }).length;
        if (over >= 2) add('sticky-cover', svg, l.text, `${over} of its marks are drawn over this text`, over);
      }
    }
    hit.remove();
    return found;
  }

  // 1. A line drawn through a word ------------------------------------------------------------------------------------------
  for (const svg of pointing ? [] : document.querySelectorAll('svg')) {
    if (!shown(svg)) continue;
    const labels = lines.filter((l) => l.e instanceof SVGElement && svg.contains(l.e) && !tilted(l));
    if (!labels.length) continue;
    for (const line of svg.querySelectorAll<SVGGeometryElement>('line,polyline,path')) {
      const s = css(line);
      if (isIn(line, NOT_DRAWN) || !shown(line) || s.stroke === 'none' || alpha(s.stroke) * Number(s.strokeOpacity) * strength(line) < 0.35 || parseFloat(s.strokeWidth) < 0.5) continue;
      if (line.tagName === 'path' && s.fill !== 'none' && alpha(s.fill) > 0) continue; // an area or a mark
      const box = line.getBoundingClientRect();
      const grid = Math.min(box.width, box.height) < 1 && Math.max(box.width / svg.getBoundingClientRect().width, box.height / svg.getBoundingClientRect().height) > 0.5;
      const near = labels.filter((l) => overlap({ left: box.left - 1, right: box.right + 1, top: box.top - 1, bottom: box.bottom + 1 }, l.ink).h > 0 && box.left < l.ink.right && box.right > l.ink.left);
      const m = near.length ? line.getScreenCTM() : null;
      if (!m) continue;
      const long = line.getTotalLength(), scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      const steps = Math.min(4_000, Math.ceil(long * scale));
      const points = Array.from({ length: steps + 1 }, (_, i) => line.getPointAtLength((long * i) / steps).matrixTransform(m));
      for (const l of near) {
        const later = order.get(line)! > l.order;
        if (!later && (grid || halo(l.e) || onCard(l, line))) continue; // a gridline behind it, or the line stops at the word
        const { left, right, top, bottom } = l.ink;
        const through = points.filter((p) => p.x > left + 2 && p.x < right - 2 && p.y > top + 1.5 && p.y < bottom - 1.5);
        if (!through.length) continue;
        const across = Math.max(...through.map((p) => p.x)) - Math.min(...through.map((p) => p.x));
        const down = Math.max(...through.map((p) => p.y)) - Math.min(...through.map((p) => p.y));
        if (across < Math.min(8, (right - left) * 0.5) && down < (bottom - top - 3) * 0.8) continue; // it only touches a letter
        add('text-overlap', l.e, l.text, `${plain(line)} runs through it for ${Math.round(Math.max(across, down))}px${later ? ', drawn on top' : ''}`, Math.max(across, down));
      }
    }
  }

  // 1. Labels of one kind so close that they read as one, which text-overlap can't see ------------------------------------
  const labels = byTop.filter((l) => l.e instanceof SVGElement && !tilted(l) && /\p{L}/u.test(l.text));
  for (const [i, a] of labels.entries()) for (let j = i + 1; j < labels.length && labels[j].ink.top < a.ink.bottom; j++) {
    const b = labels[j], { w, h } = overlap(a.ink, b.ink), of = (l: Line) => l.e.closest('text');
    if (w > 0 || w < -a.px * 0.5 || h < a.px * 0.4 || of(a) === of(b) || of(a)?.ownerSVGElement !== of(b)?.ownerSVGElement || classOf(of(a)!) !== classOf(of(b)!) || Math.abs(a.px - b.px) > 0.5) continue; // a name and its value differ in class or size
    if (onCard(a, b.e) || onCard(b, a.e)) continue;
    add('label-crowd', a.e, a.text, `${Math.max(0, -w).toFixed(0)}px from "${b.text.slice(0, 40)}" on the same line`, a.px + w);
  }

  // 2. Text that is cut off -------------------------------------------------------------------------------------------------
  for (const l of lines) {
    const { ink } = l;
    const clip = clips(l.e), scroller = scrolls(l.e);
    if (clip && !(scroller && clip.contains(scroller) && clip !== scroller)) {
      const c = clip.getBoundingClientRect();
      const out = { left: c.left - ink.left, right: ink.right - c.right, top: c.top - ink.top, bottom: ink.bottom - c.bottom };
      const [side, by] = Object.entries(out).sort((a, b) => b[1] - a[1])[0];
      const whole = overlap(c, ink).w <= 2 || overlap(c, ink).h <= 2; // all of it is out of sight: closed, or a slide that waits
      if (by > 2 && !whole) {
        const dots = css(clip).textOverflow === 'ellipsis';
        add('text-clipped', l.e, l.text, `${Math.round(by)}px cut off at the ${side} by ${plain(clip)}${dots ? ' (ends in ...)' : ''}`, by);
        continue;
      }
      if (whole) continue;
    }
    if (scroller) continue;
    const off = Math.max(ink.right - width, -ink.left);
    if (off > 2 && ink.left < width && ink.right > 0) {
      add('text-clipped', l.e, l.text, `${Math.round(off)}px past the edge of the screen`, off);
      continue;
    }
    // Past the edge of the panel it belongs to.
    for (let n: Element | null = l.e; n && n !== document.body; n = n.parentElement) {
      if (n instanceof SVGElement && !(n instanceof SVGSVGElement)) continue;
      if (/absolute|fixed/.test(css(n).position) || css(n).float !== 'none') break;
      const s = css(n), sides = parseFloat(s.borderRightWidth) >= 1 && parseFloat(s.borderLeftWidth) >= 1 && alpha(s.borderRightColor) > 0.1;
      if (n instanceof SVGElement || /inline|contents/.test(css(n).display) || !sides) continue;
      const by = Math.max(ink.right - n.getBoundingClientRect().right, n.getBoundingClientRect().left - ink.left);
      if (by > 2) add('text-clipped', l.e, l.text, `${Math.round(by)}px past the border of ${plain(n)}`, by);
      break;
    }
  }

  // 3. Text too small to read -----------------------------------------------------------------------------------------------
  for (const l of lines) if (l.px < 11.9 && !isIn(l.e, 'sup,sub')) add('font-floor', l.e, l.text, `${l.px.toFixed(1)}px as drawn`, 12 - l.px);

  // 4. One word alone on a heading's last line --------------------------------------------------------------------------------
  for (const h of document.querySelectorAll('h1,h2,h3,h4,[role=heading]')) {
    if (!shown(h)) continue;
    const rows: { top: number; bottom: number; left: number; right: number; words: string[] }[] = [];
    const within = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let n = within.nextNode(); n; n = within.nextNode()) {
      if (!shown(n.parentElement!)) continue;
      for (const m of n.textContent!.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const b = r.getBoundingClientRect();
        if (!b.width) continue;
        const row = rows.find((o) => Math.min(o.bottom, b.bottom) - Math.max(o.top, b.top) > b.height * 0.5);
        if (row) { row.words.push(m[0]); row.left = Math.min(row.left, b.left); row.right = Math.max(row.right, b.right); }
        else rows.push({ top: b.top, bottom: b.bottom, left: b.left, right: b.right, words: [m[0]] });
      }
    }
    const last = rows.sort((a, b) => a.top - b.top).at(-1);
    const widest = Math.max(...rows.map((r) => r.right - r.left));
    if (last && rows.length > 1 && last.words.length === 1 && rows.at(-2)!.words.length > 2 && last.right - last.left < widest * 0.4) add('orphan-word', h, h.textContent!, `"${last.words[0]}" is alone on line ${rows.length}`, 1);
  }

  // 5. Marks of one kind on top of each other ---------------------------------------------------------------------------------
  for (const svg of document.querySelectorAll('svg')) {
    if (!shown(svg)) continue;
    const kinds = new Map<string, { e: Element; b: DOMRect }[]>();
    for (const e of svg.querySelectorAll('circle,rect,path,polygon,use')) {
      if (isIn(e, NOT_DRAWN) || !shown(e) || strength(e) < 0.5) continue;
      const s = css(e), b = e.getBoundingClientRect();
      const filled = s.fill !== 'none' && alpha(s.fill) * Number(s.fillOpacity) > 0.5;
      if (!filled || b.width < 4 || b.height < 4 || b.width > 60 || b.height > 60) continue; // an area, a background, a hit target
      const kind = `${e.tagName === 'rect' ? 'rect' : 'dot'}.${classOf(e)}`;
      kinds.set(kind, [...(kinds.get(kind) ?? []), { e, b }]);
    }
    for (const [, marks] of kinds) {
      if (marks.length < 5) continue;
      const hit = marks.filter((a, i) => marks.some((b, j) => {
        if (i === j || a.e.parentElement === b.e.parentElement && Math.abs(a.b.left + a.b.right - b.b.left - b.b.right) < 1 && Math.abs(a.b.top + a.b.bottom - b.b.top - b.b.bottom) < 1) return false; // a dot drawn as two rings
        const { w, h } = overlap(a.b, b.b);
        return w > 0 && h > 0 && w * h > Math.min(a.b.width * a.b.height, b.b.width * b.b.height) * 0.45;
      }));
      const share = hit.length / marks.length;
      if (hit.length >= 4 && share >= 0.1) add('mark-overlap', marks[0].e, svg.getAttribute('aria-label') ?? '', `${hit.length} of ${marks.length} marks (${Math.round(share * 100)}%) are about half covered or more`, share);
    }
  }

  // 6. What the first screen shows ----------------------------------------------------------------------------------------------
  if (first) {
    const heading = [...document.querySelectorAll('h1,h2,[role=heading]')].find((h) => { const b = h.getBoundingClientRect(); return shown(h) && b.width > 50 && b.top >= 0 && b.bottom <= height; });
    if (!heading) add('first-screen', document.body, '', 'no headline on it', 1);
    const charts = [...document.querySelectorAll('svg,canvas,[role=img],[role=group],figure,ol,ul,div')].filter((e) => {
      const b = e.getBoundingClientRect();
      if (b.width < 200 || b.height < 80 || !shown(e)) return false;
      if (e.matches('canvas')) return true;
      if (e.matches('svg')) return e.querySelectorAll('rect,circle,path,line,polygon,use').length >= 5;
      // Bars and tiles made of HTML: five or more empty coloured boxes, and no smaller holder of them all.
      const boxes = [...e.querySelectorAll('span,i,div,b,button')].filter((m) => !m.childElementCount && !words(m.textContent) && alpha(css(m).backgroundColor) > 0.2 && m.getBoundingClientRect().width > 3 && m.getBoundingClientRect().height > 5);
      return boxes.length >= 5 && ![...e.children].some((c) => boxes.every((m) => c.contains(m)));
    }).map((e) => ({ e, b: e.getBoundingClientRect() })).sort((a, b) => a.b.top - b.b.top);
    const share = (b: DOMRect) => (Math.min(b.bottom, height) - Math.max(b.top, 0)) / Math.min(b.height, height);
    if (charts.length && !charts.some(({ b }) => share(b) >= 0.3)) {
      const { e, b } = charts[0];
      add('first-screen', e, e.getAttribute('aria-label') ?? '', b.top >= height ? `the first chart starts at ${Math.round(b.top)}px, below a ${height}px screen` : `only ${Math.round(share(b) * 100)}% of the first chart is on it (starts at ${Math.round(b.top)}px)`, 1);
    }
  }

  // 7. A panel that ends in empty space beside a full one -------------------------------------------------------------------------
  const contentBottom = (panel: Element) => {
    let low = 0;
    for (const l of lines) if (panel.contains(l.e)) low = Math.max(low, l.ink.bottom);
    for (const m of panel.querySelectorAll('img,canvas,video,button,input,select,svg :is(rect,circle,path,line,polygon,use),div,span,i')) {
      if (isIn(m, NOT_DRAWN) || !shown(m)) continue;
      const drawn = m instanceof SVGElement ? css(m).fill !== 'none' && alpha(css(m).fill) > 0.05 || css(m).stroke !== 'none' : m.matches('img,canvas,video,button,input,select') || !m.childElementCount && alpha(css(m).backgroundColor) > 0.05;
      if (drawn) low = Math.max(low, m.getBoundingClientRect().bottom);
    }
    return low;
  };
  const panels = [...document.querySelectorAll('div,section,article,aside,figure,li')].filter((e) => {
    const s = css(e), b = e.getBoundingClientRect();
    return b.height > 200 && b.width > 150 && b.width < width * 0.9 && shown(e) && !isIn(e, 'svg') && ((parseFloat(s.borderBottomWidth) >= 1 && parseFloat(s.borderTopWidth) >= 1) || alpha(s.backgroundColor) > 0.1 && s.backgroundColor !== css(e.parentElement!).backgroundColor);
  });
  const gap = (e: Element) => e.getBoundingClientRect().bottom - contentBottom(e);
  for (const p of panels) {
    const b = p.getBoundingClientRect(), empty = gap(p);
    if (empty <= 100 || empty < b.height * 0.15) continue;
    const full = [...p.parentElement!.children].find((o) => { const c = o.getBoundingClientRect(); return o !== p && shown(o) && c.height > 150 && overlap(b, c).h > b.height * 0.5 && overlap(b, c).w <= 0 && gap(o) < c.height * 0.12; });
    if (full) add('dead-space', p, p.querySelector('h1,h2,h3,h4')?.textContent ?? '', `the bottom ${Math.round(empty)}px of ${Math.round(b.height)}px is empty while ${plain(full)} beside it is full`, empty);
  }

  // 9. The same number said three times on one screen --------------------------------------------------------------------------------
  const said = new Map<string, { e: Element; y: number; text: string }[]>();
  for (const block of document.querySelectorAll('h1,h2,h3,h4,p,li,dd,dt,figcaption,blockquote,strong,b,span,div')) {
    if (isIn(block, 'svg,table,button,a,label,select,nav,details,[role=table],[role=grid],[role=status]') || !shown(block)) continue;
    const own = words([...block.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE || (n instanceof Element && css(n).display === 'inline')).map((n) => n.textContent).join(''));
    if (!own || css(block).display === 'inline' || clips(block) && clips(block)!.getBoundingClientRect().width <= 2) continue;
    for (const [n] of own.matchAll(/(?<![\d.,])\d[\d,]*(?:\.\d+)?(?:%| (?:million|billion|thousand)\b)?/g)) {
      const digits = n.replace(/[^\d.]/g, '').replace(/^0\.0*/, '').replace('.', '');
      if (digits.length < 3 || /^(1[789]|20)\d\d$/.test(n)) continue; // short, or a year
      said.set(n, [...(said.get(n) ?? []), { e: block, y: block.getBoundingClientRect().top, text: own }]);
    }
  }
  for (const [n, all] of said) {
    const near = all.filter((a) => a.y >= all[0].y && a.y < all[0].y + height);
    if (new Set(near.map((a) => a.e)).size >= 3) add('repeat-number', near[0].e, n, `said ${near.length} times within one screen: ${near.map((a) => `"${a.text.slice(0, 40)}"`).join(', ')}`, near.length);
  }

  // 13. Something that opens but looks like plain text --------------------------------------------------------------------------------
  for (const t of document.querySelectorAll('details > summary, button[aria-expanded], [role=button][aria-expanded]')) {
    const s = css(t);
    if (!shown(t) || t instanceof SVGElement || clips(t) && clips(t)!.getBoundingClientRect().width <= 2) continue;
    const marker = t.matches('summary') && s.display === 'list-item' && s.listStyleType !== 'none';
    const drawn = ['::before', '::after'].some((p) => { const c = getComputedStyle(t, p); return !/^(none|normal|"")$/.test(c.content) || (c.content === '""' && (parseFloat(c.borderRightWidth) > 0 || c.backgroundImage !== 'none' || c.maskImage !== 'none')); });
    const boxed = [t, ...t.children].some((e) => { const c = css(e); return c.textDecorationLine.includes('underline') || parseFloat(c.borderBottomWidth) >= 1 && alpha(c.borderBottomColor) > 0.1 || alpha(c.backgroundColor) > 0.05 && c.backgroundColor !== css(t.parentElement!).backgroundColor; });
    if (!marker && !drawn && !boxed && !t.querySelector('svg,img') && !/[▸▾▼▲▶►◂⌄⌃›»+−–×↓↑…]|\.\.\.$/.test(t.textContent!)) add('invisible-toggle', t, t.textContent!, 'opens something, but has no triangle, underline, border or background', 1);
  }
  return found;
}

/** 8. Visible controls outside the charts: how many, in how many groups (a set of buttons for one choice is one), and how many are in the first two screens. */
export function countControls(): { total: number; groups: number; early: number } {
  const all = [...document.querySelectorAll<HTMLElement>('button,select,input:not([type=hidden]),textarea,summary,[role=button],[role=slider],[role=switch],[role=combobox]')].filter((e) => {
    const b = e.getBoundingClientRect();
    return b.width > 2 && b.height > 2 && !e.closest('svg,table,nav') && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  });
  const group = (e: Element) => e.closest('[role=group],[role=radiogroup],[role=tablist],fieldset') ?? (e.parentElement!.querySelectorAll(':scope > button').length > 1 && e.matches('button') ? e.parentElement! : e);
  return { total: all.length, groups: new Set(all.map(group)).size, early: new Set(all.filter((e) => e.getBoundingClientRect().top + scrollY < innerHeight * 2).map(group)).size };
}

/** The tip on show, and the heading it hides. Null with no tip. */
export function tipCover(): { covers: string | null } | null {
  const tip = [...document.querySelectorAll('.kit-tip,[role=tooltip]')].find((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 20 && e.textContent!.trim());
  if (!tip) return null;
  const t = tip.getBoundingClientRect();
  const hid = [...document.querySelectorAll('.kit-stage h2,.kit-stage h3,.kit-stage-head,.kit-step.on h2')].find((e) => {
    const r = e.getBoundingClientRect(), w = Math.min(t.right, r.right) - Math.max(t.left, r.left), h = Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top);
    return !tip.contains(e) && e.textContent!.trim() && e.checkVisibility() && w > 0 && h > 0 && w * h > r.width * r.height * 0.3;
  });
  return { covers: hid ? hid.tagName.toLowerCase() + (hid.classList[0] ? `.${hid.classList[0]}` : '') : null };
}
