// The rows the calendar pictures share: a row is a decade of his age, so the reader learns the rows once.
export function grid(c) {
  const phone = c.phone;
  const label = phone ? 24 : 44;
  const top = phone ? 34 : 40; // on the phone the calendar's columns are named above their figures
  const bottom = phone ? 4 : 8;
  const gap = phone ? 1.5 : 3;
  const cell = (c.w - label - 4) / 10;
  const rowRoom = (c.h - top - bottom) / 8;
  const side = Math.max(8, Math.floor(Math.min((cell - (phone ? 3 : 8)) / 2, (rowRoom - (phone ? 9 : 18) - gap) / 2)));
  const rowHeight = Math.min(rowRoom, 2 * side + gap + (phone ? 14 : 34));
  const rowY = (decade) => top + decade * rowHeight;
  return { phone, label, top, gap, cell, side, rowHeight, rowY, step: side + gap, end: rowY(8) };
}

export const DECADES = ['20s', '30s', '40s', '50s', '60s', '70s', '80s', '90s'];
