(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  // One rule for every amount on the page: to the cent, with no ".00".
  const money = (v) => {
    const cents = Math.abs(v - Math.round(v)) > 0.001 ? 2 : 0;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: cents, maximumFractionDigits: cents });
  };
  const lower = (name) => name.charAt(0).toLowerCase() + name.slice(1);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Nouns for the readout and for the price of one item, in day order.
  const NOUNS = [
    ['partridge', 'partridges'], ['turtle dove', 'turtle doves'], ['French hen', 'French hens'], ['calling bird', 'calling birds'],
    ['golden ring', 'golden rings'], ['goose', 'geese'], ['swan', 'swans'], ['maid a-milking', 'maids a-milking'],
    ['lady dancing', 'ladies dancing'], ['lord a-leaping', 'lords a-leaping'], ['piper', 'pipers'], ['drummer', 'drummers'],
  ];
  const SHORT = ['partridge', 'turtle doves', 'French hens', 'calling birds', 'golden rings', 'geese', 'swans', 'maids', 'ladies', 'lords', 'pipers', 'drummers'];

  const START = { followed: 7, mode: 'song', stop: 12, viewDay: 7 };

  let gifts = [];
  let days = [];
  let total = 0;
  let oneSet = 0;
  let followed = START.followed;
  let mode = START.mode;
  let stop = START.stop;
  let viewDay = START.viewDay;
  let picked = false; // has the reader chosen a day yet
  let timer = null;

  function build(rows) {
    gifts = rows
      .map((r) => {
        const day = Number(r.Day);
        const price = Number(r['SUM(2026 Estimated Value)']);
        const times = 13 - day;
        return { day, name: String(r['Gift Received']), price, times, items: day * times, song: price * times, item: price / day };
      })
      .sort((a, b) => a.day - b.day);
    oneSet = gifts.reduce((s, g) => s + g.price, 0);
    let running = 0;
    let count = 0;
    days = gifts.map((g) => {
      const sung = gifts.slice(0, g.day).reverse();
      const cost = sung.reduce((s, x) => s + x.price, 0);
      const n = sung.reduce((s, x) => s + x.day, 0);
      running += cost;
      count += n;
      return { day: g.day, sung, cost, running, count };
    });
    total = days[11].running;
  }

  const say = (text) => ($('say').textContent = text);

  function header() {
    $('headline').textContent = `Sing it right through and the gifts come to ${money(total)}`;
    $('sub').textContent = `That's ${days[11].count} gifts, because every verse repeats the ones before. The 2026 shop prices come from PNC, a US financial group. One set of each gift would be ${money(oneSet)}.`;
    const select = $('gift-select');
    gifts.forEach((g) => select.append(new Option(g.name, String(g.day))));
    select.value = String(followed);
  }

  function howOften(g) {
    const things = NOUNS[g.day - 1][g.items === 1 ? 0 : 1];
    const times = g.times === 1 ? 'once' : `${g.times} times`;
    const tree = g.day === 1 ? ', each in a pear tree' : '';
    return `You get it ${times}: ${g.items} ${things}${tree}`;
  }

  // Where a gift stands by what it costs over the whole song.
  function place(g) {
    const rank = gifts.filter((x) => x.song > g.song).length + 1;
    if (rank === 1) return 'the most of any gift';
    if (rank === gifts.length) return 'the least of any gift';
    const suffix = rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
    return `${rank}${suffix} dearest of ${gifts.length}`;
  }

  function readout() {
    const g = gifts[followed - 1];
    const share = (g.song / total) * 100;
    $('readout').replaceChildren(
      el('span', '', howOften(g)),
      el('span', '', `${money(g.song)} over the song, ${place(g)}`),
      el('span', '', `${share < 1 ? 'Under 1' : Math.round(share)}% of the bill`),
      el('span', '', `${money(g.price)} each time it's sung`),
    );
  }

  function tree() {
    const box = $('tree');
    const top = days[11].cost;
    days.forEach((d) => {
      const row = el('button', 'day');
      row.type = 'button';
      row.dataset.day = d.day;
      const bar = el('span', 'bar');
      d.sung.forEach((g) => {
        const seg = el('span', 'seg-gift');
        seg.style.width = `${(g.price / top) * 100}%`;
        seg.dataset.barValue = g.price;
        seg.dataset.gift = g.day;
        bar.append(seg);
      });
      row.append(el('span', 'num', d.day), bar, el('span', d.day === 7 ? 'cost peak' : 'cost', money(d.cost)));
      row.addEventListener('click', () => {
        pause();
        show(d.day);
        announceDay();
      });
      row.addEventListener('pointermove', (e) => {
        const seg = e.target.closest('.seg-gift');
        if (seg && e.pointerType === 'mouse') segmentTip(gifts[seg.dataset.gift - 1], d, e.clientX, e.clientY);
        else hideTip();
      });
      row.addEventListener('pointerleave', hideTip);
      box.append(row);
    });

    // The two halves of the heading, written on the chart in the space beside the small days.
    const early = el('p', 'note early');
    early.append(el('span', '', 'Days 1 to 6 together'), el('strong', '', money(days[5].running)));
    const seventh = el('p', 'note seventh', 'Day 7');
    seventh.append(el('span', 'wide', ' alone'));
    box.append(early, seventh);

    // Names under the widest tree row, plus a pointer to the gift being followed.
    const names = el('div', 'names');
    const under = el('span', 'marks');
    let left = 0;
    days[11].sung.forEach((g) => {
      const centre = ((left + g.price / 2) / top) * 100;
      left += g.price;
      if (g.price / top > 0.15) {
        const block = el('span', 'block', SHORT[g.day - 1]);
        block.style.left = `${centre}%`;
        under.append(block);
      }
      g.centre = centre;
    });
    const caret = el('span', 'caret');
    const tag = el('span', 'tag');
    under.append(caret, tag);
    names.setAttribute('aria-hidden', 'true');
    names.append(el('span'), under, el('span'));
    box.append(names);

    // Filled by paintTree: it adds up as the song goes.
    box.append(el('p', 'tree-total'));

    const table = el('table');
    table.append(el('caption', '', "Each day's gifts, cost and running total"));
    const head = el('tr');
    ['Day', 'Gifts that day', 'Cost that day', 'Total so far'].forEach((h) => {
      const th = el('th', '', h);
      th.scope = 'col';
      head.append(th);
    });
    table.append(head);
    days.forEach((d) => {
      const tr = el('tr');
      tr.append(el('td', '', d.day), el('td', '', d.sung.map((g) => g.name).join(', ')), el('td', '', money(d.cost)), el('td', '', money(d.running)));
      table.append(tr);
    });
    $('tree-table').append(table);
  }

  function placeNames() {
    const g = gifts[followed - 1];
    const tag = document.querySelector('.tag');
    document.querySelector('.caret').style.left = `${g.centre}%`;
    tag.textContent = SHORT[g.day - 1];
    tag.style.left = `${g.centre}%`;
    tag.style.transform = `translateX(-${g.centre}%)`;
    const t = tag.getBoundingClientRect();
    document.querySelectorAll('.block').forEach((b) => {
      const r = b.getBoundingClientRect();
      b.style.visibility = r.right + 4 > t.left && r.left - 4 < t.right ? 'hidden' : 'visible';
    });
  }

  function paintTree() {
    document.querySelectorAll('.day').forEach((row) => {
      const day = Number(row.dataset.day);
      const unsung = day > stop;
      row.classList.toggle('unsung', unsung);
      row.classList.toggle('shown', day === viewDay);
      row.setAttribute('aria-pressed', String(day === viewDay));
      row.setAttribute('aria-label', `Day ${day}, ${money(days[day - 1].cost)} that day, ${unsung ? 'not sung yet, ' : ''}show its verse`);
      row.querySelectorAll('.seg-gift').forEach((seg) => {
        seg.classList.toggle('on', Number(seg.dataset.gift) === followed);
        if (unsung) seg.dataset.a11yContext = 'days not yet sung';
        else delete seg.dataset.a11yContext;
      });
    });
    placeNames();
    const sofar = days[stop - 1];
    document.querySelector('.tree-total').replaceChildren(
      el('span', '', `${stop === 12 ? 'All 12 days' : `By day ${stop}`}: ${sofar.count} ${sofar.count === 1 ? 'gift' : 'gifts'}, `),
      el('strong', '', money(sofar.running)),
    );
    const g = gifts[followed - 1];
    const when = g.day === 12 ? 'on day 12 only' : `on days ${g.day} to 12`;
    $('tree-desc').textContent = `The bars grow from ${money(days[0].cost)} on day 1 to ${money(days[11].cost)} on day 12. Day 7 costs ${money(days[6].cost)}, more than the ${money(days[5].running)} of days 1 to 6 together. All 12 days add up to ${money(total)}. ${g.name} is sung ${when}.`;
    $('stop').value = String(stop);
    $('stop').setAttribute('aria-valuetext', `Day ${stop} of 12`);
    $('stop-out').textContent = stop;
  }

  const addsLine = (day) => (day === 1 ? `Day 1 starts with ${lower(gifts[0].name)}` : `Day ${day} adds ${lower(gifts[day - 1].name)}`);
  const soFar = (d) => `By day ${d.day}: ${d.count} ${d.count === 1 ? 'gift' : 'gifts'}, ${money(d.running)}`;

  function verseChips() {
    const box = $('verse');
    [...gifts].reverse().forEach((g) => {
      const chip = el('button', 'chip');
      chip.type = 'button';
      chip.dataset.gift = g.day;
      const noun = NOUNS[g.day - 1][g.day === 1 ? 0 : 1];
      chip.append(el('span', '', `${g.day} ${noun}`), ' ', el('span', 'price', money(g.price)));
      chip.setAttribute('aria-label', `${g.day} ${noun} ${money(g.price)}, follow it`);
      chip.addEventListener('click', () => follow(g.day));
      box.append(chip);
    });
  }

  function verse() {
    const d = days[viewDay - 1];
    $('verse-title').textContent = addsLine(viewDay);
    $('running').textContent = `${money(d.cost)} that day. ${soFar(d)}`;
    $('verse').querySelectorAll('.chip').forEach((chip) => {
      const day = Number(chip.dataset.gift);
      chip.hidden = day > viewDay;
      chip.classList.toggle('on', day === followed);
      chip.setAttribute('aria-pressed', String(day === followed));
    });
    $('how').textContent = picked
      ? `${addsLine(viewDay)}: ${money(d.cost)} that day. The whole verse is under the tree.`
      : "Day 7 jumps because the swans arrive. Each block is one line of that day's verse, as wide as its price. Pick a day to read it.";
  }

  // Look at a day's verse, without changing where the song stops.
  function show(day) {
    viewDay = day;
    picked = true;
    paintTree();
    verse();
    resetState();
  }

  function setStop(day) {
    stop = day;
    show(day);
  }

  function announceDay() {
    const d = days[viewDay - 1];
    say(`${addsLine(viewDay)}. ${money(d.cost)} that day. ${soFar(d)}.`);
  }

  function resetState() {
    const changed = followed !== START.followed || mode !== START.mode || stop !== START.stop || viewDay !== START.viewDay;
    $('reset').style.visibility = changed ? 'visible' : 'hidden';
  }

  function reset() {
    pause();
    followed = START.followed;
    mode = START.mode;
    stop = START.stop;
    viewDay = START.viewDay;
    picked = false;
    $('gift-select').value = String(followed);
    document.querySelector('input[value="song"]').checked = true;
    readout();
    paintTree();
    verse();
    paintRanking(true, false);
    $('gift-select').focus();
    resetState();
    say('Back to the start: all 12 days, following the swans, ranked by the whole song.');
  }

  const MODES = {
    song: {
      value: (g) => g.song,
      label: (g) => g.name,
      title: 'Sing the whole song and the swans cost most',
      note: 'The swans arrive six times and the lords three, which puts the swans well ahead. Golden rings come fourth.',
      what: 'over the whole song',
    },
    set: {
      value: (g) => g.price,
      label: (g) => g.name,
      title: 'Buy one set of each and the lords cost most',
      note: 'The swans come second and the golden rings sixth.',
      what: 'for one set of each gift',
    },
    item: {
      value: (g) => g.item,
      label: (g) => `One ${NOUNS[g.day - 1][0]}${g.day === 1 ? ' (with its tree)' : ''}`,
      title: "One swan works out at about 98 times one maid's wage",
      note: 'Each figure is the set price divided by the number in the set, so treat it as a rough guide.',
      what: 'for one bird, ring or person',
    },
  };

  const rowNodes = new Map();

  function ranking() {
    const box = $('rank');
    gifts.forEach((g) => {
      const row = el('button', 'row');
      row.type = 'button';
      const track = el('span', 'track');
      track.append(el('span', 'fill'));
      row.append(el('span', 'name'), track, el('span', 'val'));
      row.addEventListener('click', () => follow(g.day));
      rowNodes.set(g.day, row);
      box.append(row);
    });
  }

  function paintRanking(reorder, slide = reorder) {
    const m = MODES[mode];
    const order = [...gifts].sort((a, b) => m.value(b) - m.value(a));
    const max = m.value(order[0]);
    const before = new Map([...rowNodes].map(([k, n]) => [k, n.getBoundingClientRect().top]));
    const focused = document.activeElement;
    order.forEach((g) => {
      const row = rowNodes.get(g.day);
      const fill = row.querySelector('.fill');
      fill.style.width = `${(m.value(g) / max) * 100}%`;
      fill.dataset.barValue = m.value(g).toFixed(2);
      row.querySelector('.name').textContent = m.label(g);
      row.querySelector('.val').textContent = money(m.value(g));
      row.classList.toggle('on', g.day === followed);
      row.setAttribute('aria-pressed', String(g.day === followed));
      row.setAttribute('aria-label', `${m.label(g)}, ${money(m.value(g))}, follow it`);
      if (reorder) $('rank').append(row);
    });
    if (focused && focused.classList.contains('row')) focused.focus({ preventScroll: true });
    if (slide && !reduced.matches) {
      order.forEach((g) => {
        const row = rowNodes.get(g.day);
        const shift = before.get(g.day) - row.getBoundingClientRect().top;
        if (shift) row.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 400, easing: 'ease-out' });
      });
    }
    $('rank-title').textContent = m.title;
    $('rank-note').textContent = m.note;
    const [first, second] = order;
    $('rank-desc').textContent = `The twelve gifts ranked by what they cost ${m.what}. First is ${m.label(first)} at ${money(m.value(first))}, then ${m.label(second)} at ${money(m.value(second))}.`;
  }

  function follow(day) {
    followed = day;
    $('gift-select').value = String(day);
    readout();
    paintTree();
    verse();
    paintRanking(false);
    hideTip();
    resetState();
    const g = gifts[day - 1];
    say(`Following ${lower(g.name)}. ${howOften(g)}, ${money(g.song)} over the song.`);
  }

  function pause() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    $('play').textContent = 'Play the song';
  }

  function play() {
    if (timer) {
      pause();
      return announceDay();
    }
    setStop(stop === 12 ? 1 : stop + 1);
    if (stop === 12) return announceDay();
    $('play').textContent = 'Pause';
    timer = setInterval(() => {
      const last = stop === 11;
      if (last) pause();
      setStop(stop + 1);
      if (last) announceDay();
    }, 900);
  }

  const tip = $('tip');
  function hideTip() {
    tip.hidden = true;
  }
  function segmentTip(g, d, x, y) {
    tip.replaceChildren(el('strong', '', g.name), el('div', '', `${money(g.price)} in the day ${d.day} verse`));
    tip.hidden = false;
    const { width, height } = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(4, Math.min(x + 12, window.innerWidth - width - 4))}px`;
    tip.style.top = `${y + 14 + height > window.innerHeight ? Math.max(4, y - height - 10) : y + 14}px`;
  }

  function wire() {
    $('gift-select').addEventListener('change', (e) => follow(Number(e.target.value)));
    document.querySelectorAll('input[name="mode"]').forEach((input) =>
      input.addEventListener('change', () => {
        mode = input.value;
        paintRanking(true);
        resetState();
        say(`${MODES[mode].title}. ${MODES[mode].note}`);
      }),
    );
    $('play').addEventListener('click', play);
    $('stop').addEventListener('input', (e) => {
      pause();
      setStop(Number(e.target.value));
      announceDay();
    });
    $('reset').addEventListener('click', reset);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideTip();
    });
    document.addEventListener('scroll', hideTip, true);
    window.addEventListener('resize', placeNames);
    document.querySelectorAll('select, input, #play').forEach((n) => (n.disabled = false));
  }

  async function start() {
    const rows = await getData('gifts');
    if (!rows.length) {
      $('status').textContent = 'No gifts came back from the price list. Reload the page to try again.';
      document.documentElement.dataset.appState = 'error';
      return;
    }
    build(rows);
    header();
    tree();
    ranking();
    verseChips();
    wire();
    readout();
    paintTree();
    verse();
    paintRanking(true, false);
    resetState();
    document.documentElement.dataset.appState = 'ready';
  }

  start().catch((err) => {
    console.error(err);
    document.documentElement.dataset.appState = 'error';
    $('status').textContent = "The gift prices didn't load. Reload the page to try again.";
  });
})();
