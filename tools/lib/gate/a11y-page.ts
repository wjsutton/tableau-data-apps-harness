// What the Accessibility Gate reads from the page about its charts. These functions run in the browser, so each is
// self-contained. They only measure: tools/lib/gate/a11y.ts decides what is wrong.
// A chart is an svg or canvas of at least 80 x 40 px, a table or grid whose cells are coloured by value, or a group of at
// least five empty coloured boxes (bars and dots made of HTML).

export interface MarkGroup {
  family: string; // "rect.bar"
  colour: string; // hex, as it looks on its background
  ratio: number; // the best of its fill and its outline against the background
  background: string;
  count: number;
  context: string | null; // the reason in data-a11y-context
}

export interface TextGroup {
  element: string;
  colour: string;
  background: string;
  ratio: number;
  needs: number; // 4.5, or 3 for large text
  count: number;
}

export interface ChartFacts {
  element: string;
  kind: 'svg' | 'canvas' | 'table' | 'html';
  named: boolean;
  alternative: boolean;
  marks: MarkGroup[];
  text: TextGroup[];
  unlabelled: string[]; // colours with no words next to them, and no other difference
  unread: string[]; // what can't be measured
}

export function readCharts(): ChartFacts[] {
  type Rgb = [number, number, number];
  type Rgba = [number, number, number, number];
  const MIN_W = 80, MIN_H = 40;
  const DECORATIVE = /(^|[-_\s])(axis|axes|grid|gridlines?|ticks?|domain|guides?|rules?|bands?|background|bg|backdrop|frame|hit|hitbox|overlay|crosshair|divider|separator)([-_\s]|$)/i;
  const SHAPES = 'path,rect,circle,ellipse,line,polyline,polygon';
  const NOT_DRAWN = 'defs,clipPath,mask,pattern,marker,symbol';

  // Colours -------------------------------------------------------------------------------------------------------------
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  const parsed = new Map<string, Rgba>();
  const rgba = (css: string): Rgba => {
    let c = parsed.get(css);
    if (!c) {
      const m = css.match(/^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/);
      if (m) c = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
      else { // oklch(), color() and so on: let the browser draw it
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = css;
        pen.fillRect(0, 0, 1, 1);
        const d = pen.getImageData(0, 0, 1, 1).data;
        c = [d[0], d[1], d[2], d[3] / 255];
      }
      parsed.set(css, c);
    }
    return c;
  };
  const over = ([r, g, b, a]: Rgba, under: Rgb, opacity = 1): Rgb => [r, g, b].map((v, i) => v * a * opacity + under[i] * (1 - a * opacity)) as Rgb;
  const light = (c: Rgb) => {
    const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: Rgb, b: Rgb) => {
    const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const hex = (c: Rgb) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  // Elements ------------------------------------------------------------------------------------------------------------
  const words = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const classOf = (e: Element) => words(e.getAttribute('class')).split(' ')[0];
  const family = (e: Element) => e.tagName.toLowerCase() + (classOf(e) ? `.${classOf(e)}` : '');
  /** "svg.lines", or for a bare one "svg in div#pace". No labels: they can change from one state to the next. */
  const describe = (e: Element): string => {
    const own = e.tagName.toLowerCase() + (e.id ? `#${e.id}` : classOf(e) ? `.${classOf(e)}` : '');
    const holder = e.id || classOf(e) ? null : e.parentElement?.closest('[id],[class]');
    return holder && holder !== document.body && holder !== document.documentElement ? `${own} in ${describe(holder)}` : own;
  };
  const shown = (e: Element) => {
    const b = e.getBoundingClientRect();
    return (b.width > 0 || b.height > 0) && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  };
  const big = (e: Element) => {
    const b = e.getBoundingClientRect();
    return b.width >= MIN_W && b.height >= MIN_H && shown(e);
  };
  const opacityOf = (e: Element) => {
    let o = 1;
    for (let n: Element | null = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  };
  const reason = (e: Element) => words(e.closest('[data-a11y-context]')?.getAttribute('data-a11y-context')) || null;

  /** The page's own colour behind an element: every background from the first solid one down. Null behind a picture or gradient. */
  const behind = new Map<Element, Rgb | null>();
  const backdrop = (e: Element | null): Rgb | null => {
    if (!e) return [255, 255, 255];
    if (!behind.has(e)) {
      const s = getComputedStyle(e);
      const own = rgba(s.backgroundColor);
      const below = own[3] === 1 ? ([0, 0, 0] as Rgb) : backdrop(e.parentElement);
      behind.set(e, s.backgroundImage !== 'none' || !below ? null : over(own, below));
    }
    return behind.get(e)!;
  };

  // Names and text alternatives -----------------------------------------------------------------------------------------
  const idsText = (e: Element, attr: string) => words((e.getAttribute(attr) ?? '').split(/\s+/).map((id) => (id && document.getElementById(id)?.textContent) || '').join(' '));
  const nameOf = (e: Element) =>
    idsText(e, 'aria-labelledby') || words(e.getAttribute('aria-label')) || words(e.querySelector(':scope > title, :scope > figcaption, :scope > caption')?.textContent);
  const HOLDS_CHART = 'figure,[role=img],[role=figure],[role=group],[role=graphics-document],[role=application],[role=grid],[role=table],table';
  const SECTION = 'figure,section,article,[role=region],[role=group],[role=figure]';
  const chain = (e: Element, also = '') => {
    const list = [e];
    for (let n = e.parentElement; n; n = n.parentElement) if (n.matches(HOLDS_CHART + also)) list.push(n);
    return list;
  };
  const reachable = (e: Element) => !e.closest('[aria-hidden="true"]') && (e.checkVisibility({ visibilityProperty: true }) || !!e.closest('details'));
  const tableNear = (e: Element) => {
    const scope = e.closest(SECTION);
    return !!scope && [...scope.querySelectorAll('table,[role=table],[role=grid]')].some((t) => t !== e && !t.contains(e) && reachable(t) && t.querySelectorAll('tr,[role=row]').length > 1);
  };
  /** A summary is at least 40 characters tied to the chart, other than its name. */
  const summary = (e: Element) => {
    const name = nameOf(e);
    return [idsText(e, 'aria-describedby'), idsText(e, 'aria-details'), words(e.getAttribute('aria-description')), words(e.querySelector(':scope > desc')?.textContent), words(e.querySelector(':scope > figcaption')?.textContent)]
      .some((t) => t.length >= 40 && t !== name);
  };
  const access = (e: Element) => {
    const up = chain(e);
    const inTable = !!e.parentElement?.closest('table,[role=grid],[role=table]'); // a sparkline: its row has the numbers
    const table = tableNear(e);
    const hidden = !!e.closest('[aria-hidden="true"]');
    return { named: inTable || (hidden && table) || up.some((n) => !!nameOf(n)), alternative: inTable || table || up.some(summary) };
  };

  // Marks ---------------------------------------------------------------------------------------------------------------
  interface Mark { e: Element; colour: Rgb; ratio: number; background: Rgb }
  const group = (marks: Mark[]): MarkGroup[] => {
    const groups = new Map<string, MarkGroup>();
    for (const m of marks) {
      const g = { family: family(m.e), colour: hex(m.colour), ratio: m.ratio, background: hex(m.background), count: 1, context: reason(m.e) };
      const key = JSON.stringify([g.family, g.colour, g.background, g.context, g.ratio.toFixed(1)]);
      const seen = groups.get(key);
      if (seen) seen.count++;
      else groups.set(key, g);
    }
    return [...groups.values()];
  };
  const textGroups = () => {
    const groups = new Map<string, TextGroup>();
    return {
      add(e: Element, colour: Rgb, background: Rgb, px: number, bold: boolean) {
        const needs = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
        const g = { element: family(e), colour: hex(colour), background: hex(background), ratio: contrast(colour, background), needs, count: 1 };
        const key = JSON.stringify([g.element, g.colour, g.background, g.needs]);
        const seen = groups.get(key);
        if (seen) seen.count++;
        else groups.set(key, g);
      },
      list: () => [...groups.values()],
    };
  };

  /** Colours that nothing but the colour explains: no words beside a mark or a legend swatch, no same-coloured label, no dash. */
  const unlabelledColours = (chart: Element, marks: Mark[]): string[] => {
    const scope = chart.closest(SECTION) ?? chart.parentElement ?? chart;
    const texts: { b: DOMRect; colour: string }[] = [];
    const walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n && texts.length < 2_000; n = walk.nextNode()) {
      if (!/\p{L}{2}/u.test(n.textContent!) || !n.parentElement || !shown(n.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const s = getComputedStyle(n.parentElement);
      texts.push({ b: range.getBoundingClientRect(), colour: hex(over(rgba(n.parentElement instanceof SVGElement && s.fill.startsWith('rgb') ? s.fill : s.color), [255, 255, 255])) });
    }
    const swatches = [...scope.querySelectorAll<Element>(`span,i,div,b,${SHAPES}`)].slice(0, 5_000).flatMap((e) => {
      const b = e.getBoundingClientRect();
      if (!b.width || b.width > 40 || b.height > 40 || words(e.textContent) || !shown(e)) return [];
      const s = getComputedStyle(e);
      const svg = e instanceof SVGElement;
      const paint = svg ? (s.fill === 'none' ? s.stroke : s.fill) : s.backgroundColor;
      return /^(rgb|color|okl)/.test(paint) && rgba(paint)[3] > 0 ? [{ b, colour: hex(over(rgba(paint), [255, 255, 255])) }] : [];
    });
    const near = (a: DOMRect, b: DOMRect) => a.left - 24 < b.right && b.left - 24 < a.right && a.top - 12 < b.bottom && b.top - 12 < a.bottom;
    const dashes = new Map<string, Set<string>>();
    for (const m of marks) {
      const k = hex(m.colour);
      dashes.set(k, (dashes.get(k) ?? new Set()).add(`${m.e.tagName} ${getComputedStyle(m.e).strokeDasharray}`));
    }
    const all = [...dashes];
    return all.filter(([colour, look]) => {
      if (all.every(([other, theirs]) => other === colour || [...look].every((l) => !theirs.has(l)))) return false;
      if (texts.some((t) => t.colour === colour)) return false;
      const boxes = [...marks.filter((m) => hex(m.colour) === colour).slice(0, 40).map((m) => m.e.getBoundingClientRect()), ...swatches.filter((s) => s.colour === colour).map((s) => s.b)];
      return !boxes.some((b) => texts.some((t) => near(b, t.b)));
    }).map(([colour]) => colour);
  };

  const readSvg = (svg: SVGSVGElement): ChartFacts | null => {
    const box = svg.getBoundingClientRect();
    const unread = new Set<string>();
    const page = backdrop(svg);
    if (!page) unread.add('contrast on a picture or gradient background');
    const base: Rgb = page ?? [255, 255, 255];
    const inked: { e: SVGGeometryElement; b: DOMRect; fill: Rgba | null; opacity: number; isBackdrop: boolean }[] = [];
    const marks: Mark[] = [];
    const paint = (css: string, alpha: string): Rgba[] => {
      if (css === 'none') return [];
      const ref = css.match(/url\("?#([^")]+)"?\)/);
      const found = ref ? [...(document.getElementById(ref[1])?.querySelectorAll('stop') ?? [])].map((s) => rgba(getComputedStyle(s).stopColor)) : [rgba(css)];
      if (ref && !found.length) unread.add('contrast of patterned fills');
      return found.map(([r, g, b, a]) => [r, g, b, a * Number(alpha)] as Rgba).filter((c) => c[3] > 0.02);
    };
    const hasPoint = (s: (typeof inked)[number], x: number, y: number) => {
      if (x < s.b.left || x > s.b.right || y < s.b.top || y > s.b.bottom) return false;
      const m = s.e.getScreenCTM();
      return !!m && s.e.isPointInFill(new DOMPoint(x, y).matrixTransform(m.inverse()));
    };
    /** The colour under a point, from the shapes drawn so far. Only backdrops, or every filled shape. */
    const under = (x: number, y: number, all: boolean): Rgb => inked.reduce((c, s) => (s.fill && (all || s.isBackdrop) && hasPoint(s, x, y) ? over(s.fill, c, s.opacity) : c), base);

    const text = textGroups();
    let drawn = 0;
    for (const e of svg.querySelectorAll<SVGGraphicsElement>(`${SHAPES},text`)) {
      if (e.closest(NOT_DRAWN) || !shown(e)) continue;
      const s = getComputedStyle(e);
      const b = e.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      const opacity = opacityOf(e);
      if (e.tagName === 'text') {
        if (!words(e.textContent)) continue;
        const m = e.getScreenCTM();
        const scale = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1;
        const [halo] = s.paintOrder.startsWith('stroke') && parseFloat(s.strokeWidth) >= 2 ? paint(s.stroke, s.strokeOpacity) : [];
        let ground = under(x, y, true);
        if (halo) ground = over(halo, ground, opacity);
        if (!page && !halo) continue;
        const leaves = [...e.querySelectorAll('tspan')].filter((t) => words(t.textContent) && !t.querySelector('tspan'));
        for (const t of leaves.length ? leaves : [e]) {
          const own = getComputedStyle(t);
          for (const c of paint(own.fill, own.fillOpacity).slice(0, 1)) text.add(e, over(c, ground, opacity), ground, parseFloat(own.fontSize) * scale, Number(own.fontWeight) >= 700);
        }
        continue;
      }
      const fills = e.tagName === 'line' ? [] : paint(s.fill, s.fillOpacity);
      const strokes = parseFloat(s.strokeWidth) >= 0.5 ? paint(s.stroke, s.strokeOpacity) : [];
      if ((!fills.length && !strokes.length) || opacity < 0.02) continue;
      const isBackdrop = e.tagName === 'rect' && b.width * b.height >= box.width * box.height * 0.5;
      let name = '';
      for (let n: Element | null = e; n && n !== svg; n = n.parentElement) name += ` ${n.getAttribute('class') ?? ''} ${n.id}`;
      const straight = e.tagName === 'line' && (b.width < 1.5 + parseFloat(s.strokeWidth) || b.height < 1.5 + parseFloat(s.strokeWidth));
      const guide = straight && (b.width >= box.width * 0.6 || b.height >= box.height * 0.6 || Math.max(b.width, b.height) <= 10); // a gridline or a tick
      if (!isBackdrop && !guide && !DECORATIVE.test(name) && page) {
        drawn++;
        // Against the page, and, for a dot on a bar, against the bar. A line's middle says nothing about what is under it.
        const own = { e: e as unknown as SVGGeometryElement, b, fill: null, opacity, isBackdrop };
        const grounds = [under(x, y, false), ...(fills.length && hasPoint(own, x, y) ? [under(x, y, true)] : [])];
        const tries = [...fills, ...strokes].flatMap((c) => grounds.map((g) => ({ e, colour: over(c, g, opacity), ratio: contrast(over(c, g, opacity), g), background: g })));
        marks.push(tries.reduce((best, t) => (t.ratio > best.ratio ? t : best)));
      } else if (!isBackdrop && !guide) drawn++;
      if (fills.length) inked.push({ e: e as unknown as SVGGeometryElement, b, fill: fills[0], opacity, isBackdrop });
    }
    if (drawn < 3 && !(drawn && svg.querySelectorAll('text').length > 2)) return null; // an icon
    return { element: describe(svg), kind: 'svg', ...access(svg), marks: group(marks), text: text.list(), unlabelled: unlabelledColours(svg, marks), unread: [...unread] };
  };

  /** A table whose cells are coloured by value: the colour changes along rows and down columns, so it isn't striping. */
  const readTable = (table: Element): ChartFacts | null => {
    const rows = [...table.querySelectorAll('tr,[role=row]')].map((r) => [...r.querySelectorAll<HTMLElement>(':scope > td, :scope > [role=gridcell], :scope > [role=cell]')]).filter((r) => r.length > 1);
    const bg = (c: Element) => getComputedStyle(c).backgroundColor;
    const varies = (cells: Element[]) => new Set(cells.map(bg)).size > 1;
    const columns = (rows[0] ?? []).map((_, i) => rows.flatMap((r) => r[i] ?? []));
    if (rows.length < 3 || rows.filter(varies).length < rows.length * 0.3 || columns.filter(varies).length < 2) return null;
    const marks: Mark[] = [];
    const text = textGroups();
    let told = 0;
    for (const cell of rows.flat()) {
      const s = getComputedStyle(cell);
      const ground = backdrop(cell.parentElement);
      if (rgba(s.backgroundColor)[3] === 0 || !ground || s.backgroundImage !== 'none' || !shown(cell)) continue;
      if (/\p{L}{2}/u.test(cell.textContent!) && !cell.getAttribute('aria-label')) continue; // a label, such as a name
      const opacity = opacityOf(cell);
      const colour = over(rgba(s.backgroundColor), ground, opacity);
      const border = ['Top', 'Left'].filter((side) => parseFloat(s[`border${side}Width` as 'borderTopWidth']) >= 1).map((side) => over(rgba(s[`border${side}Color` as 'borderTopColor']), ground, opacity));
      marks.push({ e: cell, colour, ratio: Math.max(...[colour, ...border].map((c) => contrast(c, ground))), background: ground });
      if (/[\p{L}\d]/u.test(cell.textContent + (cell.getAttribute('aria-label') ?? ''))) told++;
      const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const p = n.parentElement!;
        const ps = getComputedStyle(p);
        if (!words(n.textContent) || !shown(p) || p.getBoundingClientRect().width <= 1) continue;
        const own = backdrop(p);
        if (own) {
          const g = over([...own, 1], ground, opacity);
          text.add(p, over(rgba(ps.color), g, opacityOf(p)), g, parseFloat(ps.fontSize), Number(ps.fontWeight) >= 700);
        }
      }
    }
    if (marks.length < 12) return null;
    const cellsTell = told >= marks.length * 0.8;
    return {
      element: describe(table), kind: 'table', named: !!nameOf(table), alternative: cellsTell || summary(table) || tableNear(table),
      marks: group(marks), text: text.list(), unlabelled: cellsTell ? [] : unlabelledColours(table, marks), unread: [],
    };
  };

  /** Bars, dots and cells made of empty HTML boxes, by the nearest element that holds at least five. */
  const readHtml = (): ChartFacts[] => {
    const boxes = [...document.querySelectorAll<HTMLElement>('body :is(div,span,i,b,li,td)')].filter((e) => {
      if (e.childElementCount || words(e.textContent)) return false;
      const b = e.getBoundingClientRect();
      if (Math.min(b.width, b.height) < 3 || rgba(getComputedStyle(e).backgroundColor)[3] < 0.02 || !shown(e)) return false;
      return !e.closest('button,a,label,select,summary,svg,[role=button],[role=tab]') && !DECORATIVE.test(`${e.className} ${e.parentElement?.className ?? ''}`);
    });
    const held = new Map<Element, number>();
    for (const e of boxes) for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) held.set(n, (held.get(n) ?? 0) + 1);
    const charts = new Map<Element, HTMLElement[]>();
    for (const e of boxes) {
      let n = e.parentElement;
      while (n && n !== document.body && !(held.get(n)! >= 5 && big(n))) n = n.matches(SECTION) ? null : n.parentElement;
      if (n && n !== document.body) charts.set(n, [...(charts.get(n) ?? []), e]);
    }
    // A row of five cells is part of the chart around it.
    for (const [n, own] of [...charts]) {
      const outer = [...charts.keys()].find((o) => o !== n && o.contains(n)) ?? (n.parentElement && [...charts.keys()].some((o) => o !== n && o.parentElement === n.parentElement) ? n.parentElement : null);
      if (!outer) continue;
      charts.delete(n);
      charts.set(outer, [...(charts.get(outer) ?? []), ...own]);
    }
    return [...charts].map(([n, own]) => {
      const marks = own.flatMap((e): Mark[] => {
        const s = getComputedStyle(e);
        const ground = backdrop(e.parentElement);
        if (!ground || s.backgroundImage !== 'none') return [];
        const paints = [rgba(s.backgroundColor), ...(parseFloat(s.borderTopWidth) >= 1 ? [rgba(s.borderTopColor)] : [])].map((c) => over(c, ground, opacityOf(e)));
        const best = paints.reduce((a, c) => (contrast(c, ground) > contrast(a, ground) ? c : a));
        return [{ e, colour: paints[0], ratio: contrast(best, ground), background: ground }];
      });
      const { named, alternative } = access(n);
      const section = n.closest(SECTION);
      const numbers = (words((n as HTMLElement).innerText).match(/\d[\d.,:%]*/g) ?? []).length;
      return {
        element: describe(n), kind: 'html' as const,
        named: named || (!!section && !!nameOf(section)) || [n, section].some((e) => e?.querySelector('h1,h2,h3,h4,h5,h6')),
        alternative: alternative || numbers >= own.length / 2, // the values are there as text
        marks: group(marks), text: [], unlabelled: unlabelledColours(n, marks), unread: marks.length < own.length ? ['contrast on a picture or gradient background'] : [],
      };
    });
  };

  const svgs = [...document.querySelectorAll('svg')].filter((s) => !s.parentElement?.closest('svg') && big(s)).map(readSvg);
  const canvases = [...document.querySelectorAll('canvas')].filter(big).map((c): ChartFacts => ({ element: describe(c), kind: 'canvas', ...access(c), marks: [], text: [], unlabelled: [], unread: ['contrast and colours inside a canvas'] }));
  const tables = [...document.querySelectorAll('table,[role=grid],[role=table]')].filter((t) => !t.parentElement?.closest('table,[role=grid],[role=table]') && big(t)).map(readTable);
  return [...svgs, ...canvases, ...tables, ...readHtml()].filter((c): c is ChartFacts => !!c);
}

export interface BarFacts { element: string; count: number; off: string | null } // off: the bar furthest from the length its value should have. count: bars with no value

/**
 * Do the bars start at zero? Each says the number its length shows in data-bar-value, and lengths must be in proportion to it.
 * Bars are alike shapes in one chart that all start from the same line; stacked or scattered ones are left alone.
 */
export function readBars(): BarFacts[] {
  const DECORATIVE = /(^|[-_\s])(axis|axes|grid|gridlines?|ticks?|guides?|bands?|background|bg|backdrop|frame|hit|hitbox|overlay|legend|swatch)([-_\s]|$)/i;
  const SAME = 1.5; // px
  const first = (e: Element) => (e.getAttribute('class') ?? '').trim().split(/\s+/)[0];
  const label = (e: Element) => e.tagName.toLowerCase() + (first(e) ? `.${first(e)}` : '');
  const opacity = (e: Element) => {
    let o = 1;
    for (let n: Element | null = e; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  };
  const groups = new Map<Element, Map<string, Element[]>>();
  for (const e of document.querySelectorAll('svg rect, [data-bar-value]')) {
    const svg = e.closest('svg');
    const chart = svg ?? e.closest('figure,section,article,table,[role=group],[role=region]') ?? document.body;
    const valued = e.hasAttribute('data-bar-value');
    if (e.closest('defs,clipPath,mask,pattern,symbol,[data-a11y-context]') || opacity(e) < 0.02 || !e.checkVisibility({ visibilityProperty: true })) continue;
    if (!valued && (getComputedStyle(e).fill === 'none' || DECORATIVE.test(`${e.getAttribute('class') ?? ''} ${e.parentElement?.getAttribute('class') ?? ''}`))) continue;
    const key = `${valued} ${label(e)}`;
    const own = groups.get(chart) ?? groups.set(chart, new Map()).get(chart)!;
    own.set(key, [...(own.get(key) ?? []), e]);
  }
  /** Each bar's length, if they all start from one line: upright bars share a top or bottom edge, sideways ones a left or right. */
  const lengths = (boxes: DOMRect[]): number[] | null => {
    for (const [from, to] of [['bottom', 'top'], ['left', 'right']] as const) {
      const at = (line: number) => boxes.every((b) => Math.abs(b[from] - line) < SAME || Math.abs(b[to] - line) < SAME);
      const long = boxes.map((b) => Math.abs(b[from] - b[to]));
      if ((at(boxes[0][from]) || at(boxes[0][to])) && Math.max(...long) - Math.min(...long) > 3) return long;
    }
    return null;
  };
  const found: BarFacts[] = [];
  for (const [chart, families] of groups) for (const [key, bars] of families) {
    if (bars.length < 2) continue;
    const px = lengths(bars.map((e) => e.getBoundingClientRect()));
    if (!px) continue;
    const element = `${label(bars[0])} in ${label(chart)}`;
    if (!key.startsWith('true')) { found.push({ element, count: bars.length, off: null }); continue; }
    const values = bars.map((e) => Math.abs(Number(e.getAttribute('data-bar-value') || NaN)));
    if (values.some((v) => !Number.isFinite(v))) { found.push({ element, count: values.filter((v) => !Number.isFinite(v)).length, off: null }); continue; }
    const top = values.indexOf(Math.max(...values));
    if (!values[top]) continue;
    const want = values.map((v) => (v / values[top]) * px[top]);
    const gap = px.map((p, i) => Math.abs(p - want[i]));
    const worst = gap.indexOf(Math.max(...gap));
    if (gap[worst] <= Math.max(3, 0.04 * px[top])) continue;
    const bar = (i: number) => `${bars[i].getAttribute('data-bar-value')} is ${Math.round(px[i])} px long`;
    found.push({ element, count: 0, off: `${bar(top)} and ${bar(worst)}, but should be ${Math.round(want[worst])} px` });
  }
  return found;
}

/** Sideways scrolling at this width: of the page itself, and of boxes that don't say what they hold. */
export function readReflow(): { page: string | null; unlabelled: string[] } {
  const root = document.documentElement, body = document.body;
  const label = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : e.getAttribute('class')?.trim() ? `.${e.getAttribute('class')!.trim().split(/\s+/)[0]}` : ''}`;
  const width = Math.max(root.scrollWidth, body.scrollWidth);
  const widest = [...body.querySelectorAll('*')].find((e) => e.checkVisibility() && Math.abs(e.getBoundingClientRect().right + scrollX - width) <= 1);
  const boxes = [...body.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 24 && /auto|scroll/.test(getComputedStyle(e).overflowX) && e.checkVisibility());
  const named = (e: Element) => !!e.getAttribute('aria-label')?.trim() || (e.getAttribute('aria-labelledby') ?? '').split(/\s+/).some((id) => id && document.getElementById(id)?.textContent?.trim());
  return { page: width > root.clientWidth + 1 ? `${width}px wide${widest ? `, out to ${label(widest)}` : ''}` : null, unlabelled: boxes.filter((e) => !named(e)).map(label) };
}

/** Marks all but a sample of long runs of alike siblings (the rows of a big table), which axe would take half a minute over. */
export function skipRepeats(attribute: string): void {
  const KEEP_FIRST = 8, KEEP_LAST = 2, LONG = 30;
  for (const parent of document.querySelectorAll('body, body *')) {
    if (parent.childElementCount < LONG) continue;
    const alike = new Map<string, Element[]>();
    for (const child of parent.children) {
      const key = `${child.tagName} ${child.getAttribute('class')} ${child.getAttribute('style')?.replace(/[\d.]+/g, '')}`;
      if (!alike.has(key)) alike.set(key, []);
      alike.get(key)!.push(child);
    }
    for (const group of alike.values()) if (group.length >= LONG) group.slice(KEEP_FIRST, -KEEP_LAST).forEach((e) => e.setAttribute(attribute, ''));
  }
}
