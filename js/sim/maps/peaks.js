import { rnd, rint } from '../core.js';
import { ICE } from '../terrain.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1 } from './lib.js';

// Cell colours, from the theme's `mats`.
const PLANK = 4; const ROOF = 5; const ROCK = 6; const STONE = 7; const SNOW = 8; const LOG = 9;

/** Height of a line through points [x, y] at x. */
function at(pts, x) {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < x) i++;
  const [a, b] = pts[i - 1]; const [c, d] = pts[i];
  return b + ((d - b) * (Math.min(c, Math.max(a, x)) - a)) / (c - a);
}
const LAND = [[0, 1700], [130, 1500], [200, 1460], [380, 1460], [720, 1000], [840, 975], [1100, 540], [1300, 540], [1590, 850], [1690, 880], [2080, 1450], [2760, 1450], [3150, 1050], [3260, 1010], [3560, 600], [3800, 600], [3920, 840], [4060, 1150], [4250, 1250], [4480, 1420], [4660, 1470], [4800, 1700]];
/** Tunnels through the mountains: floor line, and how high they are. */
const CAVES = [
  { h: 58, f: [[560, 1150], [960, 1150], [1070, 1215], [1350, 1215], [1470, 1150], [1880, 1150]] },
  { h: 58, f: [[870, 850], [1620, 850]] },
  { h: 84, f: [[1200, 850], [1225, 850], [1505, 1150], [1520, 1150]] },
  { h: 58, f: [[2960, 1180], [3420, 1180], [3520, 1240], [3760, 1240], [3860, 1180], [4190, 1180]] },
  { h: 58, f: [[3240, 900], [4010, 900]] },
  { h: 84, f: [[3330, 1180], [3350, 1180], [3630, 900], [3660, 900]] },
];
const HALLS = [[1210, 1215, 170, 140], [3640, 1240, 150, 130]];
const hallTop = (x) => HALLS.reduce((t, [cx, f, rw, rh]) => (Math.abs(x - cx) < rw ? Math.min(t, f - rh * Math.sqrt(1 - ((x - cx) * (x - cx)) / (rw * rw))) : t), 1e9);
const DECK = [540, 600]; // tops of the two cable car stations
const CAR = [[1290, 528], [3510, 588]]; // where the car rests
const SLOPES = [[400, 1080, -1], [1320, 2060, 1], [2780, 3540, -1], [3820, 4560, 1]];
const PINES = [210, 265, 330, 455, 560, 790, 1680, 1745, 1960, 2015, 2830, 2900, 3190, 4310, 4420, 4560, 4640];

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** Stairs whose foot hangs above the floor, so hamsters can walk under them. */
function stairs(T, x0, y0, x1, y1, v) {
  ramp(T, x0, y0 - 36, x1, y1, v, 12);
  T.rect(x1 > x0 ? x0 - 30 : x0, y0 - 42, 30, 12, v);
}

const car = {
  label: 'Ride cable car',
  busy: (g) => g.moving,
  box: (g) => ({ x: g.x - 36, y: g.y + 12, w: 72, h: 10 }),
  use(sim, g) {
    if (g.moving) return false;
    g.to = 1 - g.to; g.t = 0; g.moving = true;
    sim.emit('fx', { x: g.x, y: g.y - 40, n: 6, col: ['#fff', '#ffd23f'], say: 'Ding ding!' });
    return true;
  },
  step(sim, g) {
    if (!g.moving) return;
    const [a, b] = [CAR[1 - g.to], CAR[g.to]].map(([x, y]) => [sim.map.X(x), y]); const n = 560;
    g.t++;
    const x = Math.round(a[0] + ((b[0] - a[0]) * g.t) / n); const y = Math.round(a[1] + ((b[1] - a[1]) * g.t) / n);
    for (const h of sim.shift(g, x - g.x, y - g.y)) sim.push(h, b[0] > a[0] ? 2 : -2, -2);
    if (g.t >= n) g.moving = false;
  },
  draw(c, g) {
    line(c, [[0, -86], [0, -62]], '#39444c', 5); ell(c, 0, -86, 7, 7, '#8d99a3', INK, 2);
    box(c, -33, -36, 66, 50, 4, 'rgba(255,214,120,.35)', null);
    for (const x of [-35, 29]) box(c, x, -52, 6, 66, 2, '#d63c34', INK, 1.4);
    box(c, -42, -64, 84, 16, 7, '#e8493c', INK, 2.2); box(c, -38, -66, 76, 6, 3, '#fff', INK, 1.2);
    box(c, -38, 11, 76, 13, 4, '#d63c34', INK, 2); line(c, [[-30, 18], [30, 18]], '#ffd23f', 3);
  },
};
/** A button at a station that fetches the car. */
const call = {
  label: 'Call car',
  use(sim, g) {
    const k = sim.s.gear.find((q) => q.kind === 'peaksCar');
    if (!k || k.moving || k.to === g.to) { sim.emit('nope', {}); return false; }
    return car.use(sim, k);
  },
  draw(c) { box(c, -4, -2, 8, 14, 2, '#6d7a83', INK, 1.4); box(c, -10, -16, 20, 16, 4, '#ffd23f', INK, 2); ell(c, 0, -8, 4.5, 4.5, '#e8493c', INK, 1.3); },
};

function pine(c, x, y, k) {
  box(c, x - 6 * k, y - 26 * k, 12 * k, 30 * k, 2, '#5a3a2c', null);
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 10) * k; const b = y - (18 + i * 30) * k;
    poly(c, [[x - w, b], [x, b - 50 * k], [x + w, b]], i % 2 ? '#2f6b58' : '#27594c', INK, 1.6);
    poly(c, [[x - w * 0.45, b - 27 * k], [x, b - 50 * k], [x + w * 0.45, b - 27 * k], [x + w * 0.16, b - 31 * k], [x - w * 0.1, b - 24 * k]], '#fff', null);
  }
}
const grounded = new WeakMap();
/** Where things that stand on the ground are, found once per match. */
function plants(T, X) {
  let p = grounded.get(T);
  if (!p) { p = PINES.map((x) => [x, T.ray(X(x), at(LAND, x) - 40, 0, 1, 120) + at(LAND, x) - 40]); grounded.set(T, p); }
  return p;
}

export default {
  name: 'Snowy Peaks', theme: 'peaks', w: 4800, h: 1700, big: 1, waterStep: 90,
  text: 'Ride the cable car between the summits, hide in the ice caves, and watch for avalanches.',
  colors: {
    sky: ['#5b4a9e', '#ffb07a'], far: ['#8a6fb8', '#6b5aa6'], soil: ['#8e9cc4', '#7584ad'], top: '#ffffff', top2: '#c9d8fa', water: '#2f6fb4', sun: '#ffe2a0', shape: 'peaks',
    mats: {
      4: ['#b9773f', '#e7b476', (x, y) => (y % 14 < 2 || (x + (y / 14 | 0) * 29) % 62 < 2 ? 0.74 : 1)],
      5: ['#c3473a', '#ffffff', (x, y) => (y % 12 < 3 || (x + (y % 24 < 12 ? 0 : 10)) % 20 < 2 ? 0.8 : 1)],
      6: ['#616d99', '#ffffff', (x, y) => ((x * 3 + y * 2) % 71 < 6 ? 1.18 : (x + y) % 23 < 2 ? 0.88 : 1)],
      7: ['#9a8f96', '#ddd5da', (x, y) => (y % 22 < 3 || (x + (y / 22 | 0) * 21) % 42 < 3 ? 0.72 : 1)],
      8: ['#e8f0ff', '#ffffff', (x, y) => ((x * 7 + y * 13) % 97 < 8 ? 0.92 : 1)],
      9: ['#8c5530', '#c88a52', (x, y) => (y % 18 < 4 ? 0.68 : y % 18 < 9 ? 1.1 : 1)],
      20: ['#9fd6f4', '#f4fdff', (x, y) => ((x + y) % 46 < 6 ? 1.14 : (x - y + 4000) % 93 < 3 ? 1.1 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#37377f'); g.addColorStop(0.45, '#c9669c'); g.addColorStop(0.75, '#ff9e6e'); g.addColorStop(1, '#ffd79a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        const x = w * 0.62; const y = h * 0.62; const q = c.createRadialGradient(x, y, 30, x, y, 260); q.addColorStop(0, '#fff3c4'); q.addColorStop(0.25, '#ffd27a'); q.addColorStop(0.27, '#ffb36a88'); q.addColorStop(1, '#ffb36a00'); c.fillStyle = q; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,190,170,.5)';
        for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse((i * 367) % w, 80 + ((i * 97) % 220), 90 + ((i * 53) % 90), 9 + (i % 3) * 4, 0, 0, 7); c.fill(); }
        return;
      }
      const base = h * (n === 1 ? 0.7 : 0.84); const step = n === 1 ? 260 : 190;
      for (let i = -1; i * step < w + step; i++) {
        const x = i * step + n * 80; const top = base - 170 + n * 40 - ((i * 83 + n * 31 + 400) % 90); const s = step * 0.95;
        poly(c, [[x - s, base + 60], [x, top], [x + s, base + 60]], n === 1 ? '#8566b0' : '#57499a', null);
        const k = 0.28; const hy = top + (base + 60 - top) * k;
        poly(c, [[x - s * k, hy], [x, top], [x + s * k, hy], [x + s * k * 0.4, hy - 12], [x, hy + 6], [x - s * k * 0.5, hy - 10]], n === 1 ? '#ffd3d8' : '#d9d2f8', null);
      }
      c.fillStyle = n === 1 ? '#8566b0' : '#57499a'; c.fillRect(0, base + 40, w, h);
    },
  },
  gear: [
    { kind: 'peaksCar', x: 1290, y: 528, to: 0, t: 0, moving: false },
    { kind: 'peaksCall', x: 1225, y: 528, to: 0 }, { kind: 'peaksCall', x: 3575, y: 588, to: 1 },
  ],
  parts: { peaksCar: car, peaksCall: call },
  make(T, o) {
    const bump = noise1(o, 55); const band = noise1(o, 230); const deep = noise1(o, 140);
    const flat = (x) => (x > 2070 && x < 2770) || (x > 1080 && x < 1320) || (x > 3540 && x < 3820);
    for (let x = 0; x < T.w; x++) {
      const y = Math.round(at(LAND, x) + (flat(x) ? 0 : (bump(x) - 0.5) * 18));
      const w = Math.round(band(x) * 90); const d = y + 46 + Math.round(deep(x) * 50);
      for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = j > d && (j + w) % 190 < 74 ? ROCK : 1;
    }
    // Snow lies thick on the ledges.
    for (const [x, y] of [[780, 985], [1640, 862], [3205, 1028], [4150, 1204]]) for (let i = -1; i < 2; i++) T.circle(x + i * 26, y + 16 - (i ? 0 : 4), rint(o, 18, 23), SNOW);

    // Ice caves: hollow them out, then freeze parts of their floors.
    for (const [cx, f, rw, rh] of HALLS) for (let x = cx - rw; x < cx + rw; x++) { const top = Math.round(f - rh * Math.sqrt(1 - ((x - cx) * (x - cx)) / (rw * rw))); T.rect(x, top, 1, f - top, 0); }
    for (const v of CAVES) {
      const n = noise1(o, 34);
      for (let x = v.f[0][0]; x < v.f[v.f.length - 1][0]; x++) { const y = Math.round(at(v.f, x)); const h = v.h + Math.round(n(x) * 14); T.rect(x, y - h, 1, h, 0); }
      for (let x = v.f[0][0]; x < v.f[v.f.length - 1][0]; x++) { const y = Math.round(at(v.f, x)); for (let j = y; j < y + 9; j++) if (T.at(x, j)) T.mask[j * T.w + x] = ICE; }
    }
    // Icicles hang from the hall roofs.
    for (const [cx, f, rw, rh] of HALLS) for (let x = cx - rw + 40; x < cx + rw - 30; x += rint(o, 34, 52)) {
      const top = Math.round(f - rh * Math.sqrt(1 - ((x - cx) * (x - cx)) / (rw * rw)));
      if (T.at(x, top - 4)) { const l = rint(o, 12, 26); for (let j = 0; j < l; j++) T.rect(x - 5 + (j * 5) / l, top - 2 + j, 10 - (j * 10) / l, 1, ICE); }
    }
    // Stepping rocks in the halls.
    T.circle(1150 + rint(o, -20, 20), 1224, 22, ROCK); T.circle(1290 + rint(o, -20, 20), 1226, 18, ROCK); T.circle(3640 + rint(o, -30, 30), 1250, 22, ROCK);

    // The ski runs are iced.
    for (const [x0, x1] of [[1360, 1560], [1760, 1960], [2900, 3080], [4520, 4680]]) {
      for (let x = x0; x < x1; x++) { let n = 0; for (let j = Math.round(at(LAND, x)) - 20; n < 11 && j < T.h; j++) { const v = T.mask[j * T.w + x]; if (v) { T.mask[j * T.w + x] = ICE; n++; } } }
    }

    // Cable car stations: a deck reaching out over the drop.
    T.rect(1090, DECK[0], 164, 16, PLANK); T.rect(1090, DECK[0] + 16, 120, 6, STONE);
    T.rect(3546, DECK[1], 190, 16, PLANK); T.rect(3600, DECK[1] + 16, 130, 6, STONE);

    // Ski jump: a long iced ramp off the east summit, with a lip at the end.
    const jump = [[3790, 607], [3900, 740], [4010, 840], [4110, 890], [4200, 894], [4280, 858]];
    for (let i = 1; i < jump.length; i++) ramp(T, ...jump[i - 1], ...jump[i], ICE, 16);
    for (let x = 3800; x < 3880; x++) { const top = Math.round(at(jump, x)); for (let j = top; j < at(LAND, x) + 6; j++) if (!T.at(x, j)) T.mask[j * T.w + x] = PLANK; }

    // The lodge: stone cellar floor, two wooden storeys, an attic and a snowy roof.
    T.rect(2070, 1450, 700, 24, STONE);
    for (const x of [2150, 2670]) { T.rect(x, 1150, 20, 300, LOG); for (const f of [1450, 1340, 1230]) T.rect(x, f - 58, 20, 58, 0); }
    for (const y of [1340, 1230]) { T.rect(2150, y, 540, 14, PLANK); T.rect(2096, y, 54, 12, PLANK); T.rect(2690, y, 54, 12, PLANK); }
    stairs(T, 2380, 1450, 2560, 1346, PLANK); T.rect(2460, 1340, 92, 14, 0);
    stairs(T, 2440, 1340, 2260, 1236, PLANK); T.rect(2268, 1230, 92, 14, 0);
    stairs(T, 2350, 1230, 2560, 1090, PLANK);
    ramp(T, 2104, 1160, 2420, 1014, ROOF, 20); ramp(T, 2420, 1014, 2736, 1160, ROOF, 20);
    T.rect(2486, 1055, 92, 40, 0); ramp(T, 2420, 1014, 2486, 1045, ROOF, 20); ramp(T, 2578, 1086, 2736, 1160, ROOF, 20);
    T.rect(2262, 1050, 30, 46, STONE); T.rect(2256, 1044, 42, 9, SNOW);
    // Ways from the slopes to the roof.
    ramp(T, 1944, 1172, 2104, 1156, PLANK, 12); ramp(T, 2736, 1156, 2880, 1200, PLANK, 12);
    // Furniture, and firewood to hide behind.
    T.rect(2200, 1420, 66, 30, STONE); T.rect(2212, 1430, 42, 20, 0);
    for (const [x, y] of [[2580, 1450], [2206, 1340], [2580, 1230]]) if (rnd(o) < 0.85) { T.rect(x, y - 24, 46, 24, LOG); T.rect(x + 6, y - 34, 32, 10, LOG); }

    // Snow mounds, boulders and a snow fort to hide behind.
    for (const x of [250, 1760, 2860, 4380]) { const y = at(LAND, x); T.circle(x + rint(o, -20, 20), y + 8, rint(o, 22, 30), rnd(o) < 0.5 ? SNOW : ROCK); }
    T.rect(3700, DECK[1] - 26, 24, 26, SNOW); T.circle(3712, DECK[1] - 26, 12, SNOW);
    // Standing room at the car.
    T.rect(1254, 480, 80, 60, 0); T.rect(3474, 540, 72, 60, 0);
  },
  between(sim) {
    const s = sim.s;
    if (s.turn % 2) return false;
    if (s.map.warn !== undefined) {
      const [x0, x1, dir] = SLOPES[s.map.warn];
      delete s.map.warn;
      for (let x = x0 + 40; x < x1; x += 90) sim.emit('fx', { x: sim.map.X(x), y: at(LAND, x) - 16, n: 14, col: ['#fff', '#e8f0ff', '#c9d8fa'], v: [1, 4], r: [5, 12], shake: 3 });
      sim.emit('fx', { x: sim.map.X((x0 + x1) / 2), y: at(LAND, (x0 + x1) / 2) - 60, n: 1, col: ['#fff'], say: 'AVALANCHE!', shake: 12, sfx: 'boom' });
      for (const h of sim.alive()) {
        // Only those out on the open slope are swept away; caves and roofs protect.
        if (h.x < sim.map.X(x0) || h.x > sim.map.X(x1) || h.y > at(LAND, h.x - sim.map.X(x0) + x0) + 6 || sim.T.ray(h.x, h.y - 16, 0, -1, 300) >= 0) continue;
        sim.hurt(h, 10);
        sim.push(h, dir * 4.2, -3.4);
      }
      return true;
    }
    if (s.round % 3 !== 2) return false;
    s.map.warn = Math.floor(rnd(s) * SLOPES.length);
    const [x0, x1] = SLOPES[s.map.warn];
    sim.emit('fx', { x: sim.map.X((x0 + x1) / 2), y: at(LAND, (x0 + x1) / 2) - 60, n: 8, col: ['#fff'], say: 'Rumble...', shake: 5 });
    return true;
  },
  back(c, view) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Inside the mountains.
    for (const v of CAVES) for (let x = v.f[0][0]; x < v.f[v.f.length - 1][0]; x += 6) {
      const f = at(v.f, x + 3); const top = Math.max(at(LAND, x + 3) + 4, f - v.h - 18);
      if (f + 4 > top) r(x, top, 6.6, f + 6 - top, '#3d4378');
    }
    for (const [cx, f, rw] of HALLS) for (let x = cx - rw; x < cx + rw; x += 6) { const top = hallTop(x + 3) - 8; r(x, top, 6.6, f + 4 - top, '#46518c'); if ((x / 6 | 0) % 9 === 0) poly(c, [[x, f], [x + 8, f - 46], [x + 17, f - 8], [x + 24, f - 30], [x + 30, f]], 'rgba(150,224,255,.5)', null); }
    // The lodge.
    r(2160, 1150, 520, 300, '#e9b577'); r(2160, 1340, 520, 110, '#c99464'); poly(c, [[2120, 1154], [2420, 1014], [2720, 1154]], '#a86f4a', null);
    for (let y = 1162; y < 1450; y += 22) r(2160, y, 520, 2, 'rgba(120,60,30,.18)');
    for (const [x, y] of [[2210, 1260], [2580, 1262], [2540, 1370], [2250, 1155], [2390, 1062]]) { box(c, x, y, 56, 46, 6, '#ffe89a', '#7a4a28', 5); line(c, [[x + 28, y], [x + 28, y + 46]], '#7a4a28', 3); line(c, [[x, y + 23], [x + 56, y + 23]], '#7a4a28', 3); }
    box(c, 2292, 1386, 66, 64, 8, '#8b7a80', '#5a4a52', 4); poly(c, [[2306, 1448], [2312, 1420], [2324, 1434], [2330, 1408], [2344, 1448]], '#ff9a2a', null);
    // Ski jump and station scaffolding.
    for (let x = 3920; x <= 4240; x += 80) { line(c, [[x, x < 4200 ? 870 + (x - 4080) * 0.6 : 888], [x, at(LAND, x) + 8]], '#7a4a3a', 9); line(c, [[x, 930], [x - 70, at(LAND, x - 70) + 6]], '#7a4a3a', 4); }
    line(c, [[1140, 556], [1140, 620]], '#7a4a3a', 10); line(c, [[1240, 556], [1140, 640]], '#7a4a3a', 6); line(c, [[3560, 616], [3660, 700]], '#7a4a3a', 6);
    for (const [x, y] of [[1096, 540], [3636, 600]]) {
      r(x + 6, y - 110, 8, 110, '#6b4a5e'); r(x + 112, y - 110, 8, 110, '#6b4a5e'); r(x + 14, y - 92, 98, 92, 'rgba(90,60,100,.45)');
      poly(c, [[x - 14, y - 108], [x + 63, y - 160], [x + 140, y - 108]], '#c3473a', INK, 3); poly(c, [[x + 24, y - 134], [x + 63, y - 160], [x + 102, y - 134]], '#fff', null);
    }
    // The cable.
    line(c, [[1190, 438], [1290, 442], [3510, 502], [3610, 498]], '#2e2a44', 4);
    line(c, [[1200, 430], [1200, 540]], '#4a4668', 11); line(c, [[3600, 490], [3600, 600]], '#4a4668', 11);
    // Pines and slalom flags on the mountain sides.
    for (const [x, y] of plants(view.sim.T, view.sim.map.X)) if (view.sim.T.solid(view.sim.map.X(x), y + 3)) pine(c, x, y + 4, 0.8 + ((x * 7) % 10) / 22);
    for (let i = 0; i < 12; i++) {
      const x = i < 6 ? 1360 + i * 122 : 2850 + (i - 6) * 122; const y = at(LAND, x);
      line(c, [[x, y + 6], [x, y - 44]], '#3a2e4a', 3); poly(c, [[x, y - 44], [x + 24, y - 37], [x, y - 28]], i % 2 ? '#2f86d6' : '#e8493c', INK, 1.4);
    }
  },
  front(c, view) {
    const s = view.sim.s; const t = view.time;
    if (s.map.warn === undefined) return;
    const [x0, x1] = SLOPES[s.map.warn];
    for (let x = x0 + 60; x < x1; x += 150) {
      const y = at(LAND, x) - 78 + Math.sin(t * 6 + x) * 4;
      poly(c, [[x, y - 20], [x + 19, y + 12], [x - 19, y + 12]], t * 3 % 2 < 1 ? '#ffd23f' : '#ff8a2a', INK, 2.5);
      box(c, x - 2.5, y - 8, 5, 11, 2, INK, null); ell(c, x, y + 7, 2.8, 2.8, INK, null);
      for (let i = 0; i < 4; i++) ell(c, x + Math.sin(t * 9 + i * 2 + x) * 26, at(LAND, x) - 8 - ((t * 40 + i * 13) % 30), 3, 3, 'rgba(255,255,255,.8)', null);
    }
  },
};
