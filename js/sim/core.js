// Deterministic helpers. The simulation runs on both tablets and must give
// bit-identical results, so it may only use + - * / Math.sqrt, Math.floor,
// Math.round, Math.abs, Math.min/max and Math.imul. Never Math.sin, Math.pow,
// Math.hypot or Math.random: browsers disagree on those.

const PI = 3.141592653589793;
const SIN = new Float64Array(3600);
for (let i = 0; i < 3600; i++) {
  // Reduce to -90..90 degrees, then a Taylor series.
  let d = i;
  let s = 1;
  if (d >= 1800) { d -= 1800; s = -1; }
  if (d > 900) d = 1800 - d;
  const x = (d * PI) / 1800;
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let k = 1; k < 12; k++) {
    term = (-term * x2) / (2 * k * (2 * k + 1));
    sum += term;
  }
  SIN[i] = s * sum;
}

/** Angles are whole tenths of a degree: 0 = right, 900 = up. */
export const dsin = (a) => SIN[((Math.round(a) % 3600) + 3600) % 3600];
export const dcos = (a) => dsin(a + 900);

/** mulberry32 on a plain object that holds its state in `rng`. */
export function rnd(o) {
  o.rng = (o.rng + 0x6d2b79f5) | 0;
  let t = o.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (o, a, b) => a + Math.floor(rnd(o) * (b - a + 1));
export const pick = (o, list) => list[Math.floor(rnd(o) * list.length)];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
export const len = (x, y) => Math.sqrt(x * x + y * y);
