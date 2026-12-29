// What the dashboard's words mean in the data. The query "rows" gives items of { name, year, value }.
export const total = (rows) => rows.reduce((sum, item) => sum + item.value, 0);
export const biggestFirst = (rows) => [...rows].sort((a, b) => b.value - a.value);
export const short = (number) => number.toLocaleString('en-GB', { notation: 'compact', maximumFractionDigits: 1 });
