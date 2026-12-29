import { rnd } from '../core.js';

/** Smooth 1D noise in 0..1. */
export function noise1(o, step) {
  const v = Array.from({ length: 200 }, () => rnd(o));
  return (x) => {
    const p = x / step + 50;
    const i = Math.floor(p);
    const f = p - i;
    const u = f * f * (3 - 2 * f);
    return v[i % 200] * (1 - u) + v[(i + 1) % 200] * u;
  };
}
export function noise2(o, step) {
  const v = Array.from({ length: 4096 }, () => rnd(o));
  const at = (i, j) => v[(i & 63) * 64 + (j & 63)];
  return (x, y) => {
    const px = x / step;
    const py = y / step;
    const i = Math.floor(px);
    const j = Math.floor(py);
    const fx = px - i;
    const fy = py - j;
    const u = fx * fx * (3 - 2 * fx);
    const w = fy * fy * (3 - 2 * fy);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
}
/** Fills everything under the line y = f(x) between x0 and x1. */
export function ground(T, f, x0 = 0, x1 = T.w) {
  for (let x = Math.max(0, x0); x < Math.min(T.w, x1); x++) {
    const y = Math.max(0, Math.round(f(x)));
    for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = 1;
  }
}
/** A flat-topped floating island. */
export function island(T, cx, cy, rw, rh, n) {
  for (let x = -rw; x <= rw; x++) {
    const k = 1 - (x * x) / (rw * rw);
    if (k <= 0) continue;
    const e = Math.sqrt(k);
    const top = cy - rh * 0.28 * e - n(cx + x) * 14;
    const bot = cy + rh * e * (0.65 + n(cx * 3 + x * 2) * 0.5);
    T.rect(cx + x, top, 1, bot - top);
  }
}
export const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
