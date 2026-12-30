// What the story's words mean in the data: which titles are ahead of an age, and where each piece sits in his face.
export const COLOUR = {
  gold: '#956409', rust: '#97381a', blue: '#1f5a86', teal: '#2c6b61', grey: '#90887c', ink: '#1d1915', page: '#f4efe4',
};

const number = (value) => (value === null || value === undefined || value === '' ? null : Number(value));

export function prepare(rows) {
  const titles = rows.map((row) => ({
    title: row.title,
    year: Number(row.year),
    age: Number(row.age_turned_that_year),
    role: row.eastwood_role,
    western: row.is_western === 'Yes',
    harry: row.dirty_harry_series === 'Yes',
    score: number(row.critic_score_pct),
    nominations: Number(row['SUM(oscar_nominations)'] ?? row.oscar_nominations),
    wins: Number(row['SUM(oscar_wins)'] ?? row.oscar_wins),
  }));
  titles.sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  titles.forEach((d, i) => {
    d.i = i;
    d.col = i % 7; // his face: seven across, filled from the bottom up
    d.fromBottom = Math.floor(i / 7);
    d.row = 10 - d.fromBottom;
    d.decade = Math.floor(d.age / 10) - 2;
    d.digit = d.age % 10;
  });
  return titles;
}

const sum = (list) => list.reduce((total, d) => total + d.nominations, 0);
export const madeBy = (titles, age) => titles.filter((d) => d.age <= age);
export const aheadOf = (titles, age) => titles.filter((d) => d.age > age);

const count = (n) => `${n} ${n === 1 ? 'title' : 'titles'}`;

export function heading(titles, age) {
  const ahead = aheadOf(titles, age);
  const all = sum(titles);
  const still = sum(ahead);
  if (!ahead.length) return `At ${age}, all ${titles.length} titles were behind him`;
  if (ahead.length === titles.length) return `At ${age}, none of these ${titles.length} titles was out yet`;
  if (!still) return `At ${age}, he still had ${count(ahead.length)} ahead. His nominations were behind him`;
  if (still === all) return `At ${age}, he still had ${count(ahead.length)} and all ${all} nominations ahead`;
  return `At ${age}, he still had ${count(ahead.length)} and ${still} of his ${all} nominations ahead`;
}

export const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

export function thatYear(titles, age) {
  const behind = madeBy(titles, age);
  if (!behind.length) return ''; // the heading has said it
  const last = behind.at(-1).age;
  const names = behind.filter((d) => d.age === last).map((d) => d.title);
  if (last === age) return `At ${age} came ${list(names)}.`;
  if (age >= 30 && age <= 33) return 'Rawhide, which began when he was 29, was still on TV.';
  return `None of these titles came out that year. The latest, at ${last}, ${names.length > 1 ? 'were' : 'was'} ${list(names)}.`;
}

export const when = (d) => (d.title === 'Rawhide' ? '1959 to 1965, from age 29' : `${d.year}, age ${d.age}`);
export const oscars = (d) => (d.nominations ? `${d.nominations} ${d.nominations === 1 ? 'nomination' : 'nominations'}, ${d.wins || 'no'} ${d.wins === 1 ? 'win' : 'wins'}` : 'No Oscar nomination');
