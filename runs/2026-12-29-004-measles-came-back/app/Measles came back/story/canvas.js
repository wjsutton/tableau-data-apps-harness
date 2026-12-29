// Draws thousands of squares at once, and moves them from one arrangement to the next.
import { HATCH, PAGE } from './colours.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function toNumbers(boxes) {
  const out = new Float32Array(boxes.length * 9);
  boxes.forEach((b, i) => out.set([b.x, b.y, b.w, b.h, ...rgb(b.colour), b.alpha, b.hatched ? 1 : 0], i * 9));
  return out;
}

function hatch(ctx, ratio) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.round(5 * ratio);
  const t = tile.getContext('2d');
  t.fillStyle = PAGE;
  t.fillRect(0, 0, tile.width, tile.height);
  t.strokeStyle = HATCH;
  t.lineWidth = ratio;
  t.beginPath();
  t.moveTo(0, tile.height);
  t.lineTo(tile.width, 0);
  t.stroke();
  return ctx.createPattern(tile, 'repeat');
}

export function paint(canvas, w, h, numbers, atRest = true) {
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pattern = hatch(ctx, ratio);
  // Edges snapped to whole device pixels: stacked slices share an edge, so no hairline shows between them.
  const snap = (v) => Math.round(v * ratio);
  for (let i = 0; i < numbers.length; i += 9) {
    const [x, y, width, height] = [numbers[i], numbers[i + 1], numbers[i + 2], numbers[i + 3]];
    const alpha = numbers[i + 7];
    if (alpha < 0.02 || width <= 0 || height <= 0) continue;
    const x0 = snap(x);
    const y0 = snap(y);
    const x1 = Math.max(snap(x + width), x0 + 1);
    const y1 = snap(y + height);
    if (y1 <= y0) continue;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.fillStyle = atRest && numbers[i + 8] === 1 ? pattern : `rgb(${numbers[i + 4] | 0},${numbers[i + 5] | 0},${numbers[i + 6] | 0})`;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  ctx.globalAlpha = 1;
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// Position leads and colour follows with it. Returns a function that stops the move.
export function move(from, to, draw, done, ms = 850) {
  const now = new Float32Array(to.length);
  let frame = 0;
  const start = performance.now();
  const tick = (time) => {
    const t = Math.min(1, (time - start) / ms);
    const e = ease(t);
    for (let i = 0; i < to.length; i++) now[i] = from[i] + (to[i] - from[i]) * e;
    for (let i = 8; i < to.length; i += 9) now[i] = to[i];
    draw(now, t === 1);
    if (t < 1) frame = requestAnimationFrame(tick);
    else done();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}
