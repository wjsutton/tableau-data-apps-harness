// Every colour in the story, one meaning each (style-guide.md).
export const CRIMSON = '#99213f';
export const BLUE = '#1f5fa8';
export const INK = '#211a1d';
export const SOFT = '#5d5358';
export const RULE = '#ddd5cb';
export const PAGE = '#f7f3ec';
export const HATCH = '#8f858a';

// Cases per 100,000 people: none, under 1, 1 to 10, 10 to 100, 100 to 500, over 500.
export const RATE = ['#e2ded6', '#efb49a', '#e07a64', '#c4414b', '#99213f', '#5e1b39'];

// DC has no rate, so its cases take no rate colour in the columns.
export const NO_RATE = '#858a8f';

export const step = (rate) => (rate === 0 ? 0 : rate < 1 ? 1 : rate < 10 ? 2 : rate < 100 ? 3 : rate < 500 ? 4 : 5);

export const cellColour = (cell) => (cell.rate != null ? RATE[step(cell.rate)] : RATE[0]);
