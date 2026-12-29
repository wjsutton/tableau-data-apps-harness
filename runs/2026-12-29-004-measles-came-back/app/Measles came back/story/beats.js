// What each beat's chart says to someone who can't see it, and what its colours mean.
import { NATIONAL, OUTSIDE, average, stateSentence, whole } from './data.js';
import { BLUE, CRIMSON, INK, NO_RATE, RATE, cellColour } from './colours.js';
import { COLUMNS } from './layout.js';

export function says(step, data, pick) {
  const year = (y) => whole(data.totals.get(y));
  if (step === 'cliff') return `Yearly reported cases, 1928 to 2022, as columns, each state's cases coloured by its rate that year, darker for higher. They average ${whole(average(data, 1953, 1962))} a year from 1953 to 1962 and ${whole(average(data, 2013, 2022))} from 2013 to 2022, after vaccines in 1963 and 1968.`;
  if (step === 'wall') return `A grid with a square for each state and year, darker for a higher rate. In all 50 states the rate in 1968 to 1977 was under a fifth of the rate in 1953 to 1962. ${pick} has a blue outline.`;
  if (step === 'back') return `Columns from 1981 to 2022 on a scale up to 30,000, coloured by each state's rate. 1990 had ${whole(NATIONAL[1990])} cases nationally, ${year(1990)} in this data. Dashed tops mark Our World in Data's higher national counts for 1989 to 1991.`;
  if (step === 'clumps') return `Columns from 1993 to 2022 on a scale up to 1,400. New York holds ${whole(data.get('New York', 2019).cases)} of the ${year(2019)} cases in 2019. The year 2000 had ${year(2000)}.`;
  const outside = OUTSIDE.map((d) => `${whole(d.cases)} in ${d.year}`).join(', ');
  const latest = whole(OUTSIDE.at(-1).cases);
  if (step === 'now') return `2026, at ${latest} cases to 17 December, is the highest count since 1991: a level line from the top of its column runs back to 1991. Columns from 1981 to 2026. Dashed columns after the data ends in 2022 show national counts: ${outside}.`;
  if (step === 'answer') return `Columns from 1928 to 2026 on the first scale. 2026, ringed, has ${latest} cases to 17 December, under 2% of the average of ${whole(average(data, 1953, 1962))} a year from 1953 to 1962.`;
  return `Columns of ${pick}'s reported rate by year, with 1981 to 2022 magnified below. ${stateSentence(data, pick)}`;
}

// Is any slice of this colour tall enough to see on this beat's columns? The key lists only those.
function drawn(data, step, colour) {
  const { from, to, max } = COLUMNS[step];
  const sums = new Map();
  for (const d of data.marks) {
    if (d.year < from || d.year > to || !d.cases) continue;
    if ((d.rate == null ? NO_RATE : cellColour(d)) === colour) sums.set(d.year, (sums.get(d.year) ?? 0) + d.cases);
  }
  return [...sums.values()].some((cases) => cases >= max / 300);
}

export function key(step, c, pick, marks, data) {
  const gaps = data.years.some((year) => data.get(pick, year)?.rate == null);
  if (step === 'wall') {
    const names = ['none reported', 'under 1', '1 to 10', '10 to 100', '100 to 500', 'over 500'];
    return [...RATE.map((colour, i) => ({ label: names[i], colour })), { label: 'no figure', mark: marks.hatched }, { label: pick, colour: BLUE, outline: true }];
  }
  // The columns wear the wall's own colours. No 'none reported': no cases, no height.
  const rates = ['under 1', '1 to 10', '10 to 100', '100 to 500', 'over 500'].map((label, i) => ({ label, colour: RATE[i + 1] }));
  const bands = [...rates, { label: 'DC, no rate', colour: NO_RATE }].filter((band) => COLUMNS[step] && drawn(data, step, band.colour));
  const outside = { label: 'from outside the data', mark: marks.dashed };
  if (step === 'clumps') return [{ label: 'New York', colour: INK }, { label: 'all other states and DC', colour: NO_RATE }];
  // On the answer beat the outside columns are a speck inside the ring: a key entry would point at nothing.
  if (step === 'answer') return bands;
  if (step === 'back' || step === 'now') return [...bands, outside];
  if (step === 'yours') {
    const mine = [{ label: `${pick}, reported rate`, colour: BLUE }];
    return gaps ? [...mine, { label: 'no figure', mark: marks.hatched }] : mine;
  }
  return bands;
}
