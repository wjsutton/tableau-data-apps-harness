(function () {
  'use strict';
  var root = document.getElementById('app');
  var BOUND_DATASOURCE_ID = '';
  var LAST_MILES = 0.21875; // 385 yards: the true length of the last segment (26.2188 - 26)
  var CLAMP = 45, NEUTRAL = 3, YMAX = 60;
  var MILE_LABELS = []; for (var q = 1; q <= 26; q++) MILE_LABELS.push(String(q)); MILE_LABELS.push('26.2');

  var state = { gender: 'Male', sort: 'place', q: '', sel: null, dnfOpen: false };
  var D = { Male: null, Female: null }, pending = {};
  var tipState = null, pinnedTip = false, chartMile = null;
  var els = {};
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setAppState(s) { document.documentElement.setAttribute('data-app-state', s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function fmtPace(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + pad(s % 60); }
  function fmtTime(s) { s = Math.round(s); return Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); }
  function median(a) { if (!a.length) return null; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function mean(a) { if (!a.length) return null; var t = 0; a.forEach(function (x) { t += x; }); return t / a.length; }
  function sgn(n) { return (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + Math.abs(Math.round(n)); }

  // ---------- colour ----------
  var FAST = [[3, '#EFEDE8'], [10, '#B9CFE6'], [22, '#3E6FA0'], [45, '#0B2A4A']];
  var SLOW = [[3, '#EFEDE8'], [10, '#F2B9B0'], [22, '#D9503F'], [45, '#9E1B2D']];
  function hex(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function devColor(d) {
    var a = Math.min(Math.abs(d), CLAMP);
    if (a <= NEUTRAL) return '#EFEDE8';
    var st = d < 0 ? FAST : SLOW;
    for (var i = 1; i < st.length; i++) {
      if (a <= st[i][0]) {
        var t = (a - st[i - 1][0]) / (st[i][0] - st[i - 1][0]), c0 = hex(st[i - 1][1]), c1 = hex(st[i][1]);
        return 'rgb(' + [0, 1, 2].map(function (k) { return Math.round(c0[k] + (c1[k] - c0[k]) * t); }).join(',') + ')';
      }
    }
    return st[st.length - 1][1];
  }

  // ---------- data ----------
  function extractData(result) { return result && Array.isArray(result.data) ? result.data : []; }
  function buildQuery(gender) {
    var f = [{ fieldCaption: 'Number' }, { fieldCaption: 'Runner' }, { fieldCaption: 'Place' }];
    for (var m = 1; m <= 26; m++) f.push({ fieldCaption: 'm' + m, calculation: 'SUM(IF [Mile]=' + m + ' THEN [Split Seconds] END)' });
    f.push({ fieldCaption: 'z', calculation: 'SUM(IF [Mile]=26.2 THEN [Split Seconds] END)' });
    return { fields: f, filters: [{ field: { fieldCaption: 'Gender' }, filterType: 'SET', values: [gender], exclude: false }] };
  }
  function prepare(rows, gender) {
    var out = {}; out[gender] = { runners: [] };
    rows.forEach(function (r) {
      r.Gender = gender;
      var sp = [], i, v;
      for (i = 1; i <= 26; i++) { v = r['m' + i]; sp.push(v == null ? null : Number(v)); }
      v = r.z; var lastSplit = v == null ? null : Number(v);
      var rec = sp.filter(function (x) { return x != null; });
      if (!rec.length || !out[r.Gender]) return;
      var med = median(rec), kept = [], excluded = [];
      sp.forEach(function (x, ix) { if (x == null) return; if (x > 1.5 * med) excluded.push(ix + 1); else kept.push(x); });
      var avg = mean(kept);
      var pace = sp.slice(), dev = sp.map(function (x) { return x == null ? null : x - avg; });
      pace.push(lastSplit == null ? null : lastSplit / LAST_MILES);
      dev.push(lastSplit == null ? null : lastSplit / LAST_MILES - avg);
      var cum = [], t = 0, ok = true;
      sp.concat([lastSplit]).forEach(function (x) { if (x == null) ok = false; if (ok) { t += x; cum.push(t); } else cum.push(null); });
      var fin = r.Place != null && lastSplit != null;
      var nm = String(r.Runner || ''), parts = nm.split(' '), short = parts.length > 1 ? parts[0].charAt(0) + '. ' + parts.slice(1).join(' ') : nm;
      var o = {
        bib: String(r.Number), name: nm, short: short, gender: r.Gender, fin: fin, place: r.Place == null ? null : Number(r.Place),
        split: sp, last: lastSplit, avg: avg, excluded: excluded, pace: pace, dev: dev, cum: cum, n: rec.length,
        finish: fin ? cum[26] : null, lastMile: rec.length
      };
      if (fin && sp.every(function (x) { return x != null; })) {
        var a1 = [], a2 = [], l6 = [], f20 = [];
        for (i = 0; i < 26; i++) { if (excluded.indexOf(i + 1) >= 0) continue; (i < 13 ? a1 : a2).push(sp[i]); (i >= 20 ? l6 : f20).push(sp[i]); }
        o.fade = mean(a2) - mean(a1);
        o.slowedLate = mean(l6) > mean(f20);
      } else { o.fade = null; o.slowedLate = null; }
      var bs = null, bf = null;
      for (i = 0; i < 26; i++) {
        if (dev[i] == null || excluded.indexOf(i + 1) >= 0) continue;
        if (!bs || dev[i] < bs.dev) bs = { mile: i + 1, dev: dev[i] };
        if (!bf || dev[i] > bf.dev) bf = { mile: i + 1, dev: dev[i] };
      }
      o.surge = bs; o.fadeMile = bf;
      out[r.Gender].runners.push(o);
    });
    [gender].forEach(function (g) {
      var Gd = out[g], i;
      Gd.byBib = {}; Gd.runners.forEach(function (r) { Gd.byBib[r.bib] = r; });
      Gd.rank = {}; Gd.runners.forEach(function (r) { Gd.rank[r.bib] = []; });
      for (i = 0; i < 27; i++) {
        var ix = i, have = Gd.runners.filter(function (r) { return r.cum[ix] != null; });
        have.forEach(function (r) { var c = 0; have.forEach(function (o) { if (o.cum[ix] < r.cum[ix]) c++; }); Gd.rank[r.bib][ix] = c + 1; });
      }
      Gd.med = [];
      for (i = 0; i < 27; i++) {
        var ix2 = i;
        Gd.med.push(median(Gd.runners.filter(function (r) { return r.dev[ix2] != null && !(ix2 < 26 && r.excluded.indexOf(ix2 + 1) >= 0); }).map(function (r) { return r.dev[ix2]; })));
      }
      Gd.fin = Gd.runners.filter(function (r) { return r.fin; });
      Gd.dnf = Gd.runners.filter(function (r) { return !r.fin; });
      Gd.fin.sort(function (a, b) { return a.place - b.place; });
      Gd.dnf.sort(function (a, b) { return b.lastMile - a.lastMile || a.name.localeCompare(b.name); });
      Gd.winner = Gd.fin[0];
    });
    return out[gender];
  }
  function G() { return D[state.gender]; }
  function genderWord() { return state.gender === 'Male' ? 'men' : 'women'; }
  function pron(r) { return r.gender === 'Male' ? 'his' : 'her'; }

  // ---------- text ----------
  function deckText() {
    var f = G().fin, late = f.filter(function (r) { return r.slowedLate; }).length;
    var top = f.slice(0, 10).map(function (r) { return r.fade; }), rest = f.slice(10).map(function (r) { return r.fade; });
    var s = late + ' of ' + f.length + ' ' + genderWord() + '’s finishers ran miles 21 to 26 slower than miles 1 to 20.';
    if (rest.length && top.length) s += ' In the second half the top ten slowed by a median ' + Math.round(median(top)) + ' s per mile, the rest of the field by ' + Math.round(median(rest)) + ' s.';
    return (late / f.length > 0.5 ? 'Most runners faded late. ' : '') + s;
  }
  function runnerSummary(r) {
    var s = r.name + ' ran ' + fmtPace(r.avg) + ' per mile on average';
    if (r.fade != null) s += (Math.abs(r.fade) < 1 ? ' and held an even pace' : r.fade > 0 ? ' and slowed by ' + Math.round(r.fade) + ' s per mile in the second half' : ' and sped up by ' + Math.round(-r.fade) + ' s per mile in the second half');
    else s += ' and dropped out after mile ' + r.lastMile;
    s += r.fin ? ', finishing in ' + fmtTime(r.finish) + (r.place ? ' (place ' + r.place + ')' : '') + '.' : '.';
    if (r.excluded.length) s += ' Average and colours ignore the stopped mile' + (r.excluded.length > 1 ? 's ' : ' ') + r.excluded.join(', ') + '.';
    return s;
  }
  function gridSummary() {
    var f = G().fin.filter(function (r) { return r.fade != null; });
    var a = f.slice().sort(function (x, y) { return y.fade - x.fade; })[0], b = f.slice().sort(function (x, y) { return x.fade - y.fade; })[0];
    return 'Biggest fade among ' + genderWord() + ': ' + a.name + ' (slowed ' + Math.round(a.fade) + ' s per mile in the second half). Biggest surge: ' + b.name + ' (' + (b.fade < 0 ? 'sped up ' + Math.round(-b.fade) : 'slowed only ' + Math.round(b.fade)) + ' s per mile). ' + G().dnf.length + ' did not finish (listed below the finishers).';
  }
  function tipHtml(r, i) {
    var d = r.dev[i], p = r.pace[i];
    var what = i === 26 ? 'the final 0.2 mile' : 'mile ' + (i + 1);
    if (p == null) return '<b>' + esc(r.name) + '</b>No split recorded for ' + what + '.';
    var stopped = i < 26 && r.excluded.indexOf(i + 1) >= 0;
    var dir = stopped ? 'a stopped mile, left out of the average' : (Math.abs(d) <= NEUTRAL ? 'on pace with ' + pron(r) + ' average' : Math.round(Math.abs(d)) + ' s ' + (d < 0 ? 'faster' : 'slower') + ' than ' + pron(r) + ' average');
    var rk = D[r.gender].rank[r.bib][i];
    var head = i === 26 ? 'Final 0.2 mile: ' + fmtPace(r.last) + ' (' + fmtPace(p) + ' per mile scaled)' : 'Mile ' + (i + 1) + ': ' + fmtPace(p);
    return '<b>' + esc(r.name) + '</b>' + head + ', ' + dir + '.' + (rk ? ' Place ' + rk + ' at this ' + (i === 26 ? 'finish' : 'mile') + '.' : '');
  }

  // ---------- list / order ----------
  function matches(r) {
    var q = state.q.trim().toLowerCase();
    return !q || r.name.toLowerCase().indexOf(q) >= 0 || r.bib.toLowerCase().indexOf(q) === 0;
  }
  function ordered() {
    var g = G(), f = g.fin.slice();
    if (state.sort === 'fade') f.sort(function (a, b) { return b.fade - a.fade; });
    else if (state.sort === 'surge') f.sort(function (a, b) { return a.fade - b.fade; });
    return f.concat(g.dnf);
  }
  function visibleListAll() { var o = ordered().filter(matches); return state.dnfOpen ? o : o.filter(function (r) { return r.fin; }); }

  // ---------- shell ----------
  function shell() {
    root.innerHTML =
      '<header><h1>2012 US Olympic Marathon Trials: mile by mile</h1><p class="deck" id="deck">Loading the race data</p></header>' +
      '<section class="controls" aria-label="Controls">' +
      '<fieldset class="ctl"><legend>Gender</legend><div class="seg" role="group" aria-label="Gender"><button type="button" id="gM" aria-pressed="true">Men</button><button type="button" id="gW" aria-pressed="false">Women</button></div></fieldset>' +
      '<div class="ctl"><label for="sort">Sort by</label><select id="sort"><option value="place">Finish place</option><option value="fade">Biggest fade</option><option value="surge">Biggest surge</option></select></div>' +
      '<div class="ctl grow"><label for="q">Find a runner</label><input id="q" type="search" placeholder="Name or bib, e.g. 7F" autocomplete="off"></div>' +
      '</section>' +
      '<div class="main" id="main">' +
      '<section class="card panel" id="panel" aria-label="Selected runner"><div class="panel-head"><div><h2>Selected runner</h2><p class="pname">Loading finish details</p></div></div><div class="pbody"><div class="skel"><div class="sb"></div><div class="sb"></div><div class="sb"></div></div></div></section>' +
      '<section class="card gridcard" aria-label="Runner by mile" id="gridcard"><h2>Pace by runner and mile</h2>' +
      '<div class="scale" id="scale"></div>' +
      '<div class="fwrap"><div class="frame sk" id="frame"><div class="skel" id="skel"><div class="loadmsg">Loading the race data</div><div class="prog" role="progressbar" aria-label="Loading"><i></i></div>' + new Array(15).join('<div class="sb"></div>') + '</div></div><div class="busy" id="busy" hidden role="status"><div class="loadmsg" id="busymsg">Loading the race data</div><div class="prog"><i></i></div></div></div>' +
      '<p class="note" id="gsum">&nbsp;</p>' +
      '</section></div>' +
      '<details class="about"><summary>About the race</summary><p>A marathon is 26.2 miles (42.2 km). The 2012 US Olympic Marathon Trials were held in Houston, Texas, on 14 January 2012. The top three finishers in each race earned places on the US Olympic team for London.</p><p>Every runner was timed at each mile marker, which is what this page shows. The course was a multi-lap route through the city.</p><p>Whole-mile splits are in seconds. The last segment is 0.2 mile and is rescaled to a per-mile pace.</p></details>' +
      '<footer><p>Source: USATF, 2012 Olympic Marathon Trials, Houston. Timing splits per mile.</p><p>Original viz by Will Sutton: <a href="https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/USA2012OlympicMarathon1MileSplits" target="_blank" rel="noopener noreferrer">USA 2012 Olympic Marathon 1 Mile Splits</a>.</p><p>Mile 26.2 is the last 0.2 mile (385 yards), scaled to a mile pace.</p></footer>' +
      '<div class="tip" id="tip" role="tooltip" hidden></div>';
    ['deck', 'gM', 'gW', 'sort', 'q', 'panel', 'frame', 'gsum', 'scale', 'tip', 'gridcard', 'busy', 'busymsg'].forEach(function (id) { els[id] = document.getElementById(id); });
    renderScale();
    bindControls();
  }
  function renderScale() {
    var st = []; for (var d = -CLAMP; d <= CLAMP; d += 5) st.push(devColor(d) + ' ' + ((d + CLAMP) / (2 * CLAMP) * 100).toFixed(1) + '%');
    els.scale.innerHTML = '<span><b>Pace vs own average</b> (seconds per mile)</span><span>' + CLAMP + ' s faster</span><span class="bar" role="img" aria-label="Colour scale from ' + CLAMP + ' seconds faster (navy) through on pace (pale) to ' + CLAMP + ' seconds slower (red)" style="background:linear-gradient(90deg,' + st.join(',') + ')"></span><span>' + CLAMP + ' s slower</span>' +
      '<span class="key"><span class="kx dn"></span>stopped here</span><span class="key"><span class="kx kd"></span>last 0.2 mile</span>';
  }

  // ---------- grid ----------
  var rowEls = {};
  var dnfBtn = null, emptyEl = null, headEl = null, rowsWrap = null;
  function rowHtml(r) {
    var cells = '', i;
    for (i = 0; i < 27; i++) {
      var d = r.dev[i], cls = 'c' + (i === 26 ? ' last' : ''), style = '';
      if (d != null) style = ' style="background:' + devColor(r.excluded.indexOf(i + 1) >= 0 && i < 26 ? CLAMP : d) + '"';
      else if (!r.fin && i === r.lastMile) cls += ' dnfx';
      cells += '<div class="' + cls + '" data-i="' + i + '"' + style + '></div>';
    }
    return '<div class="lb"><span class="pl" role="gridcell">' + (r.place == null ? 'DNF' : r.place) + '</span><span class="nm" role="rowheader" title="' + esc(r.name) + '">' + esc(r.name) + '<span class="bib">' + esc(r.bib) + '</span></span><span class="ft" role="gridcell">' + (r.finish ? fmtTime(r.finish) : 'mile ' + r.lastMile) + '</span><span class="ap" role="gridcell">' + fmtPace(r.avg) + '</span></div><div class="cells" role="presentation" aria-hidden="true">' + cells + '</div>';
  }
  function makeRow(r) {
    var e = document.createElement('div');
    e.className = 'row'; e.setAttribute('role', 'row'); e.tabIndex = -1; e.dataset.bib = r.bib;
    e.setAttribute('aria-label', r.name + ', ' + (r.place ? 'place ' + r.place + ', finish ' + fmtTime(r.finish) : 'did not finish, stopped after mile ' + r.lastMile) + ', average pace ' + fmtPace(r.avg) + ' per mile');
    e.innerHTML = rowHtml(r);
    return e;
  }
  function headHtml() {
    var h = '<div class="lb" role="presentation"><span class="pl">Place</span><span class="nm">Runner</span><span class="ft">Finish</span><span class="ap">Avg /mile</span></div><div class="cells" aria-hidden="true">';
    for (var i = 0; i < 27; i++) h += '<div class="c' + (i === 26 ? ' last' : '') + (i !== 0 && (i + 1) % 5 !== 0 ? ' hp' : '') + '"><span>' + MILE_LABELS[i] + '</span></div>';
    return h + '</div>';
  }
  function ensureGrid() {
    var f = els.frame;
    if (f.querySelector('#skel')) f.innerHTML = '';
    f.classList.remove('sk');
    if (!f.getAttribute('role')) {
      f.setAttribute('role', 'grid'); f.setAttribute('aria-label', 'Runner by mile grid. Rows are runners, columns are miles. Colours compare each mile with the runner’s own average pace.');
      f.setAttribute('aria-rowcount', '0');
      headEl = document.createElement('div'); headEl.className = 'gh'; headEl.setAttribute('role', 'presentation'); headEl.innerHTML = headHtml();
      rowsWrap = document.createElement('div'); rowsWrap.id = 'rows'; rowsWrap.setAttribute('role', 'rowgroup');
      emptyEl = document.createElement('div'); emptyEl.className = 'empty'; emptyEl.hidden = true;
      dnfBtn = document.createElement('button'); dnfBtn.type = 'button'; dnfBtn.className = 'dnfbtn';
      f.appendChild(headEl); f.appendChild(rowsWrap); f.appendChild(emptyEl);
      dnfBtn.addEventListener('click', function () { state.dnfOpen = !state.dnfOpen; renderGrid(false); if (state.dnfOpen) els.frame.scrollTop = Math.max(0, dnfBtn.parentNode.offsetTop - headEl.offsetHeight); });
    }
  }
  function renderGrid(animate) {
    ensureGrid();
    var g = G(), list = ordered().filter(matches), fins = list.filter(function (r) { return r.fin; }), dns = list.filter(function (r) { return !r.fin; });
    var showDnf = state.dnfOpen, key = state.gender;
    rowEls[key] = rowEls[key] || {};
    var old = {};
    if (animate && !reduceMotion) Array.prototype.forEach.call(rowsWrap.children, function (c) { if (c.dataset && c.dataset.bib) old[c.dataset.bib] = c.offsetTop; });
    var frag = document.createDocumentFragment();
    function add(r) { var e = rowEls[key][r.bib] || (rowEls[key][r.bib] = makeRow(r)); e.hidden = false; frag.appendChild(e); }
    fins.forEach(add);
    var dnfLabel = 'Did not finish (' + g.dnf.length + ' ' + genderWord() + ')';
    if (g.dnf.length) {
      dnfBtn.setAttribute('aria-expanded', showDnf ? 'true' : 'false');
      dnfBtn.innerHTML = '<span aria-hidden="true">' + (showDnf ? '▾' : '▸') + '</span> ' + esc(dnfLabel) + (state.q.trim() ? ' - ' + dns.length + ' match' + (dns.length === 1 ? '' : 'es') : '');
      dnfBtn.setAttribute('aria-label', dnfLabel + (showDnf ? ', expanded' : ', collapsed'));
      var wrapRow = document.createElement('div'); wrapRow.setAttribute('role', 'presentation'); wrapRow.appendChild(dnfBtn); frag.appendChild(wrapRow);
      if (showDnf) dns.forEach(add);
    }
    rowsWrap.innerHTML = '';
    rowsWrap.appendChild(frag);
    els.frame.setAttribute('aria-rowcount', String(visibleListAll().length));
    var none = fins.length === 0 && (!showDnf || dns.length === 0);
    emptyEl.hidden = !none;
    if (none) {
      emptyEl.innerHTML = '<p>No runner matches “' + esc(state.q) + '”. Try a surname or a bib like 7F.</p><button type="button" class="btn" id="clearq">Clear</button>';
      document.getElementById('clearq').addEventListener('click', clearSearch);
    }
    if (animate && !reduceMotion && els.frame.animate) {
      var fr = els.frame.getBoundingClientRect(), n = 0;
      Array.prototype.forEach.call(rowsWrap.children, function (c) {
        if (!c.dataset || !c.dataset.bib || !(c.dataset.bib in old)) return;
        var dy = old[c.dataset.bib] - c.offsetTop; if (!dy || n > 60) return;
        var top = c.getBoundingClientRect().top; if (top > fr.bottom + 40 || top < fr.top - 40) return; n++;
        c.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
      });
    }
    updateRovingFocus();
    els.gsum.textContent = gridSummary();
    refreshTip();
  }
  function updateRovingFocus() {
    var any = false;
    Array.prototype.forEach.call(rowsWrap.querySelectorAll('.row'), function (e) {
      var sel = e.dataset.bib === state.sel; e.setAttribute('aria-selected', sel ? 'true' : 'false');
      e.tabIndex = sel ? 0 : -1; if (sel) any = true;
      var r = G().byBib[e.dataset.bib];
      Array.prototype.forEach.call(e.querySelectorAll('.c.mk'), function (c) { c.classList.remove('mk'); });
      if (sel && r) [r.surge, r.fadeMile].forEach(function (m) { if (m) { var c = e.querySelector('.c[data-i="' + (m.mile - 1) + '"]'); if (c) c.classList.add('mk'); } });
    });
    if (!any) { var f = rowsWrap.querySelector('.row'); if (f) f.tabIndex = 0; }
  }
  function scrollToRow(bib) {
    var e = rowsWrap.querySelector('.row[data-bib="' + bib + '"]'); if (!e) return;
    var fr = els.frame, top = e.offsetTop, h = e.offsetHeight, hh = headEl.offsetHeight;
    if (top < fr.scrollTop + hh) fr.scrollTop = Math.max(0, top - hh - 4);
    else if (top + h > fr.scrollTop + fr.clientHeight) fr.scrollTop = top + h - fr.clientHeight + 4;
  }

  // ---------- panel ----------
  function chartSvg(r, W) {
    var H = W > 480 ? 150 : 132, L = 40, Rm = 6, T = 32, B = 42, pw = W - L - Rm, ph = H - T - B, y0 = T + ph / 2, sc = (ph / 2) / YMAX;
    var gap = 5, slot = (pw - gap) / 27, bw = Math.max(3, slot - 2), x = function (i) { return L + i * slot + (i === 26 ? gap : 0); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(runnerSummary(r)) + '" focusable="false">';
    [-60, -30, 0, 30, 60].forEach(function (v) {
      var y = y0 - v * sc;
      s += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y + '" y2="' + y + '" stroke="' + (v === 0 ? '#6B7280' : '#E3E1DA') + '" stroke-width="' + (v === 0 ? 1.5 : 1) + '"/>';
      s += '<text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '</text>';
    });
    s += '<text x="' + L + '" y="10">Slower ↑ (s per mile vs own average)</text><text x="' + L + '" y="' + (H - B + 12) + '">Faster ↓</text>';
    var cutUp = [], cutDn = [];
    var med = D[r.gender].med, pts = [];
    for (var i = 0; i < 27; i++) {
      var d = r.dev[i], cx = x(i) + bw / 2;
      if (med[i] != null) pts.push(cx + ',' + (y0 - Math.max(-YMAX, Math.min(YMAX, med[i])) * sc));
      if (d == null) continue;
      var stopped = i < 26 && r.excluded.indexOf(i + 1) >= 0, dd = stopped ? YMAX * 2 : d, v = Math.max(-YMAX, Math.min(YMAX, dd)), cut = Math.abs(dd) > YMAX;
      var h = Math.max(1, Math.abs(v) * sc), top = v >= 0 ? y0 - h : y0;
      s += '<rect x="' + x(i) + '" y="' + top + '" width="' + bw + '" height="' + h + '" fill="' + devColor(stopped ? CLAMP : d) + '" stroke="' + (Math.abs(d) <= NEUTRAL ? '#B8B3A6' : 'none') + '" stroke-width="1" rx="1.5"' + (i === 26 ? ' stroke-dasharray="2 2" opacity=".6"' : '') + '/>';
      if (cut) {
        var by = v > 0 ? y0 - YMAX * sc : y0 + YMAX * sc;
        s += '<path d="M' + (x(i) - 1) + ',' + (by + (v > 0 ? 6 : -6)) + ' l' + ((bw + 2) / 2) + ',' + (v > 0 ? -3 : 3) + ' l' + ((bw + 2) / 2) + ',' + (v > 0 ? 3 : -3) + '" fill="none" stroke="#fff" stroke-width="2"/>';
        (v > 0 ? cutUp : cutDn).push({ m: i, text: stopped ? 'mile ' + (i + 1) + ' stopped (' + fmtPace(r.split[i]) + ')' : 'mile ' + (i + 1) + ' ' + sgn(d) + ' s', val: Math.abs(d) });
      }
    }
    function cutLabel(list, y, anchor, xx) {
      if (!list.length) return '';
      var t = 'Off scale: ' + list.map(function (c) { return c.text; }).join(', ');
      if (t.length > (W > 480 ? 90 : 44)) t = 'Off scale: miles ' + list.map(function (c) { return MILE_LABELS[c.m]; }).join(', ') + ' (up to ' + Math.round(Math.max.apply(null, list.map(function (c) { return c.val; }))) + ' s)';
      return '<text class="cut" x="' + xx + '" y="' + y + '" text-anchor="' + anchor + '">' + t + '</text>';
    }
    s += cutLabel(cutUp, T - 6, 'start', L) + cutLabel(cutDn, H - B + 12, 'end', W - Rm);
    if (pts.length > 1) s += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#4B5563" stroke-width="1.5" stroke-opacity=".6" stroke-linejoin="round"/>';
    for (var m = 1; m <= 26; m++) if (m % 5 === 0) s += '<text x="' + (x(m - 1) + bw / 2) + '" y="' + (H - B + 24) + '" text-anchor="middle">' + m + '</text>';
    if (W > 480) s += '<text x="' + (x(26) + bw / 2) + '" y="' + (H - B + 24) + '" text-anchor="middle">26.2</text>';
    s += '<text x="' + (L - 6) + '" y="' + (H - B + 24) + '" text-anchor="end">Mile</text><text x="' + (L - 6) + '" y="' + (H - 6) + '" text-anchor="end">Pace</text>';
    [5, 10, 15, 20, 26].forEach(function (m) { if (r.pace[m - 1] != null) s += '<text x="' + (x(m - 1) + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + fmtPace(r.pace[m - 1]) + '</text>'; });
    if (chartMile != null) s += '<rect x="' + (x(chartMile) - 1) + '" y="' + T + '" width="' + (bw + 2) + '" height="' + ph + '" fill="none" stroke="#111827" stroke-width="1.5" rx="2"/>';
    for (i = 0; i < 27; i++) s += '<rect class="hit" data-i="' + i + '" x="' + (x(i) - 1) + '" y="' + T + '" width="' + slot + '" height="' + (H - T) + '" fill="transparent"/>';
    return s + '</svg>';
  }
  function statHtml(k, v, n) { return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (n ? '<div class="n">' + n + '</div>' : '') + '</div>'; }
  function renderPanel() {
    var r = G().byBib[state.sel]; if (!r) return;
    var list = visibleListAll(), ix = list.indexOf(r);
    var html = '<div class="panel-head"><div><h2 style="margin-bottom:4px">Selected runner</h2><p class="pname" id="pname">' + esc(r.name) + '</p><p class="psub">' + (r.gender === 'Male' ? 'Men' : 'Women') + ', bib ' + esc(r.bib) + (r.fin ? '' : ', did not finish') + '</p></div>' +
      '<div class="steps" role="group" aria-label="Step through runners"><button type="button" class="btn" id="prev" aria-label="Previous runner"' + (ix <= 0 ? ' disabled' : '') + '>← Previous</button><button type="button" class="btn" id="next" aria-label="Next runner"' + (ix >= list.length - 1 && ordered().filter(matches).length <= list.length ? ' disabled' : '') + '>Next →</button></div></div>';
    html += '<div class="pbody"><div class="stats">' + statHtml('Place', r.place == null ? 'DNF' : r.place, r.fin ? '' : 'out after mile ' + r.lastMile) + statHtml('Finish time', r.finish ? fmtTime(r.finish) : '–') +
      statHtml('Average pace', fmtPace(r.avg), 'per mile') + statHtml('Fade', r.fade == null ? 'n/a' : sgn(r.fade) + ' s', r.fade == null ? 'needs a full race' : 'per mile, miles 14-26 vs 1-13') +
      statHtml('Biggest surge', r.surge ? 'Mile ' + r.surge.mile : '–', r.surge ? Math.round(Math.abs(r.surge.dev)) + ' s faster than average' : '') + '</div>';
    html += '<p class="summary" id="summary">' + esc(runnerSummary(r)) + '</p>';
    html += '<div class="chartwrap" id="chartwrap" tabindex="0" role="group" aria-label="Pace chart for ' + esc(r.name) + '. Use left and right arrow keys to read each mile."></div>';
    html += '<div class="legend"><span><i style="background:#0B2A4A"></i>Faster than own average</span><span><i style="background:#9E1B2D"></i>Slower than own average</span><span><i class="ln"></i>Field median (' + genderWord() + ')</span><span>Axis cut at ±60 s</span></div>';
    var rows = '';
    for (var i = 0; i < 27; i++) if (r.pace[i] != null) rows += '<tr><td>' + MILE_LABELS[i] + '</td><td>' + fmtPace(r.pace[i]) + '</td><td>' + sgn(r.dev[i]) + '</td><td>' + (D[r.gender].rank[r.bib][i] || '') + '</td></tr>';
    html += '<details class="tbl"><summary>Show this runner as a table</summary><div class="tw"><table><thead><tr><th scope="col">Mile</th><th scope="col">Pace per mile</th><th scope="col">s vs average</th><th scope="col">Place at mile</th></tr></thead><tbody>' + rows + '</tbody></table></div></details></div>';
    var od = els.panel.querySelector('details.tbl'), open = od && od.open;
    els.panel.innerHTML = html;
    if (open) els.panel.querySelector('details.tbl').open = true;
    drawChart();
    document.getElementById('prev').addEventListener('click', function () { step(-1); });
    document.getElementById('next').addEventListener('click', function () { step(1); });
    var cw = document.getElementById('chartwrap');
    cw.addEventListener('keydown', chartKey);
    cw.addEventListener('blur', function () { if (chartMile != null) { chartMile = null; hideTip(); drawChart(); } });
  }
  function drawChart() {
    var r = G().byBib[state.sel], cw = document.getElementById('chartwrap'); if (!r || !cw) return;
    var W = Math.max(280, Math.floor(cw.clientWidth || 600));
    cw.innerHTML = chartSvg(r, W);
    var svg = cw.querySelector('svg');
    function hit(e) { var t = e.target; return t && t.classList && t.classList.contains('hit') ? +t.dataset.i : null; }
    svg.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var i = hit(e); if (i == null) return; showTip(r, i, e.clientX, e.clientY, false); });
    svg.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch' && !pinnedTip) hideTip(); });
    svg.addEventListener('click', function (e) { var i = hit(e); if (i == null) return; showTip(r, i, e.clientX, e.clientY, e.pointerType === 'touch'); });
  }
  function chartKey(e) {
    var r = G().byBib[state.sel]; if (!r) return;
    if (e.key === 'Escape') { chartMile = null; hideTip(); drawChart(); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    var max = r.pace.reduce(function (a, p, i) { return p != null ? i : a; }, 0);
    if (e.key === 'Home') chartMile = 0; else if (e.key === 'End') chartMile = max;
    else if (chartMile == null) chartMile = e.key === 'ArrowRight' ? 0 : max;
    else chartMile = Math.max(0, Math.min(max, chartMile + (e.key === 'ArrowRight' ? 1 : -1)));
    drawChart();
    var rect = document.getElementById('chartwrap').getBoundingClientRect();
    showTip(r, chartMile, rect.left + rect.width * (0.1 + 0.85 * chartMile / 27), rect.top + 20, true);
  }

  // ---------- tooltip ----------
  function showTip(r, i, x, y, pin) { tipState = { bib: r.bib, g: r.gender, i: i, x: x, y: y }; pinnedTip = !!pin; paintTip(); }
  function paintTip() {
    if (!tipState) return;
    var r = D[tipState.g].byBib[tipState.bib], t = els.tip; if (!r) return hideTip();
    t.innerHTML = tipHtml(r, tipState.i); t.hidden = false;
    var w = t.offsetWidth, h = t.offsetHeight, x = tipState.x + 14, y = tipState.y + 14;
    if (x + w > window.innerWidth - 6) x = Math.max(6, tipState.x - w - 14);
    if (y + h > window.innerHeight - 6) y = Math.max(6, tipState.y - h - 14);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }
  function hideTip() { tipState = null; pinnedTip = false; if (els.tip) els.tip.hidden = true; }
  function refreshTip() {
    if (!tipState) return;
    if (D[tipState.g] !== G() || !D[tipState.g].byBib[tipState.bib]) return hideTip();
    paintTip();
  }

  // ---------- actions ----------
  function select(bib, opts) {
    opts = opts || {};
    var r = G().byBib[bib]; if (!r) return;
    state.sel = bib;
    if (!r.fin && !state.dnfOpen) { state.dnfOpen = true; renderGrid(false); }
    chartMile = null;
    updateRovingFocus(); renderPanel(); if (!opts.noScroll) scrollToRow(bib);
    if (opts.focus) { var e = rowsWrap.querySelector('.row[data-bib="' + bib + '"]'); if (e) e.focus({ preventScroll: true }); }
    refreshTip();
  }
  function step(d) {
    var list = visibleListAll(), ix = list.indexOf(G().byBib[state.sel]), nx = ix < 0 ? 0 : ix + d;
    if (nx < 0) return;
    if (nx >= list.length) {
      if (ordered().filter(matches).length > list.length) { state.dnfOpen = true; renderGrid(false); list = visibleListAll(); } else return;
    }
    select(list[nx].bib);
    var b = document.getElementById(d < 0 ? 'prev' : 'next'); if (b && !b.disabled) b.focus();
  }
  function clearSearch() { state.q = ''; els.q.value = ''; renderGrid(false); renderPanel(); els.q.focus(); }
  function setGender(g) {
    if (state.gender === g) return;
    hideTip();
    els.gM.setAttribute('aria-pressed', String(g === 'Male')); els.gW.setAttribute('aria-pressed', String(g === 'Female'));
    var prev = state.gender;
    state.gender = g;
    if (D[g]) { applyGender(); return; }
    // the other gender is still loading (or failed): show a waiting state, then draw it
    setAppState('loading'); els.busy.hidden = false; els.busymsg.textContent = 'Loading ' + (g === 'Male' ? 'the men\u2019s' : 'the women\u2019s') + ' results';
    els.panel.setAttribute('aria-busy', 'true');
    fetchGender(g).then(function () {
      els.busy.hidden = true; els.panel.removeAttribute('aria-busy');
      if (state.gender === g) { applyGender(); requestAnimationFrame(function () { setAppState('ready'); }); }
    }).catch(function (err) {
      els.busy.hidden = true; els.panel.removeAttribute('aria-busy');
      state.gender = prev; els.gM.setAttribute('aria-pressed', String(prev === 'Male')); els.gW.setAttribute('aria-pressed', String(prev === 'Female'));
      showError((err && (err.message || err.errorCode)) || String(err), function () { restoreAfterError(); setGender(g); });
    });
  }
  function applyGender() {
    state.q = ''; els.q.value = ''; state.dnfOpen = false; state.sel = G().winner.bib;
    els.deck.textContent = deckText();
    renderGrid(false); renderPanel(); els.frame.scrollTop = 0;
  }
  function restoreAfterError() { setAppState('ready'); els.deck.textContent = deckText(); renderGrid(false); renderPanel(); }
  function bindControls() {
    els.gM.addEventListener('click', function () { setGender('Male'); });
    els.gW.addEventListener('click', function () { setGender('Female'); });
    els.sort.addEventListener('change', function () { state.sort = els.sort.value; renderGrid(true); renderPanel(); scrollToRow(state.sel); });
    els.q.addEventListener('input', function () {
      state.q = els.q.value;
      if (state.q.trim()) { var m = ordered().filter(matches); if (m.length && !m.some(function (r) { return r.fin; })) state.dnfOpen = true; }
      renderGrid(false);
      var first = visibleListAll()[0];
      if (state.q.trim() && first) { state.sel = first.bib; updateRovingFocus(); renderPanel(); els.frame.scrollTop = 0; }
    });
    els.q.addEventListener('keydown', function (e) { if (e.key === 'Escape' && els.q.value) { e.preventDefault(); state.q = ''; els.q.value = ''; renderGrid(false); } });
    var fr = els.frame;
    // a pointer on the sticky mile header counts as a pointer on the first visible row, so a tap near the top still works
    function targetCell(e) {
      var t = e.target, c = t.closest && t.closest('.c[data-i]'), row = t.closest && t.closest('.row');
      if (c && row && row.dataset.bib) return { row: row, c: c };
      if (headEl && t.closest && t.closest('.gh')) {
        var el = document.elementFromPoint(e.clientX, headEl.getBoundingClientRect().bottom + 3);
        c = el && el.closest('.c[data-i]'); row = el && el.closest('.row');
        if (c && row && row.dataset.bib) return { row: row, c: c };
      }
      return null;
    }
    fr.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var t = targetCell(e);
      if (t) showTip(G().byBib[t.row.dataset.bib], +t.c.dataset.i, e.clientX, e.clientY, false); else if (!pinnedTip) hideTip();
    });
    fr.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch' && !pinnedTip) hideTip(); });
    fr.addEventListener('click', function (e) {
      var t = targetCell(e), row = t ? t.row : (e.target.closest && e.target.closest('.row')); if (!row || !row.dataset.bib) return;
      select(row.dataset.bib, { noScroll: true });
      var coarse = e.pointerType !== 'mouse' || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (t) showTip(G().byBib[row.dataset.bib], +t.c.dataset.i, e.clientX, e.clientY, coarse);
    });
    fr.addEventListener('keydown', function (e) {
      var row = e.target.closest && e.target.closest('.row'); if (!row || e.target !== row) return;
      var list = visibleListAll(), ix = list.indexOf(G().byBib[row.dataset.bib]), nx = null;
      if (e.key === 'ArrowDown') nx = Math.min(list.length - 1, ix + 1); else if (e.key === 'ArrowUp') nx = Math.max(0, ix - 1);
      else if (e.key === 'Home') nx = 0; else if (e.key === 'End') nx = list.length - 1;
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(row.dataset.bib, { focus: true }); return; }
      else if (e.key === 'Escape') { hideTip(); return; }
      if (nx == null) return;
      e.preventDefault();
      var tgt = rowsWrap.querySelector('.row[data-bib="' + list[nx].bib + '"]');
      if (tgt) { Array.prototype.forEach.call(rowsWrap.querySelectorAll('.row'), function (x) { x.tabIndex = -1; }); tgt.tabIndex = 0; tgt.focus({ preventScroll: true }); scrollToRow(list[nx].bib); }
    });
    document.addEventListener('pointerdown', function (e) { if (pinnedTip && !(e.target.closest && e.target.closest('#frame, #chartwrap, .controls, .panel-head'))) hideTip(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tipState) { hideTip(); if (chartMile != null) { chartMile = null; drawChart(); } } });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (D[state.gender]) drawChart(); }, 120); });
  }

  // ---------- boot ----------
  function skeleton() { return '<div class="skel" id="skel"><div class="loadmsg">Loading the race data</div><div class="prog" role="progressbar" aria-label="Loading"><i></i></div>' + new Array(15).join('<div class="sb"></div>') + '</div>'; }
  function showError(msg, retry) {
    setAppState('error');
    if (!els.frame) shell();
    els.deck.textContent = 'The race data could not be loaded.';
    els.frame.removeAttribute('role'); els.frame.removeAttribute('aria-label');
    els.frame.innerHTML = '<div class="errbox" role="alert"><p>Could not load the race data: ' + esc(msg) + '</p><button type="button" class="btn" id="retry">Retry</button></div>';
    els.panel.innerHTML = '<div class="panel-head"><div><h2>Selected runner</h2><p class="pname">No data yet</p></div></div><div class="pbody"><p class="note">Pick a runner once the data loads.</p></div>';
    document.getElementById('retry').addEventListener('click', function () {
      if (retry) { retry(); return; }
      setAppState('loading'); els.deck.textContent = 'Loading the race data'; els.frame.classList.add('sk'); els.frame.innerHTML = skeleton(); load();
    });
  }
  function getDataSources() {
    var wb = tableau.extensions.workbook;
    if (wb && typeof wb.getAllDataSourcesAsync === 'function') return wb.getAllDataSourcesAsync();
    var wc = tableau.extensions.worksheetContent;
    if (wc && wc.worksheet && typeof wc.worksheet.getDataSourcesAsync === 'function') return wc.worksheet.getDataSourcesAsync();
    return Promise.resolve([]);
  }
  function findDataSource(list) {
    if (!list || !list.length) return null;
    if (!BOUND_DATASOURCE_ID) return list[0];
    var f = list.filter(function (d) { return d && d.id === BOUND_DATASOURCE_ID; });
    if (!f.length) throw new Error('Data source "' + BOUND_DATASOURCE_ID + '" is not in this workbook');
    return f[0];
  }
  var inited = false;
  var dsP = null;
  function getDs() {
    if (!dsP) dsP = (inited ? Promise.resolve() : tableau.extensions.initializeAsync()).then(function () { inited = true; return getDataSources(); }).then(function (list) {
      var ds = findDataSource(list);
      if (!ds) throw new Error('no data source found in the workbook');
      return ds;
    });
    dsP.catch(function () { dsP = null; });
    return dsP;
  }
  // One query per gender: only the rows the first view needs, so the first answer is small.
  function fetchGender(g) {
    if (D[g]) return Promise.resolve();
    if (pending[g]) return pending[g];
    pending[g] = getDs().then(function (ds) { return ds.queryAsync(buildQuery(g)); }).then(function (res) {
      var rows = extractData(res);
      if (!rows.length) throw new Error('the data source returned no rows');
      var d = prepare(rows, g);
      if (!d.winner) throw new Error('the race data is incomplete');
      D[g] = d; pending[g] = null;
    }, function (err) { pending[g] = null; throw err; });
    return pending[g];
  }
  function loadOther() { fetchGender(state.gender === 'Male' ? 'Female' : 'Male').catch(function () {}); }
  function load() {
    fetchGender(state.gender).then(function () {
      state.sel = G().winner.bib;
      els.deck.textContent = deckText();
      renderGrid(false); renderPanel();
      requestAnimationFrame(function () { requestAnimationFrame(function () { setAppState('ready'); loadOther(); }); });
    }).catch(function (err) { showError((err && (err.message || err.errorCode)) || String(err)); });
  }
  function boot() {
    if (!root) return;
    setAppState('loading');
    shell();
    if (!window.tableau || !tableau.extensions) { showError('the Tableau Extensions API did not load'); return; }
    load();
  }
  boot();
})();
