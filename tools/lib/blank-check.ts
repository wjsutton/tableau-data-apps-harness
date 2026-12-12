// Detect blank or half-drawn screenshots (e.g. a server-side view image where the Data App
// extension did not render). Pure functions over decoded RGBA so they are easy to unit test.

import { PNG } from 'pngjs';

export interface BlankCheck {
  blank: boolean;
  half_drawn: boolean;
  ok: boolean;
  reason: string;
  width: number;
  height: number;
  luma_stddev: number; // whole-image luminance standard deviation (0–255)
  distinct_colors: number; // in a sample of pixels, colours quantised to 5 bits/channel (capped)
  blank_tile_fraction: number; // share of grid tiles that are flat AND the background colour
  largest_blank_band: number; // largest share of width or height that is a flat background strip at an edge
}

export interface BlankThresholds {
  minStddev: number; // below this the image is blank
  minDistinctColors: number; // fewer colours than this = blank
  maxBlankTileFraction: number; // above this the image is half drawn
  maxBlankBand: number; // a flat edge strip larger than this share = half drawn
  grid: number; // tiles per side
  tileFlatStddev: number; // tile stddev below this counts as flat
}

export const DEFAULT_THRESHOLDS: BlankThresholds = {
  minStddev: 4,
  minDistinctColors: 4,
  maxBlankTileFraction: 0.85,
  maxBlankBand: 0.45,
  grid: 8,
  tileFlatStddev: 2,
};

export interface Rgba {
  width: number;
  height: number;
  data: Uint8Array | Buffer; // RGBA, 4 bytes per pixel
}

const luma = (d: Rgba['data'], i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

function stats(img: Rgba, x0: number, y0: number, x1: number, y1: number, step = 1): { mean: number; sd: number } {
  let n = 0, s = 0, s2 = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const v = luma(img.data, (y * img.width + x) * 4);
      n++; s += v; s2 += v * v;
    }
  }
  if (!n) return { mean: 0, sd: 0 };
  const mean = s / n;
  return { mean, sd: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
}

/** Most common quantised colour; treated as the background. */
function background(img: Rgba, step: number): number {
  const counts = new Map<number, number>();
  for (let y = 0; y < img.height; y += step)
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * 4;
      const k = ((img.data[i] >> 3) << 10) | ((img.data[i + 1] >> 3) << 5) | (img.data[i + 2] >> 3);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  let best = 0, bestN = -1;
  for (const [k, n] of counts) if (n > bestN) [best, bestN] = [k, n];
  return best;
}

// Centre of the quantisation bucket (bucket << 3 | 4), so pure white maps to ~252 not 248.
const bgLuma = (k: number) => 0.299 * ((((k >> 10) & 31) << 3) | 4) + 0.587 * ((((k >> 5) & 31) << 3) | 4) + 0.114 * (((k & 31) << 3) | 4);

export function checkRgba(img: Rgba, t: BlankThresholds = DEFAULT_THRESHOLDS): BlankCheck {
  const { width: w, height: h } = img;
  const base = { width: w, height: h };
  if (w < 2 || h < 2) {
    return { ...base, blank: true, half_drawn: false, ok: false, reason: 'image too small', luma_stddev: 0, distinct_colors: 0, blank_tile_fraction: 1, largest_blank_band: 1 };
  }
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 250_000))); // sample ~250k pixels max
  const whole = stats(img, 0, 0, w, h, step);

  const colours = new Set<number>();
  for (let y = 0; y < h && colours.size < 1000; y += step)
    for (let x = 0; x < w && colours.size < 1000; x += step) {
      const i = (y * w + x) * 4;
      colours.add(((img.data[i] >> 3) << 10) | ((img.data[i + 1] >> 3) << 5) | (img.data[i + 2] >> 3));
    }

  const bg = bgLuma(background(img, step));
  const isFlatBg = (x0: number, y0: number, x1: number, y1: number) => {
    const s = stats(img, x0, y0, x1, y1, step);
    return s.sd < t.tileFlatStddev && Math.abs(s.mean - bg) < 8;
  };

  let blankTiles = 0;
  const g = t.grid;
  for (let ty = 0; ty < g; ty++)
    for (let tx = 0; tx < g; tx++) {
      const x0 = Math.floor((tx * w) / g), x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * w) / g));
      const y0 = Math.floor((ty * h) / g), y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * h) / g));
      if (isFlatBg(x0, y0, x1, y1)) blankTiles++;
    }
  const blankTileFraction = blankTiles / (g * g);

  // Largest flat background band touching an edge (bottom/top/right/left), measured in 2% strips.
  const strips = 50;
  const band = (horizontal: boolean, fromEnd: boolean) => {
    let n = 0;
    for (let k = 0; k < strips; k++) {
      const idx = fromEnd ? strips - 1 - k : k;
      const ok = horizontal
        ? isFlatBg(0, Math.floor((idx * h) / strips), w, Math.max(Math.floor((idx * h) / strips) + 1, Math.floor(((idx + 1) * h) / strips)))
        : isFlatBg(Math.floor((idx * w) / strips), 0, Math.max(Math.floor((idx * w) / strips) + 1, Math.floor(((idx + 1) * w) / strips)), h);
      if (!ok) break;
      n++;
    }
    return n / strips;
  };
  const largestBand = Math.max(band(true, true), band(true, false), band(false, true), band(false, false));

  const blank = whole.sd < t.minStddev || colours.size < t.minDistinctColors;
  const halfDrawn = !blank && (blankTileFraction > t.maxBlankTileFraction || largestBand > t.maxBlankBand);
  let reason = 'ok';
  if (blank) reason = whole.sd < t.minStddev ? `near-uniform image (luma stddev ${whole.sd.toFixed(2)} < ${t.minStddev})` : `only ${colours.size} distinct colours`;
  else if (blankTileFraction > t.maxBlankTileFraction) reason = `${Math.round(blankTileFraction * 100)}% of tiles are empty background`;
  else if (largestBand > t.maxBlankBand) reason = `empty band covering ${Math.round(largestBand * 100)}% of one side`;

  const r4 = (n: number) => Math.round(n * 10000) / 10000;
  return {
    ...base,
    blank,
    half_drawn: halfDrawn,
    ok: !blank && !halfDrawn,
    reason,
    luma_stddev: r4(whole.sd),
    distinct_colors: colours.size,
    blank_tile_fraction: r4(blankTileFraction),
    largest_blank_band: r4(largestBand),
  };
}

export function checkPng(buf: Buffer, t: BlankThresholds = DEFAULT_THRESHOLDS): BlankCheck {
  const png = PNG.sync.read(buf);
  return checkRgba({ width: png.width, height: png.height, data: png.data }, t);
}
