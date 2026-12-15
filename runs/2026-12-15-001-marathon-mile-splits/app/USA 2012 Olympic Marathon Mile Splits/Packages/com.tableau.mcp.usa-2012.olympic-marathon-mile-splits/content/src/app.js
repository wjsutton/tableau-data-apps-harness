(function () {
  'use strict';

  // =========================================================================
  // Constants — stat-strip numbers are verbatim from data-profile.md's checked
  // findings (1,2,3,5,6), each double-checked live against the published
  // datasource with query-datasource before being hardcoded here. Everything
  // else in this app (trend chart, spotlight, heatmaps) comes from a live
  // ds.queryAsync call at runtime.
  // =========================================================================
  var STATS = {
    starters: { total: 297, men: 111, women: 186 },
    finished: { total: 237, dnf: 60, menFinished: 85, womenFinished: 152, menDnfPct: 23.4, womenDnfPct: 18.3 },
    fastest: { menName: 'Meb Keflezighi', menTime: '2:09:08', womenName: 'Shalane Flanagan', womenTime: '2:25:38' },
    avgFinish: { men: '2:19:04', women: '2:44:53' },
    pacing: { fadedPct: 97.5, negativeSplitCount: 6, finisherCount: 237 }
  };
  var CRAIG_CURLEY_BIB = '94M';
  var DEFAULT_RUNNER_NAME = 'Meb Keflezighi';

  var MILE_VALUES = (function () {
    var arr = [];
    for (var i = 1; i <= 26; i++) arr.push(i);
    arr.push(26.2);
    return arr;
  })();
  function mileKey(v) { return Math.round(v * 10); }

  var root = document.getElementById('app');
  var htmlEl = document.documentElement;

  // =========================================================================
  // Small formatting helpers
  // =========================================================================
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function fmtHMS(totalSeconds) {
    var t = Math.round(totalSeconds);
    var h = Math.floor(t / 3600);
    var m = Math.floor((t % 3600) / 60);
    var s = t % 60;
    return h > 0 ? (h + ':' + pad2(m) + ':' + pad2(s)) : (m + ':' + pad2(s));
  }
  function fmtMS(totalSeconds) {
    var t = Math.round(totalSeconds);
    var m = Math.floor(t / 60);
    var s = t % 60;
    return m + ':' + pad2(s);
  }
  function clearEl(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function el(tag, className, text) {
    var e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  // =========================================================================
  // Tableau Extensions API wiring
  // =========================================================================
  var BOUND_DATASOURCE_ID = '';

  function extractData(result) {
    return result && Array.isArray(result.data) ? result.data : [];
  }
  function getDataSources() {
    var wb = tableau.extensions.workbook;
    if (wb && typeof wb.getAllDataSourcesAsync === 'function') {
      return wb.getAllDataSourcesAsync();
    }
    var wc = tableau.extensions.worksheetContent;
    if (wc && wc.worksheet && typeof wc.worksheet.getDataSourcesAsync === 'function') {
      return wc.worksheet.getDataSourcesAsync();
    }
    return Promise.resolve([]);
  }
  function findDataSource(list) {
    if (!BOUND_DATASOURCE_ID) return (list && list.length) ? list[0] : null;
    var found = null;
    (list || []).forEach(function (d) { if (d && d.id === BOUND_DATASOURCE_ID) found = d; });
    return found || ((list && list.length) ? list[0] : null);
  }

  var DS = null; // live datasource handle, set once at boot

  function runQuery(query) {
    return DS.queryAsync(query).then(extractData);
  }

  // ---- Query builders (same field/filter shape as VDS query-datasource) ----
  function q_trend() {
    return runQuery({
      fields: [
        { fieldCaption: 'mile' },
        { fieldCaption: 'gender' },
        { fieldCaption: 'pace_seconds_per_mile', function: 'AVG', fieldAlias: 'avg_pace' }
      ],
      filters: [{ field: { fieldCaption: 'dnf' }, filterType: 'SET', values: ['False'] }]
    });
  }
  function q_roster() {
    return runQuery({
      fields: [
        { fieldCaption: 'bib' }, { fieldCaption: 'name' }, { fieldCaption: 'gender' },
        { fieldCaption: 'place' }, { fieldCaption: 'dnf' }
      ],
      filters: [{ field: { fieldCaption: 'mile' }, filterType: 'SET', values: [1] }]
    });
  }
  var DETAIL_FIELDS = [
    { fieldCaption: 'bib' }, { fieldCaption: 'name' }, { fieldCaption: 'gender' },
    { fieldCaption: 'place' }, { fieldCaption: 'dnf' }, { fieldCaption: 'mile' },
    { fieldCaption: 'pace_seconds_per_mile' }, { fieldCaption: 'split_time_seconds' },
    { fieldCaption: 'cumulative_time_seconds' }
  ];
  // place is gender-scoped (place "1" appears once per gender; DNF runners carry place "DNF", never a
  // numeric string, per data-profile.md's caveats) — so a single SET filter on place 1-10 returns exactly
  // the top-10-per-gender detail rows in one round trip, with DNF runners excluded automatically. Verified
  // live with query-datasource before relying on it: 540 rows back (20 bibs x 27 mile rows), 10 distinct
  // bibs per gender, all dnf="False", same 20 leaders as the old leadersSummary->detailForBibs chain.
  function q_leadersDetail() {
    return runQuery({
      fields: DETAIL_FIELDS,
      filters: [{ field: { fieldCaption: 'place' }, filterType: 'SET', values: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] }]
    });
  }
  function q_detailForBibs(bibs) {
    return runQuery({
      fields: DETAIL_FIELDS,
      filters: [{ field: { fieldCaption: 'bib' }, filterType: 'SET', values: bibs }]
    });
  }
  function q_fullDataset() {
    return runQuery({ fields: DETAIL_FIELDS });
  }

  // =========================================================================
  // Grouping helpers — turn flat rows into one object per runner
  // =========================================================================
  function buildRunnerGroups(rows) {
    var map = {};
    rows.forEach(function (row) {
      var bib = row.bib;
      var g = map[bib];
      if (!g) {
        g = map[bib] = { bib: bib, name: row.name, gender: row.gender, place: row.place, dnf: row.dnf, miles: {} };
      }
      g.miles[mileKey(row.mile)] = {
        mile: row.mile,
        pace: row.pace_seconds_per_mile,
        split: row.split_time_seconds,
        cum: row.cumulative_time_seconds
      };
    });
    Object.keys(map).forEach(function (bib) {
      var g = map[bib];
      var entries = Object.keys(g.miles).map(function (k) { return g.miles[k]; });
      var sum = 0;
      entries.forEach(function (e2) { sum += e2.pace; });
      g.avgPace = entries.length ? sum / entries.length : 0;
      g.lastMile = entries.reduce(function (max, e2) { return Math.max(max, e2.mile); }, 0);
      var finish = g.miles[mileKey(26.2)];
      g.finishSeconds = finish ? finish.cum : null;
      g.isDnf = String(g.dnf) === 'True';
    });
    return map; // bib -> group
  }

  function sortByPlaceAsc(groups) {
    return groups.slice().sort(function (a, b) { return Number(a.place) - Number(b.place); });
  }
  function sortByLastMileDesc(groups) {
    return groups.slice().sort(function (a, b) { return b.lastMile - a.lastMile; });
  }

  // =========================================================================
  // State
  // =========================================================================
  var state = {
    activeGender: 'All',
    selectedBib: null,
    runnerCache: {},      // bib -> group object (for any runner queried individually or via leaders)
    rowIndex: {},         // bib -> { tr, section }  (built as each table renders)
    roster: [],           // [{bib,name,gender,place,dnf}]
    rosterLoaded: false,  // roster is fetched independently of first paint (see boot()); combobox shows
                           // a "Loading runners…" placeholder in the listbox until this flips true
    pendingHighlightBib: null
  };

  // =========================================================================
  // Stat strip (constants, no query)
  // =========================================================================
  function renderStatStrip() {
    var strip = document.getElementById('stat-strip');
    var tiles = {
      starters: { number: STATS.starters.total + ' starters', caption: STATS.starters.men + '♂ / ' + STATS.starters.women + '♀' },
      finished: {
        number: STATS.finished.total + ' finished · ' + STATS.finished.dnf + ' DNF',
        caption: STATS.finished.menDnfPct + '% ♂ / ' + STATS.finished.womenDnfPct + '% ♀ DNF'
      },
      fastest: {
        number: STATS.fastest.menTime + ' ♂ / ' + STATS.fastest.womenTime + ' ♀',
        caption: STATS.fastest.menName + ' · ' + STATS.fastest.womenName
      },
      'avg-finish': {
        number: STATS.avgFinish.men + ' ♂ / ' + STATS.avgFinish.women + ' ♀',
        caption: 'Average finish time'
      },
      pacing: {
        number: STATS.pacing.fadedPct + '% faded',
        caption: 'Only ' + STATS.pacing.negativeSplitCount + ' of ' + STATS.pacing.finisherCount + ' ran a negative split'
      }
    };
    Object.keys(tiles).forEach(function (key) {
      var tileEl = strip.querySelector('[data-stat="' + key + '"]');
      if (!tileEl) return;
      tileEl.classList.remove('skeleton');
      clearEl(tileEl);
      tileEl.appendChild(el('span', 'stat-number', tiles[key].number));
      tileEl.appendChild(el('span', 'stat-caption', tiles[key].caption));
    });
  }

  // =========================================================================
  // Trend chart (SVG line chart, live data: 54 rows = 27 mile points x 2 genders)
  // =========================================================================
  function renderTrendChart(rows) {
    var host = document.getElementById('trend-chart');
    host.classList.remove('skeleton');
    clearEl(host);

    var byGender = { Male: [], Female: [] };
    rows.forEach(function (r) {
      if (byGender[r.gender]) byGender[r.gender].push({ mile: r.mile, pace: r.avg_pace });
    });
    byGender.Male.sort(function (a, b) { return a.mile - b.mile; });
    byGender.Female.sort(function (a, b) { return a.mile - b.mile; });

    var allPaces = rows.map(function (r) { return r.avg_pace; });
    var minPace = Math.min.apply(null, allPaces), maxPace = Math.max.apply(null, allPaces);
    var padPace = (maxPace - minPace) * 0.12 || 10;
    var yMin = minPace - padPace, yMax = maxPace + padPace;

    var W = 1000, H = 140, padL = 34, padR = 10, padT = 10, padB = 18;
    var xMin = 1, xMax = 26.2;
    function xPix(m) { return padL + ((m - xMin) / (xMax - xMin)) * (W - padL - padR); }
    function yPix(p) { return padT + (1 - (p - yMin) / (yMax - yMin)) * (H - padT - padB); }

    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Field average pace by mile: men navy, women red, both slow through the back half.');

    // dashed gridlines every 5 miles
    [5, 10, 15, 20, 25].forEach(function (m) {
      var line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', xPix(m)); line.setAttribute('x2', xPix(m));
      line.setAttribute('y1', padT); line.setAttribute('y2', H - padB);
      line.setAttribute('stroke', '#e4e4e4'); line.setAttribute('stroke-dasharray', '3,3');
      svg.appendChild(line);
    });
    // x axis labels (thinned on phone via CSS font-size only; values every 5 miles + finish)
    [1, 5, 10, 15, 20, 25, 26.2].forEach(function (m) {
      var t = document.createElementNS(svgNS, 'text');
      t.setAttribute('x', xPix(m)); t.setAttribute('y', H - 3);
      t.setAttribute('font-size', '9'); t.setAttribute('fill', '#5c5c5c'); t.setAttribute('text-anchor', 'middle');
      t.textContent = m === 26.2 ? '26.2' : String(m);
      svg.appendChild(t);
    });

    function drawLine(points, color) {
      if (!points.length) return;
      var d = points.map(function (p, i) { return (i === 0 ? 'M' : 'L') + xPix(p.mile) + ',' + yPix(p.pace); }).join(' ');
      var path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-width', '2');
      svg.appendChild(path);
    }
    drawLine(byGender.Male, '#0c2338');
    drawLine(byGender.Female, '#b5252d');

    host.appendChild(svg);
  }

  // =========================================================================
  // Runner Spotlight (SVG bar chart vs. the runner's own average pace)
  // =========================================================================
  function renderSpotlight(group) {
    var chartHost = document.getElementById('spotlight-chart');
    var card = document.getElementById('spotlight-card');
    var curleyNote = document.getElementById('curley-note');
    chartHost.classList.remove('skeleton');
    clearEl(chartHost);
    clearEl(card);

    var entries = MILE_VALUES
      .map(function (m) { return group.miles[mileKey(m)]; })
      .filter(Boolean);
    if (group.isDnf) {
      // stop at last completed mile, unpadded
      entries = entries.filter(function (e2) { return e2.mile <= group.lastMile; });
    }

    var paces = entries.map(function (e2) { return e2.pace; });
    var minPace = Math.min.apply(null, paces), maxPace = Math.max.apply(null, paces);
    var pad = (maxPace - minPace) * 0.15 || 10;
    var yMin = Math.max(0, minPace - pad), yMax = maxPace + pad;

    var W = 760, H = 220, padL = 40, padR = 12, padT = 12, padB = 22;
    var barGap = 2;
    var barW = (W - padL - padR) / entries.length - barGap;
    function yPix(p) { return padT + (1 - (p - yMin) / (yMax - yMin)) * (H - padT - padB); }

    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', group.name + ' pace per mile, navy faster / red slower than their own average pace of ' + fmtMS(group.avgPace) + ' per mile.');

    entries.forEach(function (e2, i) {
      var x = padL + i * (barW + barGap);
      var y = yPix(e2.pace);
      var rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', x); rect.setAttribute('y', y);
      rect.setAttribute('width', Math.max(barW, 1)); rect.setAttribute('height', Math.max(H - padB - y, 0));
      var faster = e2.pace <= group.avgPace;
      rect.setAttribute('fill', faster ? '#0c2338' : '#b5252d');
      var title = document.createElementNS(svgNS, 'title');
      title.textContent = 'Mile ' + e2.mile + ': ' + fmtMS(e2.split) + ' (pace ' + fmtMS(e2.pace) + '/mi, ' + (faster ? 'faster' : 'slower') + ' than average)';
      rect.appendChild(title);
      svg.appendChild(rect);
    });

    // dashed average-pace reference line
    var avgY = yPix(group.avgPace);
    var refLine = document.createElementNS(svgNS, 'line');
    refLine.setAttribute('x1', padL); refLine.setAttribute('x2', W - padR);
    refLine.setAttribute('y1', avgY); refLine.setAttribute('y2', avgY);
    refLine.setAttribute('stroke', '#5c5c5c'); refLine.setAttribute('stroke-dasharray', '4,3');
    svg.appendChild(refLine);
    var refLabel = document.createElementNS(svgNS, 'text');
    refLabel.setAttribute('x', padL + 2); refLabel.setAttribute('y', Math.max(avgY - 4, 10));
    refLabel.setAttribute('font-size', '10'); refLabel.setAttribute('fill', '#5c5c5c');
    refLabel.textContent = 'Average pace per mile: ' + fmtMS(group.avgPace);
    svg.appendChild(refLabel);

    chartHost.appendChild(svg);

    // info card
    var dl = document.createElement('dl');
    function row(term, def) {
      dl.appendChild(el('dt', null, term));
      dl.appendChild(el('dd', null, def));
    }
    row('Name', group.name);
    row('Gender', group.gender === 'Male' ? 'Male' : 'Female');
    if (group.isDnf) {
      row('Status', 'Did not finish — last recorded at mile ' + group.lastMile);
    } else {
      row('Finishing Place (within gender)', String(group.place));
      row('Finishing Time', fmtHMS(group.finishSeconds));
    }
    card.appendChild(dl);

    if (curleyNote) curleyNote.hidden = group.bib !== CRAIG_CURLEY_BIB;
  }

  // =========================================================================
  // Heatmap tables
  // =========================================================================
  function cellStatus(entry, avgPace) {
    return entry.pace <= avgPace ? 'faster' : 'slower';
  }

  function buildRunnerRow(group) {
    var tr = document.createElement('tr');
    tr.setAttribute('data-bib', group.bib);

    var th = document.createElement('th');
    th.scope = 'row';
    th.className = 'name-col';
    var nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'runner-name';
    nameBtn.setAttribute('data-bib', group.bib);
    var within = group.isDnf
      ? 'did not finish, last mile ' + group.lastMile
      : (group.place + ' within gender, ' + fmtHMS(group.finishSeconds));
    nameBtn.setAttribute('aria-label', group.name + ', ' + within + ' — click for full breakdown');
    var chevron = el('span', 'chevron', '›');
    chevron.setAttribute('aria-hidden', 'true');
    var nameText = document.createTextNode(group.name);
    nameBtn.appendChild(chevron);
    nameBtn.appendChild(nameText);
    th.appendChild(nameBtn);
    tr.appendChild(th);

    var timeTd = el('td', 'time-col', group.isDnf ? 'DNF' : fmtHMS(group.finishSeconds));
    tr.appendChild(timeTd);
    var paceTd = el('td', 'pace-col', fmtMS(group.avgPace) + '/mi');
    tr.appendChild(paceTd);

    MILE_VALUES.forEach(function (m) {
      var entry = group.miles[mileKey(m)];
      var td = document.createElement('td');
      td.className = 'mile-cell';
      if (entry) {
        var status = cellStatus(entry, group.avgPace);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cell-btn ' + status;
        btn.setAttribute('data-bib', group.bib);
        var label = group.name + ', mile ' + m + ': ' + fmtMS(entry.split) + ', pace ' + fmtMS(entry.pace) +
          '/mi, ' + status + ' than their own average';
        btn.setAttribute('aria-label', label);
        btn.setAttribute('data-tooltip', label);
        td.appendChild(btn);
      } else {
        td.className += ' cell-empty';
        td.setAttribute('aria-hidden', 'true');
      }
      tr.appendChild(td);
    });

    return tr;
  }

  function renderHeatmapTable(tableEl, groups, sectionName) {
    tableEl.classList.remove('skeleton');
    clearEl(tableEl);
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    headRow.appendChild(el('th', 'name-col', 'Name'));
    headRow.appendChild(el('th', 'time-col', 'Time'));
    headRow.appendChild(el('th', 'pace-col', 'Pace'));
    MILE_VALUES.forEach(function (m) {
      var th = el('th', 'mile-cell', m === 26.2 ? '26.2' : String(m));
      th.scope = 'col';
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    tableEl.appendChild(thead);

    var tbody = document.createElement('tbody');
    groups.forEach(function (g) {
      var tr = buildRunnerRow(g);
      tbody.appendChild(tr);
      state.rowIndex[g.bib] = { tr: tr, section: sectionName };
      if (g.bib === state.selectedBib) tr.classList.add('is-selected');
    });
    tableEl.appendChild(tbody);
    applyGenderFilterToTable(tableEl);
  }

  // =========================================================================
  // Tooltip (shared bubble, used for hover + tap)
  // =========================================================================
  var tooltipEl = document.getElementById('cell-tooltip');
  function showTooltip(anchor, text) {
    var rect = anchor.getBoundingClientRect();
    tooltipEl.textContent = text;
    tooltipEl.hidden = false;
    var top = rect.top - tooltipEl.offsetHeight - 8;
    if (top < 4) top = rect.bottom + 8;
    var left = Math.min(Math.max(rect.left, 4), window.innerWidth - tooltipEl.offsetWidth - 4);
    tooltipEl.style.top = top + 'px';
    tooltipEl.style.left = left + 'px';
  }
  function hideTooltip() { tooltipEl.hidden = true; }

  // =========================================================================
  // Gender filter — applies to Leaders / All finishers / DNF sections only
  // =========================================================================
  // Accepts either a .heatmap-group element directly, or any descendant (e.g. the table)
  function applyGenderFilterToTable(node) {
    var group = node.classList && node.classList.contains('heatmap-group') ? node : node.closest && node.closest('.heatmap-group');
    if (!group) return;
    var g = group.getAttribute('data-gender-group');
    var show = state.activeGender === 'All' || state.activeGender === g;
    group.style.display = show ? '' : 'none';
  }

  function setActiveGender(gender) {
    state.activeGender = gender;
    document.querySelectorAll('.seg-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-gender') === gender;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    document.querySelectorAll('.heatmap-group').forEach(applyGenderFilterToTable);
    // Only refresh the listbox if it's actually open — never populate it (even with a loading
    // placeholder) while closed, so a hidden <li> can't sit in the DOM matching a name that's also
    // a visible, clickable control elsewhere on the page (see renderComboboxOptions).
    if (!listboxEl.hidden) renderComboboxOptions(searchInput.value);
  }

  // =========================================================================
  // Combobox (Find a runner)
  // =========================================================================
  var listboxEl = document.getElementById('runner-listbox');
  var searchInput = document.getElementById('runner-search');
  var activeOptionIndex = -1;

  function candidateRoster(query) {
    var q = (query || '').trim().toLowerCase();
    return state.roster.filter(function (r) {
      if (state.activeGender !== 'All' && r.gender !== state.activeGender) return false;
      if (!q) return true;
      return r.name.toLowerCase().indexOf(q) !== -1;
    });
  }

  function renderComboboxOptions(query) {
    clearEl(listboxEl);
    activeOptionIndex = -1;
    if (!state.rosterLoaded) {
      // Roster loads independently of first paint (see boot()) — never pre-render the listbox before
      // the user actually opens it (focus/input), so there's no hidden li sitting in the DOM with the
      // exact text of a runner who also appears, visibly, in a heatmap row elsewhere on the page.
      var loading = el('li', 'no-match', 'Loading runners…');
      loading.setAttribute('role', 'presentation');
      listboxEl.appendChild(loading);
      return;
    }
    var matches = candidateRoster(query);
    if (!matches.length) {
      var empty = el('li', 'no-match', "No runner matches '" + query + "' — try a different spelling");
      empty.setAttribute('role', 'presentation');
      listboxEl.appendChild(empty);
      var clear = el('li', 'clear-search', 'Clear search');
      clear.setAttribute('role', 'option');
      clear.addEventListener('click', function () {
        searchInput.value = '';
        renderComboboxOptions('');
        searchInput.focus();
      });
      listboxEl.appendChild(clear);
      return;
    }
    matches.slice(0, 60).forEach(function (r, i) {
      var li = document.createElement('li');
      li.id = 'runner-opt-' + r.bib;
      li.setAttribute('role', 'option');
      li.setAttribute('data-bib', r.bib);
      li.textContent = r.name + (r.dnf === 'True' ? ' (DNF)' : '');
      li.addEventListener('click', function () { chooseRunnerFromCombobox(r.bib, r.name); });
      listboxEl.appendChild(li);
    });
  }

  function openListbox() {
    listboxEl.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }
  function closeListbox() {
    listboxEl.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    activeOptionIndex = -1;
  }
  function chooseRunnerFromCombobox(bib, name) {
    searchInput.value = name;
    closeListbox();
    selectRunner(bib);
  }

  searchInput.addEventListener('input', function () {
    renderComboboxOptions(searchInput.value);
    openListbox();
  });
  searchInput.addEventListener('focus', function () {
    renderComboboxOptions(searchInput.value);
    openListbox();
  });
  searchInput.addEventListener('keydown', function (e) {
    var options = listboxEl.querySelectorAll('li[role="option"]');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (listboxEl.hidden) { openListbox(); return; }
      activeOptionIndex = Math.min(activeOptionIndex + 1, options.length - 1);
      updateActiveOption(options);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeOptionIndex = Math.max(activeOptionIndex - 1, 0);
      updateActiveOption(options);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeOptionIndex >= 0 && options[activeOptionIndex]) {
        options[activeOptionIndex].click();
      } else if (options.length === 1) {
        options[0].click();
      }
    } else if (e.key === 'Escape') {
      closeListbox();
    }
  });
  function updateActiveOption(options) {
    options.forEach(function (o, i) {
      o.setAttribute('aria-selected', i === activeOptionIndex ? 'true' : 'false');
    });
    if (options[activeOptionIndex]) {
      searchInput.setAttribute('aria-activedescendant', options[activeOptionIndex].id);
      options[activeOptionIndex].scrollIntoView({ block: 'nearest' });
    }
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.combobox-wrap')) closeListbox();
  });

  // =========================================================================
  // Selecting a runner (combobox or heatmap row) — shared logic
  // =========================================================================
  function highlightSelected(bib) {
    document.querySelectorAll('tr.is-selected').forEach(function (tr) { tr.classList.remove('is-selected'); });
    var indexed = state.rowIndex[bib];
    if (indexed) {
      indexed.tr.classList.add('is-selected');
      state.pendingHighlightBib = null;
    } else {
      state.pendingHighlightBib = bib;
    }
  }

  function openAndScrollToRow(bib) {
    var indexed = state.rowIndex[bib];
    if (!indexed) return;
    if (indexed.section === 'all-finishers') {
      var allDetails = document.getElementById('all-finishers');
      if (!allDetails.open) allDetails.open = true;
    } else if (indexed.section === 'dnf') {
      var dnfDetails = document.getElementById('dnf');
      if (!dnfDetails.open) dnfDetails.open = true;
    }
    indexed.tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function selectRunner(bib) {
    state.selectedBib = bib;
    highlightSelected(bib);
    if (state.runnerCache[bib]) {
      renderSpotlight(state.runnerCache[bib]);
      scrollToSpotlight();
      return;
    }
    q_detailForBibs([bib]).then(function (rows) {
      var groups = buildRunnerGroups(rows);
      var g = groups[bib];
      if (!g) return;
      state.runnerCache[bib] = g;
      renderSpotlight(g);
      scrollToSpotlight();
    }).catch(function () { /* leave previous spotlight in place */ });
  }
  function scrollToSpotlight() {
    var spot = document.getElementById('spotlight');
    spot.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Delegated events across every heatmap table (name click, cell hover/tap)
  function wireHeatmapDelegation(root2) {
    root2.addEventListener('click', function (e) {
      var nameBtn = e.target.closest('.runner-name');
      if (nameBtn) {
        var bib = nameBtn.getAttribute('data-bib');
        selectRunner(bib);
        openAndScrollToRow(bib);
        return;
      }
      var cellBtn = e.target.closest('.cell-btn');
      if (cellBtn) {
        showTooltip(cellBtn, cellBtn.getAttribute('data-tooltip'));
      }
    });
    root2.addEventListener('mouseover', function (e) {
      var cellBtn = e.target.closest('.cell-btn');
      if (cellBtn) showTooltip(cellBtn, cellBtn.getAttribute('data-tooltip'));
    });
    root2.addEventListener('mouseout', function (e) {
      var cellBtn = e.target.closest('.cell-btn');
      if (cellBtn) hideTooltip();
    });
    root2.addEventListener('focusin', function (e) {
      var cellBtn = e.target.closest('.cell-btn');
      if (cellBtn) showTooltip(cellBtn, cellBtn.getAttribute('data-tooltip'));
    });
    root2.addEventListener('focusout', function (e) {
      var cellBtn = e.target.closest('.cell-btn');
      if (cellBtn) hideTooltip();
    });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.cell-btn')) hideTooltip();
  });

  // =========================================================================
  // Jump links + sticky shadow + phone info popover
  // =========================================================================
  function wireJumpLinks(container) {
    container.querySelectorAll('a[data-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var targetId = a.getAttribute('data-jump');
        var target = document.getElementById(targetId);
        if (!target) return;
        if (target.tagName === 'DETAILS' && !target.open) target.open = true;
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function wireStickyShadow() {
    var bar = document.getElementById('sticky-bar');
    var stuckAt = bar.getBoundingClientRect().top + window.pageYOffset;
    window.addEventListener('scroll', function () {
      bar.classList.toggle('is-stuck', window.pageYOffset >= stuckAt);
    });
  }

  function wireInfoPopover() {
    var toggle = document.getElementById('info-toggle');
    var popover = document.getElementById('info-popover');
    toggle.addEventListener('click', function () {
      var open = popover.hidden;
      popover.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  function wireSegmentedControl() {
    document.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { setActiveGender(btn.getAttribute('data-gender')); });
    });
  }

  // =========================================================================
  // Error state
  // =========================================================================
  function showError(message) {
    htmlEl.setAttribute('data-app-state', 'error');
    var banner = document.getElementById('error-banner');
    banner.hidden = false;
    var p = banner.querySelector('p');
    clearEl(p);
    p.appendChild(document.createTextNode("Couldn't load race data from Tableau. "));
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'retry-btn';
    btn.textContent = 'Retry';
    btn.addEventListener('click', function () { window.location.reload(); });
    p.appendChild(btn);
  }

  // =========================================================================
  // Background: full 7,315-row dataset for "All finishers" and "DNF"
  // =========================================================================
  function loadBackgroundDataset() {
    q_fullDataset().then(function (rows) {
      var groups = buildRunnerGroups(rows);
      var all = Object.keys(groups).map(function (b) { return groups[b]; });
      Object.keys(groups).forEach(function (b) { state.runnerCache[b] = groups[b]; });

      var finishers = all.filter(function (g) { return !g.isDnf; });
      var dnfs = all.filter(function (g) { return g.isDnf; });

      var finMen = sortByPlaceAsc(finishers.filter(function (g) { return g.gender === 'Male'; }));
      var finWomen = sortByPlaceAsc(finishers.filter(function (g) { return g.gender === 'Female'; }));
      var dnfMen = sortByLastMileDesc(dnfs.filter(function (g) { return g.gender === 'Male'; }));
      var dnfWomen = sortByLastMileDesc(dnfs.filter(function (g) { return g.gender === 'Female'; }));

      renderHeatmapTable(document.getElementById('all-men-table'), finMen, 'all-finishers');
      renderHeatmapTable(document.getElementById('all-women-table'), finWomen, 'all-finishers');
      renderHeatmapTable(document.getElementById('dnf-men-table'), dnfMen, 'dnf');
      renderHeatmapTable(document.getElementById('dnf-women-table'), dnfWomen, 'dnf');

      document.getElementById('all-finishers-tag').remove();
      document.getElementById('dnf-tag').remove();

      if (state.pendingHighlightBib) {
        var bib = state.pendingHighlightBib;
        highlightSelected(bib);
      }
    }).catch(function () {
      document.getElementById('all-finishers-tag').textContent = "Couldn't finish loading — try reopening this section.";
      document.getElementById('dnf-tag').textContent = "Couldn't finish loading — try reopening this section.";
    });
  }

  // =========================================================================
  // Boot
  // =========================================================================
  function boot() {
    if (!window.tableau || !tableau.extensions) { showError('Extensions API not loaded'); return; }
    if (!root) return;

    renderStatStrip(); // constants — draws immediately, no query needed

    wireHeatmapDelegation(document.getElementById('leaders'));
    wireHeatmapDelegation(document.getElementById('all-finishers'));
    wireHeatmapDelegation(document.getElementById('dnf'));
    wireJumpLinks(document.getElementById('sticky-bar'));
    wireSegmentedControl();
    wireInfoPopover();
    wireStickyShadow();

    tableau.extensions.initializeAsync().then(function () {
      return getDataSources();
    }).then(function (list) {
      DS = findDataSource(list);
      if (!DS) { showError('no data source found in the workbook'); return; }

      // Roster (297 rows) only feeds the Find-a-runner combobox — nothing on first paint (stat strip,
      // trend, Leaders table, default Spotlight) needs it. Fire it now but don't gate `ready` on it:
      // it resolves independently, whenever it resolves, and simply flips the combobox out of its
      // "Loading runners…" placeholder the next time the box is opened (or immediately, if it's
      // already open when this resolves).
      q_roster().then(function (rosterRows) {
        state.roster = rosterRows;
        state.rosterLoaded = true;
        if (!listboxEl.hidden) renderComboboxOptions(searchInput.value);
      }).catch(function () {
        // Leave rosterLoaded false — the combobox keeps showing "Loading runners…" rather than an
        // empty list; the rest of the app (stats, trend, Spotlight, Leaders) is unaffected.
      });

      // Single query replaces the old leadersSummary -> detailForBibs(leaderBibs) chain: place is
      // gender-scoped and DNF runners never carry a numeric place, so filtering place SET [1..10]
      // returns the full per-mile detail for exactly the top-10-per-gender in one round trip (no
      // second, dependent query needed before `ready`).
      return Promise.all([q_trend(), q_leadersDetail()]);
    }).then(function (results) {
      if (!results) return; // showError already called
      var trendRows = results[0], leadersDetailRows = results[1];

      renderTrendChart(trendRows);

      var groups = buildRunnerGroups(leadersDetailRows);
      Object.keys(groups).forEach(function (b) { state.runnerCache[b] = groups[b]; });
      var allLeaderGroups = Object.keys(groups).map(function (b) { return groups[b]; });

      // Already bounded to <=10 per gender by the place SET filter — sort by place ascending for
      // display order only, no .slice(0,10) needed.
      var menGroups = sortByPlaceAsc(allLeaderGroups.filter(function (g) { return g.gender === 'Male'; }));
      var womenGroups = sortByPlaceAsc(allLeaderGroups.filter(function (g) { return g.gender === 'Female'; }));

      renderHeatmapTable(document.getElementById('leaders-men-table'), menGroups, 'leaders');
      renderHeatmapTable(document.getElementById('leaders-women-table'), womenGroups, 'leaders');

      var defaultGroup = menGroups.filter(function (g) { return g.name === DEFAULT_RUNNER_NAME; })[0] || menGroups[0];
      if (defaultGroup) {
        state.selectedBib = defaultGroup.bib;
        renderSpotlight(defaultGroup);
        highlightSelected(defaultGroup.bib);
      }

      htmlEl.setAttribute('data-app-state', 'ready');
      loadBackgroundDataset();
    }).catch(function (err) {
      showError((err && (err.message || err.errorCode)) || String(err));
    });
  }

  boot();
})();
