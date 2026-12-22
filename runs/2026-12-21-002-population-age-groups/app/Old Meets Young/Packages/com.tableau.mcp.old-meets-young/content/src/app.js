(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const COL = { teal: '#0B6E69', orange: '#B84A00', purple: '#6A4C93', grey: '#7D7D7D', ink: '#1F2328', soft: '#565B63', rule: '#D9D4CB', blue: '#1D4ED8', white: '#FFFFFF' };
  const FIRST = 1950;
  const LAST = 2023;
  const DEFAULT_PICK = 'Ecuador';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (v) => `${v.toFixed(1)}%`;
  const THE = new Set(['United Kingdom', 'United States', 'United Arab Emirates', 'Central African Republic', 'Netherlands', 'Philippines', 'Bahamas', 'Gambia', 'Dominican Republic', 'Maldives', 'Marshall Islands', 'Cayman Islands', 'Comoros', 'Seychelles', 'Solomon Islands', 'Cook Islands', 'Faroe Islands', 'Falkland Islands', 'Turks and Caicos Islands', 'British Virgin Islands', 'United States Virgin Islands', 'Northern Mariana Islands']);
  const withThe = (n) => (n === 'World' ? 'the world' : THE.has(n) ? `the ${n}` : n);
  const subjectStart = (n) => (n === 'World' ? 'The world' : THE.has(n) ? `The ${n}` : n);

  function people(v) {
    if (v >= 1e9) return `${(v / 1e9).toFixed(2).replace(/0$/, '')} billion`;
    if (v >= 1e8) return `${Math.round(v / 1e6)} million`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)} million`;
    if (v >= 1e3) return `${Math.round(v / 1e3)} thousand`;
    return String(Math.round(v));
  }
  function contrastText(hex) {
    const n = parseInt(hex.slice(1), 16);
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return (1.05) / (L + 0.05) > (L + 0.05) / 0.05 ? '#FFFFFF' : '#000000';
  }
  function ticksFor(max) {
    const raw = max / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
    const top = Math.ceil(max / step) * step;
    const out = [];
    for (let v = 0; v <= top + step / 1000; v += step) out.push(v);
    return { top, out };
  }
  function table(caption, heads, rows) {
    return `<table><caption>${esc(caption)}</caption><thead><tr>${heads.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const isCountry = (code) => !!code && code !== 'null' && !(code.startsWith('OWID_') && code !== 'OWID_KOS') && !code.startsWith('UN_');

  // State -------------------------------------------------------------
  const S = { mode: 'people', dim: 'u15', pick: DEFAULT_PICK, series: {}, places: {}, crossed: null, typical: null, sel: { A: LAST, B: LAST, C: LAST }, active: { A: false, B: false, C: false }, ready: false };
  const charts = {};

  function toSeries(rows) {
    return rows.map((r) => ({ year: Number(r.Year), over65: Number(r.Over65), under5: Number(r.Under5), total: Number(r.Total) })).sort((a, b) => a.year - b.year);
  }
  function crossYear(ser) {
    const hit = ser.find((r) => r.over65 > r.under5);
    return hit ? hit.year : null;
  }
  function crossText(ser) {
    const cy = crossYear(ser);
    if (cy === null) return 'The lines do not cross.';
    if (cy === FIRST) return 'People aged 65 and over already outnumber under-5s in 1950, the first year in the data.';
    return `The lines cross in ${cy}.`;
  }

  // Line chart ----------------------------------------------------------
  function lineChart(key, host, o) {
    const W = Math.max(260, host.clientWidth || 600);
    const H = host.clientHeight || 300;
    const phone = W < 600;
    const hasRefs = !!(o.refs && o.refs.length);
    const m = { l: phone ? 40 : 52, r: phone ? 12 : o.endLabels ? 176 : 56, t: phone && o.endLabels ? (hasRefs ? 92 : 70) : 30, b: 30 };
    const iw = W - m.l - m.r;
    const ih = H - m.t - m.b;
    const years = o.years;
    const x = (yr) => m.l + ((yr - FIRST) / (LAST - FIRST)) * iw;
    let max = 0;
    o.series.forEach((s) => s.vals.forEach((v) => { if (v > max) max = v; }));
    (o.refs || []).forEach((s) => s.vals.forEach((v) => { if (v > max) max = v; }));
    const tk = ticksFor(max || 1);
    const y = (v) => m.t + ih - (v / tk.top) * ih;
    const unit = o.share ? '%' : tk.top >= 2e6 ? 'Millions of people' : 'Thousands of people';
    const tickLabel = (v) => (o.share ? `${+v.toFixed(1)}` : tk.top >= 2e6 ? `${+(v / 1e6).toFixed(1)}` : `${+(v / 1e3).toFixed(1)}`);
    let g = '';
    tk.out.forEach((v) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${COL.rule}" stroke-width="1"/>`;
      g += `<text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="${COL.soft}">${tickLabel(v)}</text>`;
    });
    g += `<text x="${m.l - 6}" y="${phone && o.endLabels ? 16 : m.t - 14}" text-anchor="start" font-size="13" fill="${COL.soft}">${unit}</text>`;
    (phone ? [1950, 1990, 2023] : [1950, 1970, 1990, 2010, 2023]).forEach((yr) => {
      g += `<text x="${x(yr)}" y="${H - 8}" text-anchor="${yr === FIRST ? 'start' : yr === LAST ? 'end' : 'middle'}" font-size="13" fill="${COL.soft}">${yr}</text>`;
    });
    (o.refs || []).forEach((s) => {
      const d = s.vals.map((v, i) => `${i ? 'L' : 'M'}${x(years[i])},${y(v)}`).join('');
      g += `<path d="${d}" fill="none" stroke="${COL.grey}" stroke-width="2" stroke-dasharray="2 4"/>`;
    });
    if (o.cross && o.cross > FIRST && o.cross <= LAST) {
      const cx = x(o.cross);
      const left = cx > W - m.r - 120;
      g += `<line x1="${cx}" x2="${cx}" y1="${m.t}" y2="${m.t + ih}" stroke="${COL.ink}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
      g += `<text x="${left ? cx - 6 : cx + 6}" y="${m.t + ih - 8}" text-anchor="${left ? 'end' : 'start'}" font-size="14" font-weight="600" fill="${COL.ink}">Lines cross, ${o.cross}</text>`;
    }
    o.series.forEach((s) => {
      const d = s.vals.map((v, i) => `${i ? 'L' : 'M'}${x(years[i])},${y(v)}`).join('');
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
    });
    if (o.peak) {
      const i = years.indexOf(o.peak.year);
      const px = x(o.peak.year);
      const py = y(o.series[1].vals[i]);
      g += `<circle cx="${px}" cy="${py}" r="5" fill="${COL.orange}" stroke="#fff" stroke-width="2"/>`;
      g += `<text x="${px}" y="${py - 10}" text-anchor="${px > W - m.r - 140 ? 'end' : 'middle'}" font-size="14" font-weight="600" fill="${COL.orange}">${o.peak.label}</text>`;
    }
    // end labels, pushed apart when close
    const last = (s) => s.vals[s.vals.length - 1];
    const fmt = (v) => (o.share ? pct(v) : people(v));
    if (phone) {
      o.series.forEach((s, k) => {
        g += `<text x="${m.l}" y="${36 + k * 18}" font-size="14" font-weight="600" fill="${s.color}">${esc(s.label)} in 2023: ${esc(fmt(last(s)))}</text>`;
      });
      if (hasRefs) g += `<text x="0" y="${36 + o.series.length * 18}" font-size="14" fill="${COL.soft}">World dotted: ${o.refs.map((r) => `${esc(r.label)} ${fmt(last(r))}`).join(', ')}</text>`;
    } else {
      const items = o.series.map((s) => ({ s, y: y(last(s)), h: 34, two: true })).concat((o.refs || []).map((s) => ({ s, y: y(last(s)) + 4, h: 18, two: false })));
      items.sort((a, b) => a.y - b.y);
      for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + items[i - 1].h);
      const floor = H - m.b + 4;
      if (items.length && items[items.length - 1].y > floor) {
        items[items.length - 1].y = floor;
        for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - items[i].h);
      }
      items.forEach((e) => {
        if (e.two) {
          g += `<text x="${W - m.r + 8}" y="${e.y - 2}" font-size="14" font-weight="600" fill="${e.s.color}">${esc(e.s.label)}</text>`;
          g += `<text x="${W - m.r + 8}" y="${e.y + 14}" font-size="14" fill="${e.s.color}">${esc(fmt(last(e.s)))}</text>`;
        } else {
          g += `<text x="${W - m.r + 8}" y="${e.y}" font-size="14" fill="${COL.soft}">${esc(e.s.label)} ${esc(fmt(last(e.s)))}</text>`;
        }
      });
    }
    g += `<g class="readout"></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="${esc(o.label)}" aria-describedby="${o.desc}" tabindex="0">${g}</svg>`;
    const svg = host.firstChild;
    const c = { key, host, svg, o, x, y, m, W, H, ih, years };
    charts[key] = c;
    attachReadout(svg, key, W, m, iw, (yr) => setYear(key, yr), () => setYear(key, LAST, true));
    paintReadout(key);
    return c;
  }

  function attachReadout(svg, key, W, m, iw, set, clear) {
    const fromEvent = (ev) => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      return Math.max(FIRST, Math.min(LAST, Math.round(FIRST + ((px - m.l) / iw) * (LAST - FIRST))));
    };
    svg.addEventListener('pointermove', (ev) => set(fromEvent(ev)));
    svg.addEventListener('pointerdown', (ev) => set(fromEvent(ev)));
    svg.addEventListener('keydown', (ev) => {
      const cur = S.sel[key];
      let next = null;
      if (ev.key === 'ArrowLeft') next = cur - 1;
      else if (ev.key === 'ArrowRight') next = cur + 1;
      else if (ev.key === 'Home') next = FIRST;
      else if (ev.key === 'End') next = LAST;
      else if (ev.key === 'Escape') { ev.preventDefault(); clear(); return; }
      if (next !== null) { ev.preventDefault(); set(Math.max(FIRST, Math.min(LAST, next))); }
    });
  }

  function setYear(key, yr, quiet) {
    S.sel[key] = yr;
    S.active[key] = !quiet && !(yr === LAST && S.escaped === key);
    if (key === 'C') paintC(); else paintReadout(key);
  }

  function card(g, c, cx, lines) {
    const w = 216;
    const h = 20 + lines.length * 19;
    const onRight = cx < c.W / 2;
    const bx = Math.max(2, Math.min(c.W - w - 2, onRight ? cx + 10 : cx - 10 - w));
    const by = c.m.t + 6;
    let s = `<rect x="${bx}" y="${by}" width="${w}" height="${h}" fill="#fff" stroke="${COL.ink}" stroke-width="1"/>`;
    lines.forEach((t, k) => { s += `<text x="${bx + 8}" y="${by + 20 + k * 19}" font-size="14" ${k === 0 ? 'font-weight="700"' : ''} fill="${COL.ink}">${esc(t)}</text>`; });
    return s;
  }

  function paintReadout(key) {
    const c = charts[key];
    if (!c) return;
    const yr = S.sel[key];
    const i = c.years.indexOf(yr);
    const g = c.svg.querySelector('.readout');
    const live = $(`live${key}`);
    if (!S.active[key] || i < 0 || !g) { if (g) g.innerHTML = ''; if (live) live.textContent = ''; return; }
    const cx = c.x(yr);
    let s = `<line x1="${cx}" x2="${cx}" y1="${c.m.t}" y2="${c.m.t + c.ih}" stroke="${COL.ink}" stroke-width="1"/>`;
    const lines = [String(yr)];
    c.o.series.forEach((ser) => {
      const v = ser.vals[i];
      s += `<circle cx="${cx}" cy="${c.y(v)}" r="5" fill="${ser.color}" stroke="#fff" stroke-width="2"/>`;
      lines.push(`${ser.label}: ${c.o.share ? pct(v) : people(v)}`);
    });
    g.innerHTML = s + card(g, c, cx, lines);
    if (live) live.textContent = `${lines[0]}: ${lines.slice(1).join(', ')}`;
  }

  // Charts ----------------------------------------------------------------
  const SERIES = (ser, share) => [
    { key: 'over65', label: share ? '65 and over' : 'Aged 65+', color: COL.teal, vals: ser.map((r) => (share ? (r.over65 / r.total) * 100 : r.over65)) },
    { key: 'under5', label: 'Under 5', color: COL.orange, vals: ser.map((r) => (share ? (r.under5 / r.total) * 100 : r.under5)) },
  ];

  function drawA() {
    const ser = S.series.World;
    if (!ser) return;
    const host = $('chartA');
    const years = ser.map((r) => r.year);
    const cross = crossYear(ser);
    const last = ser[ser.length - 1];
    const peak = ser.reduce((a, r) => (r.under5 > a.under5 ? r : a), ser[0]);
    const label = `Line chart: people aged 65 and over and under-5s in the world, 1950 to 2023. ${crossText(ser)} In 2023 there were ${people(last.over65)} aged 65 and over and ${people(last.under5)} under 5.`;
    lineChart('A', host, { years, series: SERIES(ser, false), endLabels: true, cross, peak: { year: peak.year, label: `Peak ${people(peak.under5)}, ${peak.year}` }, label, desc: 'descA' });
    $('tableA').innerHTML = table('World: people aged 65 and over and under-5s by year', ['Year', 'Aged 65 and over', 'Under 5'], ser.map((r) => [r.year, r.over65.toLocaleString('en-GB'), r.under5.toLocaleString('en-GB')]));
  }

  function pickSeries() { return S.series[S.pick]; }

  function drawB() {
    const host = $('chartB');
    const ser = pickSeries();
    $('titleB').innerHTML = `<span class="dot" aria-hidden="true"></span>${esc(S.pick)}: people aged 65 and over and under-5s${S.mode === 'share' ? ', share of population' : ''}`;
    if (!ser) {
      host.innerHTML = `<div class="loading">Loading figures for ${esc(S.pick)}</div>`;
      charts.B = null;
      $('descB').textContent = `Loading figures for ${S.pick}.`;
      $('tableB').innerHTML = '';
      return;
    }
    const share = S.mode === 'share';
    const years = ser.map((r) => r.year);
    const cross = crossYear(ser);
    const last = ser[ser.length - 1];
    const refs = share && S.pick !== 'World' && S.series.World ? [{ label: 'World 65+', vals: S.series.World.map((r) => (r.over65 / r.total) * 100) }, { label: 'World under 5', vals: S.series.World.map((r) => (r.under5 / r.total) * 100) }] : [];
    $('descB').textContent = `Two lines for ${S.pick}, people aged 65 and over and under-5s, ${share ? 'as a share of the population' : 'in people'}, 1950 to 2023. ${crossText(ser)}${refs.length ? ' Dotted grey lines show the world, and are labelled on the chart.' : ''} A table of every year follows.`;
    const lastText = share ? `In 2023, ${pct((last.over65 / last.total) * 100)} were aged 65 and over and ${pct((last.under5 / last.total) * 100)} were under 5.` : `In 2023 there were ${people(last.over65)} aged 65 and over and ${people(last.under5)} under 5.`;
    lineChart('B', host, { years, series: SERIES(ser, share), refs, share, endLabels: true, cross, label: `Line chart: ${S.pick}, people aged 65 and over and under-5s, 1950 to 2023. ${crossText(ser)} ${lastText}`, desc: 'descB' });
    $('tableB').innerHTML = table(`${S.pick}: people aged 65 and over and under-5s by year`, ['Year', 'Aged 65 and over', 'Under 5', 'Population'], ser.map((r) => [r.year, r.over65.toLocaleString('en-GB'), r.under5.toLocaleString('en-GB'), r.total.toLocaleString('en-GB')]));
    $('tableB').setAttribute('aria-label', `${S.pick}, every year`);
  }

  // Place facts from the 1950 and 2023 rows
  function mix(name, yr) {
    const p = S.places[name] && S.places[name][yr];
    if (!p) return null;
    const total = p.over65 + p.a2564 + p.a1524 + p.a514 + p.under5;
    return { total, u15: ((p.under5 + p.a514) / total) * 100, a1524: (p.a1524 / total) * 100, a2564: (p.a2564 / total) * 100, o65: (p.over65 / total) * 100 };
  }
  const per100 = (name, yr) => {
    const p = S.places[name] && S.places[name][yr];
    return p && p.under5 > 0 ? Math.round((p.over65 / p.under5) * 100) : null;
  };

  function drawSentence() {
    const ser = pickSeries();
    const m50 = mix(S.pick, FIRST);
    const m23 = mix(S.pick, LAST);
    const el = $('sentence');
    const rt = $('ratio');
    if (!m50 || !m23) { el.textContent = 'No figures for this place.'; rt.textContent = ''; return; }
    const r50 = per100(S.pick, FIRST);
    const r23 = per100(S.pick, LAST);
    if (r50 !== null && r23 !== null) {
      const dir = r23 > r50 ? 'up from' : r23 < r50 ? 'down from' : 'the same as';
      rt.textContent = `For every 100 under-5s in ${withThe(S.pick)} there are ${r23} people aged 65 and over, ${dir} ${r50} in 1950.`;
    } else rt.textContent = '';
    let first = 'Loading the yearly figures.';
    if (ser) {
      const cy = crossYear(ser);
      const last = ser[ser.length - 1];
      const subject = subjectStart(S.pick);
      if (cy === null) first = `${subject} has not yet had more people aged 65 and over than under-5s.`;
      else if (cy === FIRST) first = `${subject} already had more people aged 65 and over than under-5s in 1950, the first year in the data.`;
      else first = `${subject} first had more people aged 65 and over than under-5s in ${cy}.`;
      if (cy !== null && last.over65 <= last.under5) first += ' That was not true in 2023.';
    }
    el.textContent = `${first} People aged 65 and over were ${pct(m50.o65)} of the population in 1950 and ${pct(m23.o65)} in 2023. Under 15 fell from ${pct(m50.u15)} to ${pct(m23.u15)}.`;
    $('small').hidden = !(m23.total < 1e6);
  }

  const MIDDLE = 'halfway down the 161 countries with at least 1 million people, ranked by how much their share aged 65 and over has grown since 1950';

  function drawStrip() {
    const host = $('chartS');
    if (!Object.keys(S.places).length) return;
    const rows = [];
    const a = mix(S.pick, LAST);
    if (a) rows.push({ name: S.pick, m: a });
    if (S.pick !== 'World') { const w = mix('World', LAST); if (w) rows.push({ name: 'World', m: w }); }
    const same = S.typical === S.pick;
    if (S.typical && !same) { const t = mix(S.typical, LAST); if (t) rows.push({ name: 'Middle country', sub: S.typical, m: t }); }
    $('typical').textContent = same ? `${S.pick} is also the middle country, ${MIDDLE}. It has no second bar.` : `Middle country: ${MIDDLE}.`;
    const W = Math.max(260, host.clientWidth || 600);
    const compact = W < 700;
    const rowH = compact ? 100 : 46;
    const H = compact ? 8 + rows.length * rowH : 28 + rows.length * rowH + 8;
    host.style.height = `${H}px`;
    const segs = [['u15', 'Under 15', COL.orange], ['a1524', '15 to 24', COL.purple], ['a2564', '25 to 64', COL.grey], ['o65', '65+', COL.teal]];
    let g = '';
    if (!compact) {
      let lx = 200;
      segs.forEach(([, name, color]) => {
        g += `<rect x="${lx}" y="2" width="14" height="14" fill="${color}"/><text x="${lx + 20}" y="14" font-size="14" fill="${COL.ink}">${name}</text>`;
        lx += 110;
      });
    }
    const labelW = compact ? 0 : 200;
    const barW = compact ? W : W - labelW - 52;
    rows.forEach((r, i) => {
      const top = compact ? 8 + i * rowH : 28 + i * rowH;
      const by = compact ? top + 20 : top + 4;
      const bh = compact ? 26 : 30;
      g += `<text x="0" y="${compact ? top + 12 : top + 24}" font-size="14" font-weight="600" fill="${COL.ink}">${esc(r.name)}</text>`;
      if (r.sub) g += `<text x="${compact ? 112 : 0}" y="${compact ? top + 12 : top + 38}" font-size="14" fill="${COL.soft}">${esc(r.sub)}</text>`;
      let cx = labelW;
      segs.forEach(([k, name, color], si) => {
        const w = (r.m[k] / 100) * barW;
        g += `<rect x="${cx}" y="${by}" width="${w}" height="${bh}" fill="${color}" stroke="#fff" stroke-width="1" data-bar-value="${r.m[k].toFixed(2)}"/>`;
        if (!compact) {
          if (k === 'o65') g += `<text x="${cx + w + 6}" y="${by + 20}" font-size="14" font-weight="700" fill="${COL.teal}">${pct(r.m[k])}</text>`;
          else if (w >= 46) g += `<text x="${cx + w / 2}" y="${by + 20}" text-anchor="middle" font-size="14" font-weight="600" fill="${contrastText(color)}">${pct(r.m[k])}</text>`;
        } else {
          const lx = (si % 2) * (W / 2);
          const ly = by + bh + 16 + Math.floor(si / 2) * 20;
          g += `<rect x="${lx}" y="${ly - 11}" width="12" height="12" fill="${color}"/><text x="${lx + 18}" y="${ly}" font-size="14" font-weight="${k === 'o65' ? 700 : 400}" fill="${COL.ink}">${name} ${pct(r.m[k])}</text>`;
        }
        cx += w;
      });
    });
    const wm = S.pick !== 'World' ? mix('World', LAST) : null;
    if (a && wm && Math.abs(a.o65 - wm.o65) >= 0.05) {
      $('hstrip').textContent = `${subjectStart(S.pick)} has a ${a.o65 > wm.o65 ? 'bigger' : 'smaller'} share aged 65 and over than the world: ${pct(a.o65)} against ${pct(wm.o65)}`;
    } else $('hstrip').textContent = `Age mix in ${LAST}`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Stacked bars: age mix in 2023 for ${esc(rows.map((r) => r.name).join(', '))}" aria-describedby="descS">${g}</svg>`;
    $('descS').textContent = `Bars of age mix in 2023, one each for ${rows.map((r) => r.name).join(', ')}. Each bar splits the population into under 15, 15 to 24, 25 to 64 and 65 and over. A table follows.`;
    $('tableS').innerHTML = table('Age mix in 2023, per cent of population', ['Place', 'Under 15', '15 to 24', '25 to 64', '65 and over'], rows.map((r) => [r.sub ? `${r.name} (${r.sub})` : r.name, pct(r.m.u15), pct(r.m.a1524), pct(r.m.a2564), pct(r.m.o65)]));
  }

  function drawC() {
    const host = $('chartC');
    if (!S.crossed) return;
    const rows = S.crossed;
    const W = Math.max(260, host.clientWidth || 600);
    const H = host.clientHeight || 280;
    const phone = W < 600;
    const m = { l: phone ? 40 : 52, r: phone ? 16 : 56, t: 30, b: 30 };
    const iw = W - m.l - m.r;
    const ih = H - m.t - m.b;
    const total = rows[0].places;
    const x = (yr) => m.l + ((yr - FIRST) / (LAST - FIRST)) * iw;
    const y = (v) => m.t + ih - (v / total) * ih;
    let g = '';
    [0, 50, 100, 150, 200].forEach((v) => {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${COL.rule}"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="${COL.soft}">${v}</text>`;
    });
    g += `<text x="${m.l - 6}" y="${m.t - 14}" font-size="13" fill="${COL.soft}">Countries</text>`;
    g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(total)}" y2="${y(total)}" stroke="${COL.grey}" stroke-width="2" stroke-dasharray="2 4"/><text x="${m.l + 6}" y="${y(total) + 18}" font-size="14" fill="${COL.soft}">All ${total} countries</text>`;
    (phone ? [1950, 1990, 2023] : [1950, 1970, 1990, 2010, 2023]).forEach((yr) => {
      g += `<text x="${x(yr)}" y="${H - 8}" text-anchor="${yr === FIRST ? 'start' : yr === LAST ? 'end' : 'middle'}" font-size="13" fill="${COL.soft}">${yr}</text>`;
    });
    const d = rows.map((r, i) => `${i ? 'L' : 'M'}${x(r.year)},${y(r.crossed)}`).join('');
    g += `<path d="${d}" fill="none" stroke="${COL.teal}" stroke-width="3" stroke-linejoin="round"/>`;
    const f = rows[0];
    const l = rows[rows.length - 1];
    g += `<circle cx="${x(f.year)}" cy="${y(f.crossed)}" r="5" fill="${COL.teal}" stroke="#fff" stroke-width="2"/><text x="${x(f.year) + 8}" y="${y(f.crossed) - 8}" font-size="14" font-weight="600" fill="${COL.teal}">${f.crossed} in ${f.year}</text>`;
    g += `<circle cx="${x(l.year)}" cy="${y(l.crossed)}" r="5" fill="${COL.teal}" stroke="#fff" stroke-width="2"/><text x="${x(l.year) - 8}" y="${y(l.crossed) - 10}" text-anchor="end" font-size="14" font-weight="600" fill="${COL.teal}">${l.crossed} in ${l.year}</text>`;
    const ser = pickSeries();
    const cy = ser ? crossYear(ser) : null;
    if (cy && cy > FIRST && S.pick !== 'World') {
      const tx = x(cy);
      g += `<path d="M${tx},${H - 30} l-7,-12 h14 z" fill="${COL.blue}"/>`;
      g += `<text x="${tx}" y="${H - 48}" text-anchor="${tx > W - m.r - 100 ? 'end' : 'middle'}" font-size="14" font-weight="600" fill="${COL.blue}">${esc(S.pick)}, ${cy}</text>`;
    }
    g += `<g class="readout"></g>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="Line chart: number of countries with more people aged 65 and over than under-5s, 1950 to 2023. It rises from ${f.crossed} in ${f.year} to ${l.crossed} in ${l.year}, out of ${total}." aria-describedby="descC" tabindex="0">${g}</svg>`;
    const svg = host.firstChild;
    charts.C = { svg, x, y, m, W, H, ih, years: rows.map((r) => r.year) };
    attachReadout(svg, 'C', W, m, iw, (yr) => setYear('C', yr), () => setYear('C', LAST, true));
    paintC();
    $('tableC').innerHTML = table('Countries where people aged 65 and over outnumber under-5s', ['Year', 'Countries'], rows.map((r) => [r.year, r.crossed]));
  }

  function paintC() {
    const c = charts.C;
    if (!c || !S.crossed) return;
    const g = c.svg.querySelector('.readout');
    const live = $('liveC');
    const r = S.crossed.find((q) => q.year === S.sel.C);
    if (!S.active.C || !r || !g) { if (g) g.innerHTML = ''; if (live) live.textContent = ''; return; }
    const cx = c.x(r.year);
    const lines = [String(r.year), `${r.crossed} of ${r.places} countries`];
    g.innerHTML = `<line x1="${cx}" x2="${cx}" y1="${c.m.t}" y2="${c.m.t + c.ih}" stroke="${COL.ink}" stroke-width="1"/><circle cx="${cx}" cy="${c.y(r.crossed)}" r="5" fill="${COL.teal}" stroke="#fff" stroke-width="2"/>${card(g, c, cx, lines)}`;
    live.textContent = `${lines[0]}: ${lines[1]}`;
  }

  const REGS = [['Africa (UN)', 'Africa'], ['Asia (UN)', 'Asia'], ['Europe (UN)', 'Europe'], ['Latin America and the Caribbean (UN)', 'Latin America'], ['Northern America (UN)', 'Northern America'], ['Oceania (UN)', 'Oceania']];
  const REST = ['Asia', 'Europe', 'Latin America', 'Northern America', 'Oceania', 'Africa'];
  function drawD(announce) {
    const host = $('chartD');
    if (!Object.keys(S.places).length) return;
    const u15 = S.dim === 'u15';
    const hiName = u15 ? 'Africa' : 'Asia';
    const hue = u15 ? COL.orange : COL.teal;
    const tint = u15 ? '#F3D9C8' : '#CFE6E3';
    const order = [REGS.find((r) => r[1] === hiName), ...REST.filter((n) => n !== hiName).map((n) => REGS.find((r) => r[1] === n))];
    const W = Math.max(260, host.clientWidth || 600);
    const compact = W < 700;
    const val = (name, yr) => { const p = S.places[name] && S.places[name][yr]; return p ? (u15 ? p.under5 + p.a514 : p.over65) : 0; };
    const labelW = 44;
    const barW = W - labelW - (compact ? 0 : 172);
    const pitch = compact ? 150 : 118;
    const H = 6 + pitch + (compact ? 142 : 104);
    host.style.height = `${H}px`;
    let g = '';
    const tbl = [];
    const shares = {};
    [FIRST, LAST].forEach((yr, i) => {
      const tot = order.reduce((s, [n]) => s + val(n, yr), 0);
      const top = 6 + i * pitch;
      g += `<text x="0" y="${top + 24}" font-size="14" font-weight="600" fill="${COL.ink}">${yr}</text>`;
      let cx = labelW;
      const outs = [];
      const row = [yr];
      order.forEach(([n, short]) => {
        const share = (val(n, yr) / tot) * 100;
        shares[`${short}${yr}`] = share;
        const w = (share / 100) * barW;
        const hi = short === hiName;
        g += `<rect x="${cx}" y="${top}" width="${w}" height="36" fill="${hi ? hue : tint}" stroke="${hi ? '#fff' : hue}" stroke-width="${hi ? 2 : 1.5}" data-bar-value="${share.toFixed(2)}"/>`;
        const label = `${short} ${pct(share)}`;
        if (w >= label.length * 7.8 + 10) g += `<text x="${cx + w / 2}" y="${top + 23}" text-anchor="middle" font-size="14" font-weight="600" fill="${hi ? contrastText(hue) : COL.ink}">${esc(label)}</text>`;
        else outs.push({ mid: cx + w / 2, label, hi });
        row.push(pct(share));
        cx += w;
      });
      if (compact) {
        outs.forEach((o, k) => {
          const ly = top + 36 + 18 + k * 18;
          g += `<rect x="${labelW}" y="${ly - 11}" width="12" height="12" fill="${o.hi ? hue : tint}" stroke="${hue}" stroke-width="1.5"/><text x="${labelW + 18}" y="${ly}" font-size="14" fill="${COL.ink}">${esc(o.label)}</text>`;
        });
      } else {
        // staircase: leftmost label deepest, text starts right of its leader, so no line crosses a label
        outs.forEach((o, k) => {
          const lv = outs.length - 1 - k;
          const ly = top + 36 + 16 + lv * 15;
          g += `<line x1="${o.mid}" x2="${o.mid}" y1="${top + 36}" y2="${ly - 11}" stroke="${COL.ink}" stroke-width="1"/>`;
          g += `<text x="${o.mid + 5}" y="${ly}" font-size="14" fill="${COL.ink}">${esc(o.label)}</text>`;
        });
      }
      tbl.push(row);
    });
    const band = u15 ? 'under 15' : 'aged 65 and over';
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Stacked bars: each UN region's share of the world's people ${band}, 1950 and 2023, with ${hiName} first" aria-describedby="descD">${g}</svg>`;
    $('tableD').innerHTML = table(`Share of the world's people ${band} by UN region`, ['Year', ...order.map((r) => r[1])], tbl);
    $('descD').textContent = `Two bars, 1950 and 2023, showing each UN region's share of the world's people ${band}, starting with ${hiName}. A table follows.`;
    if (u15) $('hd').textContent = "Africa's share of the world's under-15s rose from 10.9% to 28.8%";
    else $('hd').textContent = `Asia held ${pct(shares[`Asia${LAST}`])} of the world's people aged 65 and over in 2023, up from ${pct(shares[`Asia${FIRST}`])} in 1950`;
    if (u15) {
      $('noteD').textContent = "The world has had fewer under-5s every year since 2017, yet Africa's share of the young keeps growing. Europe's share fell from 16.8% to 5.7%. These are shares, not counts: Africa had 583,925,019 people under 15 in 2023. Regions follow the UN grouping, which adds up to the world.";
    } else {
      const e50 = shares[`Europe${FIRST}`];
      const e23 = shares[`Europe${LAST}`];
      $('noteD').textContent = `Europe's share ${e23 < e50 ? 'fell' : 'rose'} from ${pct(e50)} to ${pct(e23)}. These are shares of the world total, not counts. Regions follow the UN grouping, which adds up to the world.`;
    }
    if (announce) $('liveD').textContent = `${$('hd').textContent}. ${$('noteD').textContent}`;
  }

  function drawWhich() {
    const host = $('whichC');
    if (!host || !Object.keys(S.places).length) return;
    const names = (yr) => Object.keys(S.places).filter((n) => { const p = S.places[n]; return isCountry(p.code) && p[yr] && p[yr].over65 > p[yr].under5; }).sort((a, b) => a.localeCompare(b, 'en'));
    host.innerHTML = [LAST, FIRST].map((yr) => { const l = names(yr); return `<p><strong>${yr}: ${l.length} countries</strong></p><p>${l.map(esc).join(', ')}.</p>`; }).join('');
  }

  function drawAll() {
    drawA(); drawB(); drawSentence(); drawStrip(); drawC(); drawD(); drawWhich();
  }

  // Wiring -----------------------------------------------------------------
  function updateReset() {
    $('reset').hidden = S.pick === DEFAULT_PICK && S.mode === 'people';
  }

  function setPick(name) {
    S.pick = name;
    $('pick').value = name;
    document.querySelectorAll('.q').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === name)));
    setYear('B', LAST, true);
    drawB(); drawSentence(); drawStrip(); drawC();
    updateReset();
  }

  function wire() {
    $('pick').addEventListener('change', (e) => setPick(e.target.value));
    document.querySelectorAll('.q').forEach((b) => b.addEventListener('click', () => setPick(b.dataset.pick)));
    document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', (e) => { if (e.target.checked) { S.mode = e.target.value; drawB(); updateReset(); } }));
    document.querySelectorAll('input[name="dim"]').forEach((r) => r.addEventListener('change', (e) => { if (e.target.checked) { S.dim = e.target.value; drawD(true); } }));
    $('reset').addEventListener('click', () => {
      S.mode = 'people';
      document.querySelector('input[name="mode"][value="people"]').checked = true;
      setPick(DEFAULT_PICK);
      $('pick').focus();
    });
    let timer = 0;
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      const w = $('app').clientWidth;
      if (w === lastW) return;
      lastW = w;
      clearTimeout(timer);
      timer = setTimeout(() => { if (S.ready) drawAll(); }, 120);
    });
    ro.observe($('app'));
  }

  function fail(err) {
    console.error(err);
    ['chartA', 'chartB', 'chartS', 'chartC', 'chartD'].forEach((id) => {
      const h = $(id);
      if (h && h.querySelector('.loading')) {
        h.innerHTML = '<div class="error-box" role="alert"><p>The figures did not load. Reload the page, or open the workbook again.</p><button type="button" class="reload">Reload</button></div>';
        h.querySelector('.reload').addEventListener('click', () => location.reload());
      }
    });
    $('ratio').textContent = '';
    $('sentence').textContent = 'The figures did not load.';
    document.documentElement.dataset.appState = 'error';
  }

  function addPlaces(rows) {
    rows.forEach((r) => {
      const n = r.Entity;
      const yr = Number(r.Year);
      S.places[n] = S.places[n] || {};
      S.places[n].code = r.Code && r.Code !== 'null' ? r.Code : '';
      S.places[n][yr] = { over65: Number(r.Over65), a2564: Number(r.Age25to64), a1524: Number(r.Age15to24), a514: Number(r.Age5to14), under5: Number(r.Under5) };
    });
  }

  // World and the default pick come with every year in the first query.
  function seriesFromPlaces(name) {
    const p = S.places[name];
    if (!p) return;
    S.series[name] = Object.keys(p).filter((k) => /^\d+$/.test(k)).map(Number).sort((a, b) => a - b).map((yr) => {
      const q = p[yr];
      return { year: yr, over65: q.over65, under5: q.under5, total: q.over65 + q.a2564 + q.a1524 + q.a514 + q.under5 };
    });
  }

  function findTypical() {
    const list = [];
    Object.keys(S.places).forEach((n) => {
      const p = S.places[n];
      if (!isCountry(p.code)) return;
      const a = mix(n, FIRST);
      const b = mix(n, LAST);
      if (!a || !b || b.total < 1e6) return;
      list.push({ n, rise: b.o65 - a.o65 });
    });
    list.sort((p, q) => p.rise - q.rise);
    S.typical = list.length ? list[Math.floor(list.length / 2)].n : null;
    S.bigCount = list.length;
  }

  function fillPicker() {
    const names = Object.keys(S.places).filter((n) => isCountry(S.places[n].code)).sort((a, b) => a.localeCompare(b, 'en'));
    const sel = $('pick');
    sel.innerHTML = ['World', ...names].map((n) => `<option value="${esc(n)}">${esc(n === 'World' ? 'World (all places)' : n)}</option>`).join('');
    sel.value = S.pick;
    S.countryCount = names.length;
  }

  function addSeries(rows) {
    const by = {};
    rows.forEach((r) => { (by[r.Entity] = by[r.Entity] || []).push(r); });
    Object.keys(by).forEach((n) => { S.series[n] = toSeries(by[n]); });
  }

  async function main() {
    wire();
    const first = await getData('first');
    addPlaces(first);
    seriesFromPlaces('World');
    seriesFromPlaces(DEFAULT_PICK);
    findTypical();
    fillPicker();
    drawAll();
    S.ready = true;
    document.documentElement.dataset.appState = 'ready';
    // Later: the rest, after the first draw.
    const catchUp = () => { if (!charts.B && S.series[S.pick]) { drawB(); drawSentence(); drawC(); } };
    const [quick, crossed] = await Promise.all([getData('quick'), getData('crossed')]);
    addSeries(quick);
    S.crossed = crossed.map((r) => ({ year: Number(r.Year), crossed: Number(r.Crossed), places: Number(r.Places) })).sort((a, b) => a.year - b.year);
    drawC();
    catchUp();
    const all = await getData('allyears');
    addSeries(all);
    catchUp();
  }

  main().catch(fail);
})();
