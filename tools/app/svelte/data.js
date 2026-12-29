// What the story's words mean in the data. The query "rows" gives items of { name, year, value }.
export const bestOf = (rows) => rows.reduce((a, b) => (b.value > a.value ? b : a));
export const yearsOf = (rows) => [Math.min(...rows.map((item) => item.year)), Math.max(...rows.map((item) => item.year))];
