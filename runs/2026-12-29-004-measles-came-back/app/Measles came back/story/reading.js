// What one tap, hover or arrow reads on each beat: which mark sits where, and what it says.
import { NATIONAL, OUTSIDE, cellLines, rateText, whole } from './data.js';
import { columnScales, wallScales, yoursScales } from './layout.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function wall(c, data, state) {
  const s = wallScales(c, data);
  const rows = data.states.length;
  const years = data.years.length;
  // One number a square: state by state, year by year.
  const split = (i) => [Math.floor(i / years), i % years];
  const join = (row, year) => clamp(row, 0, rows - 1) * years + clamp(year, 0, years - 1);
  const at = (i) => {
    const [row, n] = split(i);
    const year = data.years[n];
    const place = data.states[row];
    const box = s.turned ? { x: s.x(row), y: s.y(year), w: s.across, h: s.down } : { x: s.x(year), y: s.y(row), w: s.across, h: s.down };
    return { box, lines: cellLines(place, year, data.get(place, year)), place };
  };
  const hit = (px, py) => {
    if (s.turned) return join(Math.floor((px - s.left) / s.across), Math.floor((py - s.top) / s.down));
    return join(Math.floor((py - s.top) / s.down), Math.floor((px - s.left) / s.across));
  };
  const move = (i, key) => {
    const [row, n] = split(i);
    const across = { ArrowRight: 1, ArrowLeft: -1 }[key] ?? 0;
    const down = { ArrowDown: 1, ArrowUp: -1 }[key] ?? 0;
    return s.turned ? join(row + across, n + down) : join(row + down, n + across);
  };
  return { at, hit, move, start: join(data.states.indexOf(state), 1990 - data.years[0]), thing: 'square', cue: 'a square for its state and year' };
}

function columnLines(data, beat, year) {
  const extra = OUTSIDE.find((d) => d.year === year);
  if (extra) return [String(year), `${whole(extra.cases)} cases`, extra.by];
  const total = data.totals.get(year);
  const cases = `${whole(total)} cases in this data`;
  if (beat === 'clumps') return [String(year), cases, `New York: ${whole(data.get('New York', year)?.cases ?? 0)}`];
  return NATIONAL[year] ? [String(year), cases, `National count: ${whole(NATIONAL[year])}`] : [String(year), cases];
}

function columns(c, data, beat) {
  const s = columnScales(c, beat);
  const count = s.to - s.from + 1;
  const at = (i) => {
    const year = s.from + i;
    const extra = OUTSIDE.find((d) => d.year === year);
    const value = extra?.cases ?? Math.max(data.totals.get(year), NATIONAL[year] ?? 0);
    const top = Math.min(s.y(value), s.bottom - 2);
    return { box: { x: s.x(year), y: top, w: beat === 'now' && year === 2026 ? s.wide : s.bar, h: s.bottom - top }, lines: columnLines(data, beat, year) };
  };
  const hit = (px) => clamp(Math.floor((px - s.left) / s.width), 0, count - 1);
  const move = (i, key) => clamp(i + (key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1), 0, count - 1);
  const start = { cliff: 1958, back: 1990, clumps: 2019, now: 2026, answer: 2026 }[beat] - s.from;
  return { at, hit, move, start, cue: 'a column for its year' };
}

function yours(c, data, state) {
  const s = yoursScales(c, data, state);
  const count = data.years.length;
  // Two charts, one numbering: marks from `count` up are the same years on the magnified strip.
  const strip = 1981 - data.years[0];
  const at = (i) => {
    const year = data.years[i % count];
    const cell = data.get(state, year);
    const lower = i >= count;
    const [y, base] = lower ? [s.tailY, s.tailBottom] : [s.y, s.bottom];
    const top = cell?.rate != null ? Math.min(y(cell.rate), base - 2) : base - 2;
    const lines = !cell || cell.rate == null ? [`${state}, ${year}`, 'No figure for this year'] : [`${state}, ${year}`, `${rateText(cell.rate)} per 100,000 people`, `${whole(cell.cases)} cases reported`];
    return { box: { x: lower ? s.tailX(year) : s.x(year), y: top, w: lower ? Math.max(1.5, s.tailWidth - 2) : s.bar, h: base - top }, lines };
  };
  const hit = (px, py) => {
    if (py > s.bottom + 30) return count + clamp(strip + Math.floor((px - s.left) / s.tailWidth), strip, count - 1);
    return clamp(Math.floor((px - s.left) / s.width), 0, count - 1);
  };
  const move = (i, key) => {
    const next = i + (key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1);
    return i >= count ? clamp(next, count + strip, 2 * count - 1) : clamp(next, 0, count - 1);
  };
  return { at, hit, move, start: 1990 - data.years[0], cue: 'a column for its year' };
}

export function reading(step, c, data, state) {
  if (step === 'wall') return wall(c, data, state);
  if (step === 'yours') return yours(c, data, state);
  return columns(c, data, step);
}
