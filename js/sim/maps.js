import { rnd, rint, dsin, dcos } from './core.js';
import { Terrain } from './terrain.js';
import { RULES } from './data.js';

/** Smooth 1D noise in 0..1. */
function noise1(o, step) {
  const v = Array.from({ length: 200 }, () => rnd(o));
  return (x) => {
    const p = x / step + 50;
    const i = Math.floor(p);
    const f = p - i;
    const u = f * f * (3 - 2 * f);
    return v[i % 200] * (1 - u) + v[(i + 1) % 200] * u;
  };
}
function noise2(o, step) {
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
function ground(T, f, x0 = 0, x1 = T.w) {
  for (let x = Math.max(0, x0); x < Math.min(T.w, x1); x++) {
    const y = Math.max(0, Math.round(f(x)));
    for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = 1;
  }
}
/** A flat-topped floating island. */
function island(T, cx, cy, rw, rh, n) {
  for (let x = -rw; x <= rw; x++) {
    const k = 1 - (x * x) / (rw * rw);
    if (k <= 0) continue;
    const e = Math.sqrt(k);
    const top = cy - rh * 0.28 * e - n(cx + x) * 14;
    const bot = cy + rh * e * (0.65 + n(cx * 3 + x * 2) * 0.5);
    T.rect(cx + x, top, 1, bot - top);
  }
}
const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const MAPS = {
  meadow: { name: 'Meadow Hills', theme: 'meadow', w: 2300, h: 1100, make(T, o) {
    const a = noise1(o, 330); const b = noise1(o, 90);
    ground(T, (x) => 400 + a(x) * 440 + b(x) * 60);
    for (let i = 0; i < 4; i++) T.circle(rint(o, 200, 2100), rint(o, 760, 950), rint(o, 34, 60), 0);
  } },
  peaks: { name: 'Twin Peaks', theme: 'snow', w: 2400, h: 1200, make(T, o) {
    const b = noise1(o, 70); const s = rint(o, -60, 60);
    ground(T, (x) => {
      const p = Math.max(ramp(x, 180, 640 + s) * ramp(-x, -1060 - s, -640 - s), ramp(x, 1340 + s, 1760 + s) * ramp(-x, -2220, -1760 - s));
      return 930 - p * 620 + b(x) * 46;
    });
    T.rect(860 + s, 610, 680, 14);
    for (const x of [640 + s, 1760 + s]) { T.circle(x, 700, 60, 0); T.circle(x + 60, 720, 46, 0); T.circle(x - 60, 720, 46, 0); }
  } },
  canyon: { name: 'Carrot Canyon', theme: 'desert', w: 2300, h: 1200, make(T, o) {
    const b = noise1(o, 60);
    const steps = [[0, 380], [430, 380], [440, 520], [640, 520], [650, 700], [860, 710], [870, 930], [1430, 930], [1440, 710], [1650, 700], [1660, 520], [1860, 520], [1870, 380], [2300, 380]];
    ground(T, (x) => {
      let i = 0; while (i < steps.length - 2 && steps[i + 1][0] <= x) i++;
      const [x0, y0] = steps[i]; const [x1, y1] = steps[i + 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + b(x) * 34;
    });
    const n = noise1(o, 60);
    island(T, 1150, rint(o, 480, 560), 150, 70, n);
    for (let i = 0; i < 3; i++) { const y = rint(o, 600, 820); for (let k = 0; k < 9; k++) { T.circle(230 + i * 120 - k * 18, y, 26, 0); T.circle(2070 - i * 120 + k * 18, y, 26, 0); } }
  } },
  sky: { name: 'Sky Islands', theme: 'sky', w: 2400, h: 1200, make(T, o) {
    const n = noise1(o, 60);
    for (const [x, y, w, h] of [[300, 560, 210, 130], [760, 760, 220, 130], [720, 380, 130, 80], [1200, 580, 240, 150], [1200, 910, 200, 80], [1650, 760, 220, 130], [1680, 380, 130, 80], [2100, 560, 210, 130]]) {
      island(T, x + rint(o, -30, 30), y + rint(o, -40, 40), w, h, n);
    }
  } },
  moon: { name: 'Cheese Moon', theme: 'cheese', gravity: 0.1, w: 2300, h: 1200, make(T, o) {
    const a = noise1(o, 420);
    ground(T, (x) => 470 + a(x) * 260);
    for (let i = 0; i < 26; i++) T.circle(rint(o, 60, 2240), rint(o, 430, 1080), rint(o, 26, 84), 0);
  } },
  caves: { name: 'Deep Burrows', theme: 'cave', w: 2200, h: 1200, make(T, o) {
    const n = noise2(o, 120); const m = noise2(o, 46); const a = noise1(o, 300);
    T.mask.fill(1);
    for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
      const v = n(x, y * 1.35) * 0.75 + m(x, y) * 0.25;
      const surf = 190 + a(x) * 110;
      if (y < surf || (v > 0.53 && y < 1090)) T.mask[y * T.w + x] = 0;
    }
  } },
  pond: { name: 'Frozen Pond', theme: 'snow', w: 2500, h: 1100, make(T, o) {
    const b = noise1(o, 120); const n = noise1(o, 60);
    ground(T, (x) => 1300 - ramp(x, -200, 380) * 700 + ramp(x, 420, 760) * 720 + b(x) * 60, 0, 780);
    ground(T, (x) => 1300 - ramp(-x, -2700, -2120) * 700 + ramp(-x, -2080, -1740) * 720 + b(x) * 60, 1720, 2500);
    T.rect(560, 880, 1380, 34);
    for (let i = 0; i < 5; i++) T.circle(720 + i * 260 + rint(o, -50, 50), 884, rint(o, 26, 44), 1);
    island(T, 1250, 560, 230, 110, n);
    T.circle(1250 + rint(o, -90, 90), 900, 40, 0);
  } },
  volcano: { name: 'Hot Pepper Peak', theme: 'lava', w: 2300, h: 1250, make(T, o) {
    const b = noise1(o, 80);
    ground(T, (x) => {
      const d = Math.abs(x - 1150);
      const cone = 270 + d * 0.72;
      return Math.max(cone, d < 150 ? 620 - d * 1.6 : 0, 0) + b(x) * 50;
    }, 120, 2180);
    for (const s of [-1, 1]) for (let k = 0; k < 24; k++) T.circle(1150 + s * (120 + k * 20), 760 + k * 8, 25, 0);
  } },
  kitchen: { name: 'Kitchen Shelves', theme: 'kitchen', w: 2200, h: 1150, make(T, o) {
    T.rect(0, 1010, 2200, 140);
    const row = [[120, 780, 520], [820, 860, 560], [1560, 780, 520], [420, 560, 420], [1360, 560, 420], [900, 380, 400], [130, 340, 380], [1690, 340, 380]];
    for (const [x, y, w] of row) {
      T.rect(x, y, w, 22);
      // Jars and boxes on the shelf.
      let k = x + 30 + rint(o, 0, 60);
      while (k < x + w - 90) {
        const bw = rint(o, 34, 74); const bh = rint(o, 36, 112);
        if (rnd(o) < 0.62) T.rect(k, y - bh, bw, bh);
        k += bw + rint(o, 40, 90);
      }
    }
    for (const x of [240, 1060, 1900]) T.rect(x, 870, 26, 150);
  } },
  castle: { name: 'Sand Castle', theme: 'sand', w: 2400, h: 1150, make(T, o) {
    const b = noise1(o, 200);
    ground(T, (x) => 850 + b(x) * 60 + (x < 200 ? (200 - x) * 1.1 : 0) + (x > 2200 ? (x - 2200) * 1.1 : 0));
    const tower = (x, y, w) => {
      T.rect(x, y, w, 950 - y);
      for (let k = 0; k < 4; k++) T.rect(x + (k * w) / 3.5, y - 20, w / 7, 22);
      for (let j = y + 50; j < 800; j += 130) { T.rect(x + 22, j, w - 44, 66, 0); T.rect(x - 1, j + 26, 24, 40, 0); T.rect(x + w - 23, j + 26, 24, 40, 0); }
    };
    tower(430, rint(o, 480, 560), 180); tower(1790, rint(o, 480, 560), 180); tower(1090, rint(o, 330, 400), 220);
    T.rect(600, 690, 500, 18); T.rect(1300, 690, 500, 18);
    for (let k = 0; k < 6; k++) { T.rect(640 + k * 80, 676, 26, 16); T.rect(1330 + k * 80, 676, 26, 16); }
  } },
  cage: { name: 'The Great Cage', theme: 'cage', w: 2300, h: 1150, make(T, o) {
    const b = noise1(o, 140);
    ground(T, (x) => 950 + b(x) * 50);
    // The exercise wheel.
    const wx = 1150 + rint(o, -60, 60);
    T.circle(wx, 700, 230, 1); T.circle(wx, 700, 212, 0);
    T.beam(wx, 700, 430, 10, rint(o, 0, 89) * 10); T.circle(wx, 700, 28, 1);
    T.rect(wx - 235, 640, 30, 110, 0); T.rect(wx + 205, 640, 30, 110, 0);
    // Platforms joined by tubes.
    for (const s of [-1, 1]) {
      const X = (d) => 1150 + s * d;
      T.rect(X(700) - 220, 700, 440, 20); T.rect(X(820) - 230, 450, 460, 20);
      for (let k = 0; k <= 40; k++) { T.circle(X(560 + k * 9), 860 - k * 3, 30, 1); }
      for (let k = -3; k <= 43; k++) { T.circle(X(560 + k * 9), 860 - k * 3, 21, 0); }
      T.rect(X(980) - 45, 380, 90, 70); T.rect(X(980) - 30, 396, 60, 56, 0); T.rect(X(980) - (s > 0 ? 46 : 0), 412, 46, 38, 0);
    }
    T.rect(wx - 160, 330, 320, 18);
  } },
  isles: { name: 'Coconut Isles', theme: 'sand', w: 2600, h: 1100, make(T, o) {
    const b = noise1(o, 70);
    for (const [cx, w, y] of [[330, 300, 660], [930, 240, 740], [1420, 200, 600], [1880, 230, 740], [2310, 270, 660]]) {
      const c = cx + rint(o, -40, 40); const top = y + rint(o, -50, 40);
      ground(T, (x) => { const d = (x - c) / w; return top + d * d * 420 + b(x) * 50; }, c - w - 20, c + w + 20);
      T.circle(c + rint(o, -60, 60), top + 190, rint(o, 34, 56), 0);
    }
  } },
  toadstool: { name: 'Toadstool Forest', theme: 'forest', w: 2400, h: 1200, make(T, o) {
    const a = noise1(o, 260); const b = noise1(o, 60);
    const g = (x) => 880 + a(x) * 170 + b(x) * 26;
    ground(T, g);
    for (let i = 0; i < 7; i++) {
      const x = 210 + i * 330 + rint(o, -60, 60); const r = rint(o, 95, 165); const y = rint(o, 420, 730);
      T.rect(x - 17, y, 34, g(x) - y + 30);
      for (let k = -r; k <= r; k++) { const e = Math.sqrt(1 - (k * k) / (r * r)); T.rect(x + k, y - e * r * 0.62, 1, e * r * 0.62 + 14); }
    }
  } },
  donut: { name: 'Donut Works', theme: 'candy', w: 2400, h: 1200, make(T, o) {
    const b = noise1(o, 100);
    ground(T, (x) => 1000 + b(x) * 70);
    for (const [x, y, r] of [[330, 700, 190], [820, 480, 150], [1200, 780, 210], [1580, 480, 150], [2070, 700, 190]]) {
      const cx = x + rint(o, -30, 30); const cy = y + rint(o, -30, 30);
      T.circle(cx, cy, r, 1); T.circle(cx, cy, Math.round(r * 0.42), 0);
      for (let k = 0; k < 14; k++) T.circle(cx + k * 16, cy - 4, 20, 0);
    }
  } },
};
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
export function spread(o, spots, n) {
  const taken = [];
  let gap = 420;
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
export { dsin, dcos };
