import { rnd, len } from './core.js';
import { Terrain } from './terrain.js';
import { RULES } from './rules.js';
import { MAPS } from './maps/index.js';

export { MAPS };
export const MAP_IDS = Object.keys(MAPS);

/** All places where a hamster can stand. */
export function standing(T, water) {
  const r = RULES.radius;
  const out = [];
  for (let x = 50; x < T.w - 50; x += 14) {
    for (let y = 20; y < water - 60; y++) {
      if (!T.solid(x, y + r + 1) || T.solid(x, y + r - 3)) continue;
      let c = y;
      while (c > y - 10 && !T.fits(x, c, r)) c--;
      if (T.fits(x, c, r) && T.fits(x, c - 16, r)) out.push([x, c]);
      y += 24;
    }
  }
  return out;
}

export function makeMap(id, seed) {
  const m = MAPS[id];
  const T = new Terrain(m.w, m.h);
  m.make(T, { rng: seed | 0 });
  return T;
}

/** Spreads n points out as far as they will go. */
export function spread(o, spots, n, gap = 420) {
  const taken = [];
  while (taken.length < n && spots.length) {
    let ok = false;
    for (let t = 0; t < 40; t++) {
      const p = spots[Math.floor(rnd(o) * spots.length)];
      if (taken.every(([x, y]) => (x - p[0]) * (x - p[0]) + (y - p[1]) * (y - p[1]) > gap * gap)) { taken.push(p); ok = true; break; }
    }
    if (!ok) gap *= 0.88;
  }
  return taken;
}

/** Big maps: n pairs of enemies, gathered in up to six groups with elbow room, but nobody starts alone. */
export function fronts(o, spots, n) {
  const centres = spread(o, spots, Math.min(6, n + 1), 1500);
  const taken = [];
  for (let k = 0; k < n * 2; k++) {
    const [cx, cy] = centres[(k >> 1) % centres.length];
    let best = null; let bd = Infinity;
    for (let t = 0; t < 300; t++) {
      const p = spots[Math.floor(rnd(o) * spots.length)];
      const gap = Math.min(...taken.map(([x, y]) => len(x - p[0], y - p[1])), 1e9);
      const d = len(p[0] - cx, p[1] - cy);
      const score = (d < 560 ? 0 : d * 4) + (gap < 330 ? 330 - gap : 0) + (gap < 130 ? (130 - gap) * 20 : 0) + (k % 2 ? Math.max(0, len(p[0] - taken[k - 1][0], p[1] - taken[k - 1][1]) - 850) * 9 : 0);
      if (score < bd) { bd = score; best = p; if (!score) break; }
    }
    taken.push(best);
  }
  return taken;
}
