// What the story's words mean in the data: a square is one place in one year.
export const FIRST = 1928;
export const LAST = 2022;

// National counts from outside this file (facts F37 to F43). Never mixed into the data.
export const NATIONAL = { 1989: 17914, 1990: 27808, 1991: 9643 };
export const OUTSIDE = [
  { year: 2023, cases: 59, by: 'Our World in Data national count' },
  { year: 2024, cases: 285, by: 'CDC count' },
  { year: 2025, cases: 2289, by: 'CDC count' },
  { year: 2026, cases: 9210, by: 'CDC count, to 17 December' },
];

export const whole = (n) => Math.round(n).toLocaleString('en-GB');
export const rateText = (r) => (r === 0 ? '0' : r < 0.1 ? r.toFixed(2) : r.toLocaleString('en-GB', { maximumFractionDigits: 1, minimumFractionDigits: 1 }));

export function model(rows) {
  const found = new Map();
  for (const row of rows) found.set(`${row.country}|${row.year}`, { cases: row['SUM(case_count)'], rate: row['MIN(case_rate)'] });
  const names = [...new Set(rows.map((row) => row.country))].sort((a, b) => a.localeCompare(b));
  const states = names.filter((name) => name !== 'District of Columbia');
  // New York sits at the foot of every column, so its share can be seen in one glance.
  const places = ['New York', ...names.filter((name) => name !== 'New York')];
  const years = Array.from({ length: LAST - FIRST + 1 }, (_, i) => FIRST + i);
  const marks = [];
  for (const place of places) for (const year of years) marks.push({ place, year, ...found.get(`${place}|${year}`), none: !found.has(`${place}|${year}`) });
  const totals = new Map(years.map((year) => [year, 0]));
  for (const row of rows) totals.set(row.year, totals.get(row.year) + row['SUM(case_count)']);
  const get = (place, year) => found.get(`${place}|${year}`);
  return { marks, states, places, years, totals, get };
}

export function average(data, from, to) {
  let sum = 0;
  for (let year = from; year <= to; year++) sum += data.totals.get(year);
  return sum / (to - from + 1);
}

// The population each year, worked back from cases and rate. A year with no cases has a rate of 0, so it takes
// its population from the years either side.
const peopleOf = new WeakMap();
function people(data, state) {
  if (!peopleOf.has(data)) peopleOf.set(data, new Map());
  const kept = peopleOf.get(data);
  if (kept.has(state)) return kept.get(state);
  const rows = data.years.filter((year) => data.get(state, year)?.rate != null);
  const known = rows.filter((year) => data.get(state, year).rate > 0).map((year) => [year, (data.get(state, year).cases / data.get(state, year).rate) * 1e5]);
  const out = new Map(rows.map((year, i) => {
    const after = known.findIndex(([y]) => y >= year);
    if (after >= 0 && known[after][0] === year) return [i, known[after][1]];
    const a = after > 0 ? known[after - 1] : after < 0 ? known.at(-1) : known[0];
    const b = after >= 0 ? known[after] : a;
    const between = a[0] === b[0] ? 0 : rows.indexOf(a[0]) - rows.indexOf(b[0]);
    return [i, between ? a[1] + ((b[1] - a[1]) * (rows.indexOf(a[0]) - i)) / between : a[1]];
  }));
  const byYear = new Map(rows.map((year, i) => [year, out.get(i)]));
  kept.set(state, byYear);
  return byYear;
}

// A state's cases over some years, per 100,000 of its people a year, over the years that have a figure.
export function stateRate(data, state, from, to) {
  const pop = people(data, state);
  let cases = 0;
  let persons = 0;
  let years = 0;
  for (let year = from; year <= to; year++) {
    if (!pop.has(year)) continue;
    cases += data.get(state, year).cases;
    persons += pop.get(year);
    years += 1;
  }
  return years ? { mean: (cases / persons) * 1e5, years, of: to - from + 1 } : null;
}

// A rate per 100,000 as "1 in N" people, N to two figures.
export function oneIn(rate) {
  const n = Number((1e5 / rate).toPrecision(2));
  // Unbroken spaces: a heading never splits the figure over two lines.
  return n >= 1e6 ? `1\u00a0in\u00a0${(n / 1e6).toLocaleString('en-GB')}\u00a0million` : `1\u00a0in\u00a0${n.toLocaleString('en-GB')}`;
}

// The heading over a state's own chart: its finding.
export function stateHeading(data, state) {
  const before = stateRate(data, state, 1953, 1962);
  const lately = stateRate(data, state, 2013, 2022);
  if (!before || !lately) return `${state}: reported measles since 1928`;
  return lately.mean === 0
    ? `${state}: from ${oneIn(before.mean)} people a year with measles to none reported in 2013–22`
    : `${state}: measles fell from ${oneIn(before.mean)} people a year to ${oneIn(lately.mean)} by 2013–22`;
}

// The middle of the 50 states' rates before the vaccine.
function middleState(data) {
  const rates = data.states.map((state) => stateRate(data, state, 1953, 1962)?.mean).filter((rate) => rate != null).sort((a, b) => a - b);
  const half = Math.floor(rates.length / 2);
  return rates.length % 2 ? rates[half] : (rates[half - 1] + rates[half]) / 2;
}

export const stateSentence = (data, state) => stateSentences(data, state).join(' ');

export function stateSentences(data, state) {
  const before = stateRate(data, state, 1953, 1962);
  const lately = stateRate(data, state, 2013, 2022);
  const in1990 = data.get(state, 1990)?.rate;
  const some = (r) => (r.years < r.of ? ` (${r.years} of the ${r.of} years have a figure)` : '');
  const head = before
    ? `In ${state}, about ${oneIn(before.mean)} people a year were reported with measles from 1953 to 1962, before the vaccine${some(before)}.`
    : `${state} has no figures for 1953 to 1962, the years before the vaccine.`;
  const middle = in1990 == null ? 'There is no figure for 1990.' : in1990 === 0 ? 'In 1990 none were reported.' : `In 1990 this data shows about ${oneIn(in1990)}; it undercounts 1989 to 1991.`;
  const end = !lately ? 'There are no figures for 2013 to 2022.' : lately.mean === 0 ? `From 2013 to 2022 none were reported${some(lately)}.` : `From 2013 to 2022 it was about ${oneIn(lately.mean)} a year${some(lately)}.`;
  const sentences = [head, middle, end];
  if (before) {
    const typical = middleState(data);
    const gap = before.mean / typical - 1;
        sentences.push(
      Math.abs(gap) <= 0.1
        ? `Before the vaccine, ${state} was near the middle of the 50 states: the middle state had about ${oneIn(typical)} a year.`
        : `Before the vaccine, measles was ${gap > 0 ? 'more' : 'less'} common in ${state} than in the middle state, which had about ${oneIn(typical)} a year.`,
    );
  }
  return sentences;
}

// The three lines of a square's tooltip.
export function cellLines(place, year, cell) {
  const title = `${place}, ${year}`;
  if (!cell) return [title, 'No figure for this year'];
  if (cell.cases === 0) return [title, 'None reported'];
  const cases = `${whole(cell.cases)} ${cell.cases === 1 ? 'case' : 'cases'} reported`;
  return cell.rate == null ? [title, cases] : [title, cases, `${rateText(cell.rate)} per 100,000 people`];
}
