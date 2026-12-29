// The harness's story kit. No dependencies; loads as a plain script after dataLayer.js. Reference: harness/kit.md.
// One rule holds it together: draw(chart, step) draws ONE step completely, from any earlier state. The moving version calls it on one
// chart as the reader scrolls or taps; the still version calls it once per step, on a chart of its own. So both always say the same.
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
    n.append(...kids.filter((x) => x !== null && x !== undefined));
    return n;
  };
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) n.setAttribute(k, v);
    return n;
  };
  let uid = 0;
  const id = (p) => `${p}-${++uid}`;

  // ---------- Scales ----------
  /** Linear scale. Bars need a domain that starts at 0. */
  const linear = ([d0, d1], [r0, r1]) => {
    const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
    f.invert = (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0);
    f.domain = [d0, d1];
    f.range = [r0, r1];
    return f;
  };
  /** About n round values inside [a, b]. */
  const ticks = (a, b, n = 5) => {
    if (b < a) return ticks(b, a, n).reverse(); // a rank axis runs downwards
    const raw = (b - a) / Math.max(1, n);
    const p = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  };

  // ---------- Motion ----------
  const moving = new Map();
  let frame = 0;
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const run = (now) => {
    for (const [node, m] of moving) {
      const t = Math.min(1, Math.max(0, (now - m.start) / m.ms));
      for (const [k, [a, b]] of Object.entries(m.attrs)) node.setAttribute(k, a + (b - a) * ease(t));
      if (t === 1) moving.delete(node);
    }
    frame = moving.size ? requestAnimationFrame(run) : 0;
  };
  /** Move numeric attributes to new values. Can be interrupted: a new call starts from where the mark is now. */
  const move = (node, attrs, { ms = 800, delay = 0 } = {}) => {
    const go = {};
    for (const [k, v] of Object.entries(attrs)) {
      const from = node.getAttribute(k);
      if (from === null || ms === 0 || quiet.matches || document.hidden || !Number.isFinite(+from)) node.setAttribute(k, v);
      else if (Math.abs(+from - v) > 0.01) go[k] = [+from, v];
    }
    moving.delete(node);
    if (!Object.keys(go).length) return;
    moving.set(node, { attrs: go, start: performance.now() + delay, ms });
    if (!frame) frame = requestAnimationFrame(run);
  };

  /** How a key draws one colour, as a style: hollow for `outline`, see-through for `faded` (0-1). The Svelte key uses it too. */
  const swatch = ({ colour, outline, faded }) => `${outline ? `border:2.5px solid ${colour}` : `background:${colour}`}${faded ? `;opacity:${faded}` : ''}`;

  // ---------- Chart ----------
  const LEGEND_ROW = 30; // .kit-legend's height in kit.css
  /**
   * A chart in `host`, drawn 1:1 in CSS pixels, so a 13px label is 13px on every screen (never scale an SVG with viewBox).
   * name: what it is. The finding goes in chart.describe(), again after every change.
   */
  const chart = (host, { name, height, margin = {}, moves = true, keyed = false }) => {
    const descId = id('kit-desc');
    const svg = svgEl('svg', { class: 'kit-svg', role: 'group', 'aria-label': name, 'aria-describedby': descId });
    const layers = Object.fromEntries(['axis', 'back', 'marks', 'notes', 'labels'].map((l) => [l, svg.appendChild(svgEl('g', { class: `kit-${l}` }))]));
    const desc = el('p', { id: descId, class: 'kit-sr' });
    const legend = keyed ? el('ul', { class: 'kit-legend', 'aria-hidden': 'true' }) : null; // the words and mark labels say it aloud
    for (const l of ['axis', 'labels']) layers[l].setAttribute('aria-hidden', 'true'); // the finding and the marks say it in sentences
    host.append(desc, ...(legend ? [legend] : []), svg);
    const c = {
      host, svg, layers, moves,
      m: { top: 24, right: 16, bottom: 32, left: 40, ...margin },
      size() {
        c.w = Math.max(280, Math.round(host.clientWidth));
        c.h = Math.round(typeof height === 'function' ? height(c.w) : height ?? host.clientHeight - (legend ? LEGEND_ROW : 0));
        c.phone = c.w < 560;
        svg.setAttribute('width', c.w);
        svg.setAttribute('height', c.h);
        return c;
      },
      /**
       * What each colour on this beat means, above the chart, in room kept for it. Call it in every draw(), with [] where labels do the job.
       * items: { label, colour, outline?: true for a hollow mark, faded?: 0-1 opacity }. Name what the eye sees.
       * A light-to-dark or two-way scale is one item: { ramp: [colours], from: 'fewer', to: 'more', scale: 'rate' }, and data-scale="rate" on its marks.
       */
      key: (items) => {
        if (!legend) throw new Error('Kit.chart: pass keyed: true to use key()');
        legend.replaceChildren(...items.map(({ label, colour, outline, faded, ramp, from, to, scale }) => {
          if (ramp) return el('li', { class: 'kit-ramp', 'data-scale': scale }, from, el('i', { style: `background:linear-gradient(to right,${ramp})` }), to);
          return el('li', {}, el('i', { style: swatch({ colour, outline, faded }) }), label);
        }));
      },
      describe: (text) => { if (desc.textContent !== text) desc.textContent = text; },
    };
    return c.size();
  };

  /**
   * Keyed marks: the same key keeps the same element for the whole story, so readers can follow it. attrs(d) returns numbers (moved)
   * and anything else (set at once). Marks that leave fade out; new ones fade in.
   */
  const marks = (c, data, { key, tag = 'circle', attrs, layer = 'marks', className = 'kit-mark', ms = 800, onNew }) => {
    const g = c.layers[layer];
    c.keyed ??= new Map();
    const seen = new Set();
    data.forEach((d, i) => {
      const k = `${layer}:${className}:${key(d)}`;
      if (seen.has(k)) throw new Error(`Kit.marks: two marks share the key "${key(d)}"`);
      seen.add(k);
      let n = c.keyed.get(k);
      const a = attrs(d, i);
      const nums = {}, rest = {};
      for (const [name, v] of Object.entries(a)) (typeof v === 'number' ? nums : rest)[name] = v;
      const fresh = !n;
      if (fresh) {
        n = g.appendChild(svgEl(tag, { class: className, opacity: 0 }));
        c.keyed.set(k, n);
        for (const [name, v] of Object.entries(nums)) if (name !== 'opacity') n.setAttribute(name, v);
        onNew?.(n, d);
      }
      n.__d = d;
      n.removeAttribute('data-leaving');
      for (const [name, v] of Object.entries(rest)) if (v === null || v === undefined || v === false) n.removeAttribute(name); else n.setAttribute(name, v);
      move(n, { opacity: 1, ...nums }, { ms: c.moves ? ms : 0 });
    });
    for (const [k, n] of c.keyed) {
      if (!k.startsWith(`${layer}:${className}:`) || seen.has(k)) continue;
      c.keyed.delete(k);
      n.remove();
    }
    return g;
  };

  /** Axis along the bottom or left: few ticks, light rules, words not codes. One per direction per chart. */
  const axis = (c, side, scale, { values, format = String, grid = side === 'left', title } = {}) => {
    const cls = `kit-ax-${side}`;
    c.layers.axis.querySelector(`.${cls}`)?.remove();
    const g = c.layers.axis.appendChild(svgEl('g', { class: cls }));
    const bottom = c.h - c.m.bottom;
    const span = Math.abs(scale.range[1] - scale.range[0]);
    const vs = values ?? ticks(scale.domain[0], scale.domain[1], Math.max(2, Math.floor(span / (side === 'left' ? 60 : 90))));
    vs.forEach((v, i) => {
      const p = scale(v);
      if (grid) g.append(side === 'left' ? svgEl('line', { x1: c.m.left, x2: c.w - c.m.right, y1: p, y2: p, class: 'kit-rule' }) : svgEl('line', { x1: p, x2: p, y1: c.m.top, y2: bottom, class: 'kit-rule' }));
      // The end labels lean inwards so they never leave the chart.
      const anchor = side === 'left' ? 'end' : p < c.m.left + 12 && i === 0 ? 'start' : p > c.w - c.m.right - 12 ? 'end' : 'middle';
      const t = g.appendChild(svgEl('text', side === 'left' ? { x: c.m.left - 8, y: p, dy: '0.35em', 'text-anchor': anchor } : { x: p, y: bottom + 20, 'text-anchor': anchor }));
      t.textContent = format(v);
    });
    if (title) {
      const t = g.appendChild(svgEl('text', side === 'left' ? { x: 0, y: c.m.top - 10, class: 'kit-ax-title' } : { x: c.w - c.m.right, y: bottom + 20 + 16, 'text-anchor': 'end', class: 'kit-ax-title' }));
      t.textContent = title;
    }
    return g;
  };
  const clearAxis = (c) => c.layers.axis.replaceChildren();

  const hits = (a, b, pad = 2) => a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
  const boxOf = (d) => (d.w === undefined ? { x: d.x - (d.r ?? 4), y: d.y - (d.r ?? 4), w: 2 * (d.r ?? 4), h: 2 * (d.r ?? 4) } : d);
  const through = (l, b) => { // does the leader pass through the box?
    for (let t = 0.04; t < 1; t += 0.04) {
      const x = l.x1 + (l.x2 - l.x1) * t, y = l.y1 + (l.y2 - l.y1) * t;
      if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
    }
    return false;
  };
  /** A name in the shapes it may take: one line, two lines, then its short form. */
  const shapes = ({ text, short }) => {
    const words = text.split(' ');
    const cut = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')]).slice(1).sort((a, b) => Math.max(...a.map((s) => s.length)) - Math.max(...b.map((s) => s.length)))[0];
    return [[text], ...(cut && text.length > 12 ? [cut] : []), ...(short ? [[short]] : [])];
  };
  /**
   * Names beside marks. items: [{x, y, r, text, short?, strong?}] in order of importance. avoid: what a name must not cover, as marks
   * {x, y, r} or boxes {x, y, w, h} (x, y the top left corner). Nearest place first, in one line, two, or its short form; further out with
   * a leader from the mark's edge. A name never covers a name, a mark or the edge; a leader crosses another mark only when nothing else fits.
   * Returns the texts it couldn't place: name those in words, or give the chart more room.
   */
  const labels = (c, items, { avoid = [], size = 14 } = {}) => {
    const g = c.layers.labels;
    g.replaceChildren();
    const taken = [], lines = [], dropped = [];
    const solid = [...avoid, ...items].map(boxOf);
    const place = (d, forms, h) => {
      const r = d.r ?? 4, own = boxOf(d);
      const others = solid.filter((b) => !hits(b, own, -1));
      for (const strict of [true, false]) for (const far of [4, 12, 20, 34, 54, 80]) for (const form of forms) {
        const o = r + far, w = form.w, tall = form.lines.length * h;
        for (const [dx, dy] of [[o, -tall / 2], [-o - w, -tall / 2], [-w / 2, -o - tall], [-w / 2, o], [o * 0.8, -o - tall * 0.6], [-o * 0.8 - w, -o - tall * 0.6], [o * 0.8, o * 0.8], [-o * 0.8 - w, o * 0.8]]) {
          const b = { x: d.x + dx, y: d.y + dy, w, h: tall };
          if (b.x < 0 || b.x + w > c.w || b.y < 0 || b.y + tall > c.h - c.m.bottom + 4) continue;
          if (taken.some((t) => hits(b, t, 4)) || solid.some((s) => hits(b, s, 1)) || lines.some((l) => through(l, b))) continue;
          if (far === 4) return { b, form };
          const x2 = Math.min(Math.max(d.x, b.x), b.x + w), y2 = Math.min(Math.max(d.y, b.y), b.y + tall), long = Math.hypot(x2 - d.x, y2 - d.y);
          const l = { x1: d.x + ((x2 - d.x) * (r + 1)) / long, y1: d.y + ((y2 - d.y) * (r + 1)) / long, x2, y2 };
          if (taken.some((t) => through(l, t)) || (strict && others.some((s) => through(l, s)))) continue;
          return { b, form, l };
        }
      }
      return null;
    };
    for (const d of items) {
      const t = g.appendChild(svgEl('text', { class: `kit-label${d.strong ? ' strong' : ''}`, 'font-size': size }));
      const wide = (text) => { t.textContent = text; return t.getComputedTextLength(); };
      const h = size * 1.2;
      const spot = place(d, shapes(d).map((lines) => ({ lines, w: Math.max(...lines.map(wide)) })), h);
      if (!spot) { t.remove(); dropped.push(d.text); continue; }
      const { b, form, l } = spot;
      const middle = form.lines.length > 1, x = middle ? b.x + b.w / 2 : b.x;
      t.replaceChildren(...form.lines.map((text, i) => { const s = svgEl('tspan', { x, y: b.y + h * (i + 0.78) }); s.textContent = text + (i < form.lines.length - 1 ? ' ' : ''); return s; }));
      if (middle) t.setAttribute('text-anchor', 'middle');
      if (l) { lines.push(l); g.insertBefore(svgEl('line', { ...l, class: 'kit-leader' }), g.firstChild); }
      taken.push(b);
    }
    c.svg.dataset.kitDropped = dropped.length;
    return dropped;
  };

  // ---------- Layouts for "one mark is one thing" ----------
  /** Columns of dots, one per item. col(d) gives the column's centre x. The radius is the biggest that lets no two dots touch. */
  const stack = (items, { col, base, room, gap = 1.5, colWidth, maxR = 9 }) => {
    const per = new Map();
    for (const d of items) per.set(col(d), (per.get(col(d)) ?? 0) + 1);
    const most = Math.max(1, ...per.values());
    // Several dots side by side in a column when that lets them be bigger.
    let best = { r: 0, across: 1 };
    for (let across = 1; across <= 6; across++) {
      const r = Math.min(maxR, (colWidth / across - gap) / 2, (room / Math.ceil(most / across) - gap) / 2);
      if (r > best.r + 0.2) best = { r, across };
    }
    const n = new Map(), pitch = 2 * best.r + gap;
    return { r: best.r, at: items.map((d) => {
      const x = col(d), i = n.get(x) ?? 0;
      n.set(x, i + 1);
      const wide = Math.min(best.across, per.get(x));
      return { d, x: x + ((i % best.across) - (wide - 1) / 2) * pitch, y: base - best.r - Math.floor(i / best.across) * pitch };
    }) };
  };
  /** Dots spread off a line so none overlap: a distribution where every item shows. */
  const swarm = (items, { x, y, r, gap = 1 }) => {
    const placed = [];
    return items.map((d) => ({ d, x: x(d) })).sort((a, b) => a.x - b.x).map((p) => {
      const min = 2 * r + gap;
      const near = placed.filter((q) => p.x - q.x < min);
      const tries = [0, ...near.flatMap((q) => { const h = Math.sqrt(min * min - (p.x - q.x) ** 2); return [q.dy + h, q.dy - h]; })].sort((a, b) => Math.abs(a) - Math.abs(b));
      p.dy = tries.find((t) => near.every((q) => (p.x - q.x) ** 2 + (t - q.dy) ** 2 >= min * min - 0.01)) ?? 0;
      p.y = y + p.dy;
      placed.push(p);
      return p;
    });
  };

  // ---------- The story ----------
  let live;
  /** Say a change to screen readers. Only for changes the reader made. */
  const announce = (text) => {
    live ??= document.body.appendChild(el('div', { class: 'kit-sr', 'aria-live': 'polite' }));
    live.textContent = '';
    setTimeout(() => { live.textContent = text; }, 60);
  };

  /**
   * Drives <section class="kit-story" data-form="scroll|step"> with a .kit-stage and one .kit-step per beat (see starter index.html).
   * setup(stageBody) -> chart. draw(chart, stepName, index) draws that step completely.
   * Each step's own heading is repeated in the stage, so a finding and its chart always share a screen.
   */
  const story = (root, { setup, draw }) => {
    const steps = [...root.querySelectorAll('.kit-step')];
    const stage = root.querySelector('.kit-stage');
    const form = root.dataset.form ?? 'scroll';
    // Read aloud, the words come before the chart's marks. The CSS places both, so the order in the page is free.
    const list = root.querySelector('.kit-steps');
    list.after(stage);
    if (root.dataset.thing) stage.dataset.thing = root.dataset.thing;
    let now = -1, main, still = [];
    const bar = el('div', { class: 'kit-progress', 'aria-hidden': 'true' }, ...steps.map((s) => el('i', { style: s.dataset.colour ? `--c:${s.dataset.colour}` : null })));
    const titleOf = (s) => s.querySelector('h2,h3')?.textContent ?? '';
    /** Room for the longest heading (and in the step form the longest words), before the chart is measured: no beat then pushes it off the stage. */
    const fit = () => {
      if (form === 'step') {
        const only = (i) => { steps.forEach((s, k) => { s.hidden = k !== i; }); return list.offsetHeight; };
        list.style.minHeight = '';
        list.style.minHeight = `${Math.max(...steps.map((_, i) => only(i)))}px`;
        only(Math.max(0, now));
      }
      const head = stage.querySelector('.kit-stage-head');
      if (!head) return;
      const said = head.textContent;
      head.style.minHeight = '';
      const tallest = Math.max(...steps.map((s) => { head.textContent = titleOf(s); return head.offsetHeight; }));
      head.style.minHeight = `${tallest}px`;
      head.textContent = said;
    };
    const show = (i) => {
      if (i === now || !steps[i]) return;
      now = i;
      steps.forEach((s, k) => s.classList.toggle('on', k === i));
      [...bar.children].forEach((b, k) => b.classList.toggle('on', k <= i));
      const head = stage.querySelector('.kit-stage-head');
      if (head) head.textContent = titleOf(steps[i]);
      root.style.setProperty('--now', steps[i].dataset.colour ?? 'var(--accent)');
      draw(main, steps[i].dataset.step, i);
    };
    const stills = () => {
      root.classList.add('still');
      still = steps.map((s, i) => {
        const host = el('div', { class: 'kit-still', 'data-thing': root.dataset.thing });
        s.append(host);
        const c = setup(host);
        c.moves = false;
        draw(c, s.dataset.step, i);
        return c;
      });
    };
    const moves = () => {
      root.classList.remove('still');
      const body = stage.querySelector('.kit-stage-body');
      body.replaceChildren();
      stage.prepend(bar);
      const go = form === 'step' ? stepper() : null; // its buttons take their room before the chart is measured
      fit();
      main = setup(body);
      if (go) return go(0, false);
      // Worked out from where the page is: Tableau's cross-origin frame ignores an observer's rootMargin, and a jump past the story
      // crosses no step, which left an early beat's chart beside the last words.
      let waiting = 0;
      const place = () => {
        waiting = 0;
        const line = matchMedia('(max-width: 859px)').matches ? 0.8 : 0.6; // asked each time: a turned tablet changes layout
        show(Math.max(0, steps.filter((s) => s.getBoundingClientRect().top <= innerHeight * line).length - 1));
      };
      const onScroll = () => { waiting ||= requestAnimationFrame(place); };
      addEventListener('scroll', onScroll, { passive: true });
      const closed = doors();
      root.__off = () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(waiting); closed(); };
      place();
    };
    /**
     * The story by Tab. One chart serves every beat and comes after all the words, so Tab used to leave the story from it. Each beat has a
     * button, seen while it has the focus: reaching it brings the beat, Enter goes into the chart, Tab goes on from there to the next beat.
     */
    const doors = () => {
      const all = steps.map((s, i) => {
        const words = s.querySelector('.kit-step-words') ?? s;
        const b = el('button', { type: 'button', class: 'kit-go' }, `Explore the chart: ${s.querySelector('h2,h3')?.textContent ?? s.dataset.step}`);
        b.onfocus = () => {
          const w = words.getBoundingClientRect(), c = stage.getBoundingClientRect(), top = root.getBoundingClientRect().top;
          const by = c.width < innerWidth * 0.9 ? w.top + w.height / 2 - innerHeight / 2 : w.top - c.height - 24;
          scrollBy({ top: i ? by : top, behavior: 'instant' }); // the first beat's words are sticky, so where they are says nothing
        };
        b.onclick = () => (stops()[0] ?? stage).focus({ preventScroll: true });
        words.append(b);
        return b;
      });
      const stops = () => [...stage.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex="0"]')].filter((n) => n.tabIndex >= 0 && !n.disabled && n.checkVisibility());
      const keys = (e) => {
        if (e.key === 'Escape') return e.target.closest('input,select,textarea,[data-own-keys]') ? undefined : all[now].focus();
        if (e.key !== 'Tab') return;
        // Is there a stop left in the chart, that way? By place, as the mark in focus may not be one. A radio group is one stop.
        const way = e.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
        const sameGroup = (n) => n.type === 'radio' && e.target.type === 'radio' && n.name === e.target.name;
        if (stops().some((n) => e.target.compareDocumentPosition(n) & way && !sameGroup(n))) return;
        const to = all[e.shiftKey ? now : now + 1];
        if (!to) return; // past the last beat: on to the rest of the page
        e.preventDefault();
        to.focus();
      };
      stage.tabIndex = -1;
      stage.addEventListener('keydown', keys);
      return () => { stage.removeEventListener('keydown', keys); all.forEach((b) => b.remove()); };
    };
    const stepper = () => {
      const back = el('button', { type: 'button', class: 'kit-back' }, 'Back');
      const next = el('button', { type: 'button', class: 'kit-next' }, 'Next');
      const count = el('span', { class: 'kit-count' });
      const nav = el('div', { class: 'kit-nav', role: 'group', 'aria-label': 'Move through the story' }, back, count, next);
      stage.after(nav);
      const go = (i, say = true) => {
        if (i < 0 || i >= steps.length) return;
        show(i);
        steps.forEach((s, k) => { s.hidden = k !== i; });
        back.setAttribute('aria-disabled', i === 0); // not disabled: the focus would be lost, and the arrow keys with it
        next.setAttribute('aria-disabled', i === steps.length - 1);
        count.textContent = `${i + 1} of ${steps.length}`;
        if (say) announce(steps[i].innerText.trim());
      };
      back.onclick = () => go(now - 1);
      next.onclick = () => go(now + 1);
      const keys = (e) => {
        if (e.target.closest?.('input,select,textarea,[data-own-keys]')) return;
        if (e.key === 'ArrowRight') go(now + 1);
        if (e.key === 'ArrowLeft') go(now - 1);
      };
      root.addEventListener('keydown', keys);
      root.__off = () => { nav.remove(); root.removeEventListener('keydown', keys); steps.forEach((s) => { s.hidden = false; }); list.style.minHeight = ''; };
      return go;
    };
    const start = () => {
      root.__off?.();
      root.__off = null;
      still.forEach((c) => c.host.remove());
      still = [];
      now = -1;
      (quiet.matches || root.dataset.motion === 'off' ? stills : moves)();
    };
    start();
    quiet.addEventListener('change', start);
    /** What the charts were measured in: the page's width, and the height of each chart's own room. */
    const room = () => [root.clientWidth, ...(still.length ? still : [main]).map((c) => c.host.clientHeight)];
    let was = room();
    const again = () => {
      const at = now;
      if (still.length) still.forEach((c, i) => draw(c.size(), steps[i].dataset.step, i));
      else { fit(); main.size(); now = -1; show(Math.max(0, at)); }
      was = room();
    };
    const watch = new ResizeObserver(() => {
      if (room().some((n, i) => Math.abs(n - (was[i] ?? 0)) >= 2)) again();
    });
    watch.observe(root);
    watch.observe(stage.querySelector('.kit-stage-body')); // a lower window changes its height alone
    document.fonts.addEventListener('loadingdone', again); // headings and names were measured in the fallback face
    /** redraw(): after a control changes. motion(on): the reader's own switch, both versions carry every step. */
    return {
      redraw: () => (still.length ? still.forEach((c, i) => draw(c, steps[i].dataset.step, i)) : draw(main, steps[now].dataset.step, now)),
      motion: (on) => { root.dataset.motion = on ? 'on' : 'off'; start(); },
      get step() { return steps[now]?.dataset.step; },
    };
  };

  // ---------- The dashboard ----------
  /**
   * Drives <main class="kit-dash">: one state, and everything on the page worked out from it.
   * panels: { <data-panel>: { name, keyed, margin, draw(chart, state) } }, each drawn in that panel's .kit-panel-body.
   * render(state): tiles, sentence, headings and controls. say(state): the result in a sentence, read aloud after a change.
   * .kit-reset puts the first state back. Pick the same mark again to undo it: set({ region: state.region === d.name ? null : d.name }).
   */
  const dash = (root, { state, panels, render, say }) => {
    const first = { ...state }, now = { ...state }, all = [];
    const back = root.querySelector('.kit-reset');
    const draw = () => {
      render?.(now);
      back?.setAttribute('aria-disabled', Object.keys(first).every((k) => first[k] === now[k])); // not disabled: the focus would be lost
      all.forEach(({ c, p }) => p.draw(c.size(), now));
    };
    const set = (change) => { Object.assign(now, change); draw(); if (say) announce(say(now)); };
    for (const [key, p] of Object.entries(panels)) {
      const host = root.querySelector(`[data-panel="${key}"] .kit-panel-body`);
      if (!host) throw new Error(`Kit.dash: no [data-panel="${key}"] with a .kit-panel-body`);
      all.push({ c: chart(host, p), p });
    }
    const reset = () => { if (back?.getAttribute('aria-disabled') !== 'true') set(first); };
    back?.addEventListener('click', reset);
    draw();
    let sizes = '';
    const watch = new ResizeObserver(() => {
      const next = all.map(({ c }) => `${c.host.clientWidth}x${c.host.clientHeight}`).join();
      if (sizes && next !== sizes) draw();
      sizes = next;
    });
    all.forEach(({ c }) => watch.observe(c.host));
    document.fonts.addEventListener('loadingdone', draw);
    return { set, reset, redraw: draw, get state() { return { ...now }; } };
  };

  // ---------- Reading a mark ----------
  let tip;
  /** A tap that lands beside a small mark reads the nearest one: 24px, half a fingertip. */
  const nearMiss = (svg) => {
    if (!svg || svg.__near) return;
    svg.__near = true;
    svg.addEventListener('click', (e) => {
      if (e.pointerType === 'mouse' || e.target.closest('[tabindex][aria-label],a,button')) return;
      const far = (n) => { const b = n.getBoundingClientRect(); return Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom)); };
      const [near] = [...svg.querySelectorAll('[tabindex][aria-label]')].map((n) => ({ n, d: far(n) })).sort((a, b) => a.d - b.d);
      if (!near || near.d > 24) return;
      near.n.focus({ preventScroll: true });
      near.n.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  };
  /**
   * One tooltip for the app: hover, focus or tap a mark. text(d) returns [title, line, line...]. Marks become buttons, but only the first
   * is in the Tab order; arrow keys move between them, left to right or by order(d). onPick(d) runs on click, Enter and Space.
   * Two kinds of mark in one chart (people and places)? Call it once for each, with its own selector: each gets its own Tab stop.
   * tip: false where the app already shows the answer: marks keep their names, keys and onPick, without the tooltip.
   */
  const readable = (c, { selector = '.kit-mark', ...options }) => {
    tip ??= document.body.appendChild(el('div', { class: 'kit-tip', role: 'tooltip', hidden: true }));
    const g = c.layers.marks;
    g.__read ??= new Map();
    const heard = g.__read.has(selector);
    g.__read.set(selector, options);
    const use = () => g.__read.get(selector); // the listeners are added once, and every draw may bring new functions
    const nodes = () => { const { order } = use(); return [...g.querySelectorAll(selector)].sort((a, b) => (order ? order(a.__d) - order(b.__d) : a.getBoundingClientRect().x - b.getBoundingClientRect().x)); };
    const label = () => {
      const { text, onPick } = use();
      const all = nodes(), at = all.includes(document.activeElement) ? document.activeElement : all[0]; // a redraw keeps the reader's place
      all.forEach((n) => {
        n.setAttribute('role', onPick ? 'button' : 'img');
        n.setAttribute('aria-label', text(n.__d).join('. '));
        n.setAttribute('tabindex', n === at ? 0 : -1);
      });
    };
    const open = (n) => {
      const { text, tip: shows = true } = use();
      if (!shows) return;
      const [title, ...lines] = text(n.__d);
      tip.replaceChildren(el('strong', {}, title), ...lines.map((l) => el('span', {}, l)));
      tip.hidden = false;
      tip.__of = g;
      tip.style.bottom = '';
      const m = n.getBoundingClientRect(), t = tip.getBoundingClientRect();
      if (matchMedia('(max-width: 859px)').matches) { // docked at the foot of the screen (kit.css), or just above a mark it would hide
        const head = g.closest('.kit-stage')?.querySelector('.kit-stage-head')?.getBoundingClientRect().bottom ?? 0;
        if (m.bottom > t.top && m.top - 8 - t.height > head) tip.style.bottom = `${innerHeight - m.top + 8}px`;
        return;
      }
      tip.style.left = `${Math.min(Math.max(8, m.x + m.width / 2 - t.width / 2), innerWidth - t.width - 8)}px`;
      tip.style.top = `${m.y - t.height - 10 < 8 ? m.bottom + 10 : m.y - t.height - 10}px`;
    };
    const close = () => { if (tip.__of === g) tip.hidden = true; }; // another chart's tooltip is not this one's to close
    if (!heard) {
      g.setAttribute('tabindex', -1); // Chromium makes an SVG group that listens for focus a Tab stop of its own
      g.addEventListener('pointerover', (e) => { const n = e.target.closest(selector); if (n) open(n); });
      g.addEventListener('pointerout', close);
      g.addEventListener('focusin', (e) => { const n = e.target.closest(selector); if (n) open(n); });
      g.addEventListener('focusout', close);
      g.addEventListener('click', (e) => { const n = e.target.closest(selector); if (n) { open(n); use().onPick?.(n.__d); } });
      g.addEventListener('keydown', (e) => {
        const n = e.target.closest(selector);
        if (!n) return;
        if (e.key === 'Escape') { // once to close the tooltip, again to go back to the words
          if (!tip.hidden) e.stopPropagation();
          return close();
        }
        const { onPick } = use();
        if (onPick && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return onPick(n.__d); }
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        e.stopPropagation();
        const all = nodes(), to = all[(all.indexOf(n) + step + all.length) % all.length];
        n.setAttribute('tabindex', -1);
        to.setAttribute('tabindex', 0);
        to.focus();
      });
      // Focusing a mark can itself scroll the page, so a focused mark keeps its tooltip, moved with it.
      addEventListener('scroll', () => {
        const n = g.contains(document.activeElement) ? document.activeElement.closest(selector) : null;
        if (n?.matches(':focus-visible')) { if (!tip.hidden && tip.__of === g) open(n); return; }
        n?.blur(); // a tapped mark lets go as the story moves on: its tooltip and ring belong to the beat it was tapped on
        close();
      }, { passive: true, capture: true });
      nearMiss(g.ownerSVGElement);
    }
    label();
  };

  window.Kit = { el, svgEl, swatch, linear, ticks, move, chart, marks, axis, clearAxis, labels, stack, swarm, story, dash, announce, readable, still: () => quiet.matches };
})();
