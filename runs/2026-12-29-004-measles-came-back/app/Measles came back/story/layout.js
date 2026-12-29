// Where every square goes on each beat, as numbers only. The pictures and the canvas read the same ones.
import { scaleLinear } from 'd3';
import { FIRST, LAST } from './data.js';
import { BLUE, INK, NO_RATE, PAGE, cellColour, step as band } from './colours.js';

// beat: the years across, the top of the y axis.
export const COLUMNS = {
  cliff: { from: FIRST, to: LAST, max: 1000000 },
  back: { from: 1981, to: LAST, max: 30000 },
  clumps: { from: 1993, to: LAST, max: 1400 },
  now: { from: 1981, to: 2026, max: 30000 },
  answer: { from: FIRST, to: 2026, max: 1000000 },
};

export function columnScales(c, beat) {
  const { from, to, max } = COLUMNS[beat];
  const left = c.phone ? 46 : 62;
  // The 'now' beat keeps room for this year's column, drawn wider than the rest.
  const right = beat === 'now' ? 20 : c.phone ? 6 : 16;
  const top = c.phone ? 46 : 56;
  const bottom = c.h - (c.phone ? 24 : 30);
  const width = (c.w - left - right) / (to - from + 1);
  return {
    left,
    right: c.w - right,
    top,
    bottom,
    width,
    bar: Math.max(1.5, width - (width > 6 ? 2 : 1)),
    wide: c.phone ? 22 : 28,
    x: (year) => left + (year - from) * width,
    y: scaleLinear([0, max], [bottom, top]),
    from,
    to,
  };
}

export function wallScales(c, data) {
  if (c.phone) {
    // Turned: states across, years down.
    const left = 50;
    const top = 58;
    const bottom = c.h - 4;
    const across = (c.w - left - 4) / data.states.length;
    const down = (bottom - top) / data.years.length;
    return { turned: true, left, top, bottom, right: left + across * data.states.length, across, down, x: (s) => left + s * across, y: (year) => top + (year - FIRST) * down };
  }
  const left = 122;
  const top = 46;
  const bottom = c.h - 24;
  const across = (c.w - left - 10) / data.years.length;
  const down = (bottom - top) / data.states.length;
  return { turned: false, left, top, bottom, right: left + across * data.years.length, across, down, x: (year) => left + (year - FIRST) * across, y: (s) => top + s * down };
}

export function yoursScales(c, data, state) {
  const rates = data.years.map((year) => data.get(state, year)?.rate ?? 0);
  const late = data.years.filter((year) => year >= 1981).map((year) => data.get(state, year)?.rate ?? 0);
  const left = c.phone ? 46 : 62;
  const right = c.w - (c.phone ? 6 : 16);
  const top = c.phone ? 92 : 96;
  const bottom = Math.round(c.h * (c.phone ? 0.55 : 0.62));
  // A phone needs two lines above the strip: what it is, and that it is short.
  const tailTop = bottom + (c.phone ? 70 : 74);
  const tailBottom = c.h - 22;
  const width = (right - left) / data.years.length;
  const tailWidth = (right - left) / (LAST - 1981 + 1);
  return {
    left, right, top, bottom, width, tailTop, tailBottom, tailWidth,
    bar: Math.max(1.5, width - (width > 6 ? 2 : 1)),
    x: (year) => left + (year - FIRST) * width,
    tailX: (year) => left + (year - 1981) * tailWidth,
    y: scaleLinear([0, Math.max(...rates) || 1], [bottom, top]).nice(),
    // Room left above the tallest column for the 1990 label.
    tailY: scaleLinear([0, Math.max(...late) || 1], [tailBottom, tailTop + 22]).nice(),
  };
}

// One box per mark: {x, y, w, h, colour, alpha, hatched}.
export function place(step, c, data, state) {
  if (step === 'wall') {
    const s = wallScales(c, data);
    const rows = new Map(data.states.map((name, i) => [name, i]));
    const gap = c.phone ? 0.5 : 1;
    return data.marks.map((d) => {
      const row = rows.get(d.place);
      if (row === undefined) return { x: s.x(d.year), y: s.bottom, w: 0, h: 0, colour: PAGE, alpha: 0 };
      const x = s.turned ? s.x(row) : s.x(d.year);
      const y = s.turned ? s.y(d.year) : s.y(row);
      const colour = d.none ? PAGE : cellColour(d);
      return { x, y, w: s.across - gap, h: s.down - gap, colour, alpha: 1, hatched: d.none };
    });
  }
  if (step === 'yours') {
    const s = yoursScales(c, data, state);
    return data.marks.map((d) => {
      if (d.place !== state || d.none || d.rate == null) return { x: s.x(d.year), y: s.bottom, w: s.bar, h: 0, colour: BLUE, alpha: 0 };
      return { x: s.x(d.year), y: s.y(d.rate), w: s.bar, h: s.bottom - s.y(d.rate), colour: BLUE, alpha: 1 };
    });
  }
  return stacked(step, c, data);
}

// The order slices stack in, foot first: the wall's darkest rate at the bottom, DC (no rate) on top.
const rank = (d) => (d.rate == null ? 6 : 5 - band(d.rate));

// One column a year. Each square is a slice of it: height is cases, colour is the state's rate, as on the wall.
function stacked(beat, c, data) {
  const s = columnScales(c, beat);
  const ratio = window.devicePixelRatio || 1;
  // Edges on whole device pixels, so neighbouring slices share them and no seam shows.
  const snap = (v) => Math.round(v * ratio) / ratio;
  const clumps = beat === 'clumps';
  const boxes = new Array(data.marks.length);
  for (const year of data.years) {
    const column = data.marks.map((d, i) => [d, i]).filter(([d]) => d.year === year);
    // The clumps beat keeps New York at the foot; the others sort by rate.
    if (!clumps) column.sort(([a], [b]) => rank(a) - rank(b));
    const shown = year >= s.from && year <= s.to;
    const bands = new Map();
    for (const [d] of column) bands.set(rank(d), (bands.get(rank(d)) ?? 0) + (d.cases ?? 0));
    let reached = 0;
    let lower = null;
    let edge = 0;
    for (const [d, i] of column) {
      const colour = clumps ? (d.place === 'New York' ? INK : NO_RATE) : d.rate == null ? NO_RATE : cellColour(d);
      if (!shown) {
        boxes[i] = { x: Math.max(s.left, Math.min(s.right, s.x(year))), y: s.bottom, w: s.bar, h: 0, colour, alpha: 0 };
        continue;
      }
      const cases = d.cases ?? 0;
      const foot = snap(s.y(reached));
      reached += cases;
      let head = Math.max(s.top, snap(s.y(reached)));
      if (!clumps && cases) {
        // A thin page-colour line parts one rate band from the next, where both are thick enough to spare it.
        if (lower !== null && rank(d) !== lower) {
          const tall = (key) => s.y(0) - s.y(bands.get(key)) >= 2;
          edge = tall(lower) && tall(rank(d)) ? foot - 1 : 0;
        }
        lower = rank(d);
      }
      const base = edge ? Math.min(foot, edge) : foot;
      head = Math.min(head, base);
      boxes[i] = { x: s.x(year), y: head, w: s.bar, h: base - head, colour, alpha: 1 };
    }
  }
  return boxes;
}
