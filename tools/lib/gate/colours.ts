// Colour sums for the Accessibility Gate: is a palette a scale, and can people with red-green colour blindness tell two colours apart?
type Triple = [number, number, number];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Triple;
const times = (m: number[][], v: Triple) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Triple;

/** Linear RGB to OKLab, a space where distance is close to how different two colours look. */
function oklab(rgb: Triple): Triple {
  const lms = times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], rgb).map(Math.cbrt) as Triple;
  return times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]], lms);
}

// Machado, Oliveira and Fernandes (2009), full severity, for linear RGB.
const SIGHT = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};

/** The smaller of the two distances, where black to white is 100. */
export function colourBlindDistance(a: string, b: string): { distance: number; sight: string } {
  return Object.entries(SIGHT).map(([sight, matrix]) => {
    const [p, q] = [a, b].map((hex) => oklab(times(matrix, channels(hex)).map((v) => Math.min(1, Math.max(0, v))) as Triple));
    return { sight, distance: 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) };
  }).reduce((x, y) => (y.distance < x.distance ? y : x));
}

/**
 * Is this set of colours a graded scale, as in a heat map, not a few flat categories? Yes for more than eight colours, or for
 * four or more that get lighter or darker within one hue, or within two that meet in the middle.
 */
export function isScale(hexes: string[]): boolean {
  const colours = [...new Set(hexes)];
  if (colours.length > 8) return true;
  if (colours.length < 4) return false;
  const labs = colours.map((h) => oklab(channels(h)));
  const lightness = labs.map((l) => l[0]);
  if (Math.max(...lightness) - Math.min(...lightness) < 0.15) return false;
  const hues = labs.filter(([, a, b]) => Math.hypot(a, b) > 0.03).map(([, a, b]) => (Math.atan2(b, a) * 180) / Math.PI);
  const clusters: number[] = [];
  for (const h of hues) if (!clusters.some((c) => Math.abs(((h - c + 540) % 360) - 180) <= 40)) clusters.push(h);
  return clusters.length <= 1 || (clusters.length === 2 && colours.length >= 5);
}
