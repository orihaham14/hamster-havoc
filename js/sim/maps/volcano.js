import { rnd, rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1 } from './lib.js';

// Cell colours, from the theme's `mats`.
const BAMBOO = 4; const BASALT = 5; const THATCH = 6; const WOODEN = 7; const OBSIDIAN = 8; const RED = 9; const MAGMA = 10; const JUNGLE = 11;

function at(pts, x) {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < x) i++;
  const [a, b] = pts[i - 1]; const [c, d] = pts[i];
  return b + ((d - b) * (Math.min(c, Math.max(a, x)) - a)) / (c - a);
}
const CONE = [[1120, 1680], [1122, 1500], [1330, 1420], [1500, 1200], [1640, 1185], [1900, 850], [1960, 840], [2140, 525], [2200, 515], [2280, 700], [2320, 700], [2400, 515], [2460, 525], [2640, 840], [2700, 850], [2960, 1185], [3100, 1200], [3270, 1420], [3478, 1500], [3480, 1680]];
const LAND = [[0, 1700], [90, 1530], [170, 1500], [1000, 1500], [1001, 2000], [1119, 2000], ...CONE, [3481, 2000], [3599, 2000], [3600, 1500], [4430, 1500], [4510, 1530], [4600, 1700]];
const TUBES = [
  { h: 60, f: [[1310, 1400], [3290, 1400]] },
  { h: 58, f: [[1650, 1100], [2950, 1100]] },
  { h: 58, f: [[1860, 880], [2740, 880]] },
  { h: 86, f: [[1700, 1400], [1730, 1400], [2030, 1100], [2040, 1100]] },
  { h: 86, f: [[2560, 1100], [2570, 1100], [2870, 1400], [2900, 1400]] },
  { h: 86, f: [[2090, 1100], [2100, 1100], [2320, 880], [2330, 880]] },
];
const HALL = { x: 2300, f: 1480, rw: 300, rh: 200 };
const hallTop = (x) => HALL.f - HALL.rh * Math.sqrt(Math.max(0, 1 - ((x - HALL.x) * (x - HALL.x)) / (HALL.rw * HALL.rw)));
const PLANTS = [60, 130, 560, 620, 960, 1250, 1400, 1560, 1760, 1830, 1930, 2060, 2120, 2480, 2540, 2660, 2790, 2870, 3040, 3200, 3350, 3640, 3980, 4040, 4470, 4540];

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** Stairs whose foot hangs above the floor, so hamsters can walk under them. */
function stairs(T, x0, y0, x1, y1, v) {
  ramp(T, x0, y0 - 36, x1, y1, v, 12);
  T.rect(x1 > x0 ? x0 - 30 : x0, y0 - 42, 30, 12, v);
}
/** A tiki village: a two storey hut, a lookout tower and two bamboo bridges to the mountain. `m` mirrors it. */
function village(T, o, m) {
  const rect = (x, y, w, h, v) => T.rect(Math.min(m(x), m(x + w)), y, w, h, v);
  for (const x of [240, 474]) { rect(x, 1300, 16, 200, BAMBOO); for (const f of [1500, 1390]) rect(x, f - 56, 16, 56, 0); }
  rect(196, 1390, 338, 14, BAMBOO);
  stairs(T, m(316), 1500, m(440), 1396, WOODEN); rect(336, 1390, 92, 14, 0);
  // The thatched roof, and the way up to it from the tower.
  for (let x = 205; x <= 525; x++) { const k = 1 - Math.abs(x - 365) / 160; rect(x, 1298 - 84 * k, 1, 14 + 8 * k, THATCH); }
  ramp(T, m(520), 1296, m(712), 1350, BAMBOO, 12);
  rect(700, 1350, 210, 14, BAMBOO); rect(700, 1200, 214, 14, BAMBOO);
  stairs(T, m(610), 1500, m(770), 1356, WOODEN); rect(668, 1350, 100, 14, 0);
  stairs(T, m(880), 1350, m(736), 1206, WOODEN); rect(748, 1200, 92, 14, 0);
  // Rope bridges: a low one over the lava, a high one to the ledge.
  for (const [a, b, y, sag] of [[990, 1130, 1500, 6], [908, 1504, 1200, 22]]) {
    for (let x = a; x < b; x++) { const u = (x - a) / (b - a); rect(x, y + sag * 4 * u * (1 - u), 1, 13, BAMBOO); }
  }
  // Baskets of peppers and drums to hide behind.
  for (const [x, y] of [[560, 1500], [944, 1500], [262, 1390], [500, 1500]]) if (rnd(o) < 0.8) { rect(x, y - 26, 36, 26, WOODEN); rect(x + 4, y - 32, 28, 6, RED); }
}

const vent = {
  label: 'Ride vent',
  step(sim, g) { if (!sim.T.solid(g.x - 16, g.y + 16) && !sim.T.solid(g.x + 16, g.y + 16)) g.gone = true; },
  use(sim, g, h) {
    h.vx = g.dir * g.vx; h.vy = -g.vy; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir;
    sim.emit('fx', { x: g.x, y: g.y, n: 24, col: ['#ffd23f', '#ff8a2a', '#eee'], v: [1, 4], up: 4, say: 'Hot hot!', sfx: 'boom' });
    return true;
  },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    const on = sim.alive().filter((h) => h.ground && Math.abs(h.x - g.x) < 24 && Math.abs(h.y - g.y) < 16);
    for (const h of on) { vent.use(sim, g, h); h.soft = false; }
    return on.length > 0;
  },
  draw(c, g, view) {
    const t = view.time;
    poly(c, [[-28, 13], [-15, 2], [15, 2], [28, 13]], '#3a2630', INK, 2);
    ell(c, 0, 4, 14, 4, '#ff7a2a', INK, 1.4); ell(c, 0, 4, 8, 2, '#ffe27a', null);
    for (let i = 0; i < 4; i++) { const p = (t * 0.7 + i / 4) % 1; ell(c, Math.sin(i * 2 + t * 2) * 8, 0 - p * 54, 4 + p * 8, 4 + p * 7, `rgba(255,235,220,${0.45 - p * 0.45})`, null); }
    poly(c, [[g.dir * 4 - 5, -10], [g.dir * 4, -20], [g.dir * 4 + 5, -10]], '#ffd23f', INK, 1.2);
  },
};

function chili(c, x, y, k, t) {
  c.save(); c.translate(x, y); c.scale(k, k); c.rotate(Math.sin(t * 1.4 + x) * 0.05);
  line(c, [[0, 2], [0, -26]], '#3f7a2c', 4);
  for (const [dx, dy] of [[-12, -20], [12, -24], [0, -34], [-9, -8], [11, -10]]) ell(c, dx, dy, 10, 6, dy % 4 ? '#5fa83a' : '#4a8f30', '#24441a', 1.4, dx * 0.04);
  for (const [dx, dy, s] of [[-10, -16, 1], [8, -18, -1], [2, -28, 1]]) {
    c.beginPath(); c.moveTo(dx - 4, dy); c.quadraticCurveTo(dx + 8, dy + 4, dx + 7 * s, dy + 20); c.quadraticCurveTo(dx - 6, dy + 12, dx - 4, dy); c.fillStyle = '#ff3b30'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
    line(c, [[dx - 3, dy], [dx - 1, dy - 5]], '#3f7a2c', 2.5);
  }
  c.restore();
}
function palm(c, x, y, k) {
  line(c, [[x, y], [x + 10 * k, y - 60 * k], [x + 4 * k, y - 130 * k]], '#7a5236', 14 * k);
  for (const [dx, dy] of [[-70, 10], [-52, -38], [0, -54], [56, -36], [74, 14]]) {
    c.beginPath(); c.moveTo(x + 4 * k, y - 130 * k); c.quadraticCurveTo(x + dx * k * 0.6, y + (-150 + dy * 0.9) * k, x + dx * k, y + (-125 + dy) * k); c.quadraticCurveTo(x + dx * k * 0.45, y + (-128 + dy * 0.3) * k, x + 4 * k, y - 126 * k); c.fillStyle = dx % 4 ? '#2f7a45' : '#3c9452'; c.fill();
  }
}
function tiki(c, x, y, col) {
  box(c, x - 24, y - 110, 48, 110, 10, col, INK, 3);
  for (const s of [-1, 1]) { poly(c, [[x + s * 4, y - 82], [x + s * 20, y - 90], [x + s * 17, y - 72]], '#ffd23f', INK, 2); ell(c, x + s * 12, y - 80, 3, 3, INK, null); }
  box(c, x - 6, y - 74, 12, 26, 4, '#8a4a2a', INK, 2); box(c, x - 18, y - 40, 36, 20, 4, '#2b1a14', INK, 2);
  for (let i = -14; i < 16; i += 8) poly(c, [[x + i, y - 40], [x + i + 7, y - 40], [x + i + 3.5, y - 32]], '#fff', null);
  poly(c, [[x - 30, y - 108], [x - 16, y - 140], [x - 6, y - 112], [x + 4, y - 148], [x + 12, y - 112], [x + 24, y - 136], [x + 30, y - 108]], '#e8493c', INK, 2);
}
const grounded = new WeakMap();
function plants(T, X) {
  let p = grounded.get(T);
  if (!p) { p = PLANTS.map((x) => { const top = at(LAND, x) - 50; const d = T.ray(X(x), top, 0, 1, 120); return [x, top + d]; }); grounded.set(T, p); }
  return p;
}

export default {
  name: 'Hot Pepper Peak', theme: 'volcano', w: 4600, h: 1800, big: 1, waterStep: 100,
  text: 'The mountain erupts every other round. Vents throw you high, and lava tubes run right through it.',
  colors: {
    sky: ['#2a0c2e', '#ff7a45'], far: ['#6a2038', '#43142a'], soil: ['#5a3540', '#492a36'], top: '#b9654a', top2: '#86403c', water: '#ff5a1f', sun: '#ffd58a', shape: 'peaks',
    mats: {
      4: ['#d9ad45', '#fbe28a', (x) => (x % 26 < 3 ? 0.62 : x % 26 < 9 ? 1.14 : 1)],
      5: ['#6a5a70', '#b3a0b8', (x, y) => (x % 24 < 3 ? 0.6 : x % 24 < 9 ? 1.2 : (y + (x / 24 | 0) * 17) % 46 < 3 ? 0.66 : 1)],
      6: ['#c99234', '#f3cf6a', (x, y) => ((x * 2 + y) % 13 < 4 ? 0.8 : (x - y * 2 + 9000) % 17 < 3 ? 1.18 : 1)],
      7: ['#8a4f2c', '#c98a52', (x, y) => (y % 12 < 2 ? 0.7 : (x + y) % 37 < 3 ? 0.8 : 1)],
      8: ['#2f1d2e', '#75507a', (x, y) => ((x * 3 + y * 2) % 83 < 7 ? 1.5 : 1)],
      9: ['#e0392c', '#ff9d6a'],
      10: ['#ff6a1f', '#ffd23f', (x, y) => ((x + y * 3) % 29 < 8 ? 1.25 : (x * 2 + y) % 41 < 9 ? 0.8 : 1)],
      11: ['#6a4630', '#8edc4a', (x, y) => ((x * 7 + y * 11) % 131 < 12 ? 0.82 : (x * 13 + y * 5) % 173 < 10 ? 1.16 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1f0a2a'); g.addColorStop(0.42, '#8a2446'); g.addColorStop(0.72, '#f2603a'); g.addColorStop(1, '#ffc46a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) ell(c, (i * 331) % w, ((i * 67) % 190) - 10, 60 + ((i * 41) % 80), 18 + (i % 4) * 7, `rgba(40,8,30,${0.16 + (i % 3) * 0.06})`, null);
        for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,200,120,.7)'; c.fillRect((i * 619) % w, h * 0.35 + ((i * 271) % (h * 0.5)), 2, 3); }
        return;
      }
      const base = h * (n === 1 ? 0.78 : 0.88); const col = n === 1 ? '#6a2342' : '#3d1230';
      c.fillStyle = col; c.fillRect(0, base, w, h);
      for (let i = 0; i < 6; i++) {
        const x = i * 250 + n * 130; const r = 150 - ((i * 37) % 60);
        ell(c, x, base + 10, r, r * 0.34, col, null);
        for (let k = 0; k < 2; k++) { const px = x - 30 + k * 66; const py = base - r * 0.22; line(c, [[px, py], [px + 7, py - 38 - k * 12]], col, 6); for (const [dx, dy] of [[-30, 6], [-18, -14], [6, -18], [26, -6], [30, 12]]) line(c, [[px + 7, py - 38 - k * 12], [px + 7 + dx, py - 38 - k * 12 + dy]], col, 5); }
      }
    },
  },
  gear: [
    { kind: 'volcVent', x: 2300, y: 688, dir: 1, vx: 2.4, vy: 10 },
    { kind: 'volcVent', x: 1565, y: 1181, dir: 1, vx: 2.6, vy: 11 }, { kind: 'volcVent', x: 3035, y: 1181, dir: -1, vx: 2.6, vy: 11 },
    { kind: 'volcVent', x: 2195, y: 1468, dir: 1, vx: 0.8, vy: 9 },
  ],
  parts: { volcVent: vent },
  make(T, o) {
    const bump = noise1(o, 46); const deep = noise1(o, 120);
    // The mountain, with an obsidian heart and glowing veins.
    for (let x = 1120; x < 3481; x++) {
      const y = Math.round(at(CONE, x) + (bump(x) - 0.5) * (x > 2180 && x < 2420 ? 0 : 16));
      for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = j > 1560 + deep(x) * 90 ? OBSIDIAN : 1;
      for (const [base, amp] of [[960, 90], [1250, 70], [1610, 60]]) {
        const v = Math.round(base + (deep(x + base) - 0.5) * amp);
        if (v > y + 40) for (let j = v; j < v + 9; j++) T.mask[j * T.w + x] = MAGMA;
      }
    }
    // Jungle islands for the villages.
    for (const [a, b] of [[0, 1001], [3600, 4600]]) for (let x = a; x < b; x++) { const y = Math.round(at(LAND, x)); for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = j > 1600 + deep(x) * 60 ? OBSIDIAN : JUNGLE; }

    // Lava tubes and the magma hall.
    for (let x = HALL.x - HALL.rw; x < HALL.x + HALL.rw; x++) { const top = Math.round(hallTop(x)); T.rect(x, top, 1, HALL.f - top, 0); }
    for (const v of TUBES) {
      const n = noise1(o, 30);
      for (let x = v.f[0][0]; x < v.f[v.f.length - 1][0]; x++) { const y = Math.round(at(v.f, x)); const h = v.h + Math.round(n(x) * 14); T.rect(x, y - h, 1, h, 0); }
    }
    for (let x = HALL.x - HALL.rw + 30; x < HALL.x + HALL.rw - 30; x++) for (let j = HALL.f; j < HALL.f + 14; j++) T.mask[j * T.w + x] = MAGMA;
    // Basalt columns: stepping stones in the hall and ledges on the flanks.
    const column = (x, foot, h) => { T.rect(x, foot - h, 24, h + 6, BASALT); };
    [[2084, 14], [2108, 26], [2132, 16], [2446, 16], [2470, 28], [2494, 14]].forEach(([x, h]) => column(x, HALL.f, h + rint(o, -4, 4)));
    for (const x of [1712, 2850]) [0, 1, 2].forEach((i) => { const h = [26, 52, 30][i] + rint(o, -6, 8); column(x + i * 24, Math.round(at(CONE, x + i * 24 + (x < 2300 ? 2 : 22))) + 10, h); });
    // A broken basalt bridge carries the middle tube across the hall.
    for (const [a, b] of [[2015, 2168], [2222, 2390], [2440, 2585]]) T.rect(a, 1400, b - a, 14, BASALT);
    // Stalactites.
    for (let x = HALL.x - 230; x < HALL.x + 240; x += rint(o, 44, 70)) { const top = Math.round(hallTop(x)); if (T.at(x, top - 5)) { const l = rint(o, 16, 34); for (let j = 0; j < l; j++) T.rect(x - 7 + (j * 7) / l, top - 3 + j, 14 - (j * 14) / l, 1, BASALT); } }

    village(T, o, (x) => x);
    village(T, o, (x) => 4600 - x);
    for (const g of this.gear) T.rect(g.x - 26, g.y - 30, 52, 41, 0);
  },
  between(sim) {
    const s = sim.s;
    if (s.turn % 2) return false;
    if (s.map.aim) {
      sim.emit('fx', { x: sim.map.X(2300), y: 500, n: 40, col: ['#ffd23f', '#ff6a1f', '#5a3a44'], v: [2, 7], up: 5, g: 0.15, r: [5, 14], say: 'KABOOM!', shake: 16, sfx: 'boom' });
      for (const [x, y] of s.map.aim) for (const dx of [-7, 0, 7]) sim.flame(x + dx, Math.max(5, y - 230), dx * 0.05, 1, 3);
      delete s.map.aim;
      return true;
    }
    if (s.round % 2 !== 1) return false;
    s.map.aim = [];
    for (let i = 0; i < 40 && s.map.aim.length < 6; i++) {
      const x = rint(s, 160, sim.T.w - 160);
      const y = sim.T.ray(x, 0, 0, 1, s.water - 20);
      if (y > 0 && s.map.aim.every(([a]) => Math.abs(a - x) > 250)) s.map.aim.push([x, Math.round(y)]);
    }
    sim.emit('fx', { x: sim.map.X(2300), y: 520, n: 14, col: ['#5a3a44', '#8a6a70'], v: [1, 3], up: 3, r: [6, 14], say: 'The mountain grumbles...', shake: 6 });
    return true;
  },
  back(c, view) {
    const t = view.time;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Smoke over the crater, and the glow inside it.
    for (let i = 0; i < 14; i++) { const p = (t * 0.05 + i / 14) % 1; ell(c, 2300 + Math.sin(i * 2.3 + t * 0.3) * 60 * p + p * p * 420, 560 - p * 520, 40 + p * 130, 34 + p * 90, `rgba(70,32,56,${0.55 * (1 - p)})`, null); }
    const q = c.createRadialGradient(2300, 640, 10, 2300, 640, 240); q.addColorStop(0, 'rgba(255,190,60,.85)'); q.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = q; c.fillRect(2060, 400, 480, 480);
    // Inside the mountain.
    for (const v of TUBES) {
      const end = v.f[v.f.length - 1][0]; const low = []; c.beginPath();
      for (let x = v.f[0][0]; x <= end; x += 6) { const f = at(v.f, x); const top = Math.min(f + 6, Math.max(at(CONE, x) + 4, f - v.h - 18)); c.lineTo(x, top); low.push([x, f + 6]); }
      for (const [x, y] of low.reverse()) c.lineTo(x, y); c.fillStyle = '#2a0f1e'; c.fill();
    }
    for (let x = HALL.x - HALL.rw; x < HALL.x + HALL.rw; x += 6) { const top = hallTop(x + 3) - 6; r(x, top, 6.6, HALL.f + 4 - top, '#3c1220'); }
    for (const [x, w] of [[2180, 34], [2410, 22]]) {
      r(x, hallTop(x) - 4, w, HALL.f - hallTop(x) + 4, '#e8541a');
      for (let i = 0; i < 12; i++) r(x + 4 + (i * 11) % (w - 10), hallTop(x) + ((t * 90 + i * 43) % (HALL.f - hallTop(x) - 24)), 5, 22, '#ffd23f');
      ell(c, x + w / 2, HALL.f, w * 1.3, 10, 'rgba(255,200,70,.7)', null);
    }
    // Lava falls and basalt stacks in the chasms.
    for (const x of [1001, 3481]) {
      r(x, 1500, 119, 300, 'rgba(255,90,30,.28)');
      for (let i = 0; i < 4; i++) { const h = 90 + ((i * 53) % 90); box(c, x + 6 + i * 28, 1800 - h, 26, h, 3, '#4a3448', INK, 2); }
      for (let i = 0; i < 9; i++) ell(c, x + 10 + (i * 37) % 100, 1745 - ((t * 40 + i * 31) % 190), 3, 3, '#ffd23f', null);
    }
    // The villages.
    for (const m of [(x) => x, (x) => 4600 - x]) {
      const rr = (x, y, w, h, col) => r(Math.min(m(x), m(x + w)), y, w, h, col);
      rr(248, 1292, 234, 208, '#b9824a'); for (let x = 256; x < 476; x += 22) rr(x, 1292, 4, 208, '#9c6a38');
      poly(c, [[m(236), 1298], [m(365), 1226], [m(494), 1298]], '#8a5a30', null);
      for (const y of [1320, 1424]) box(c, Math.min(m(276), m(328)), y, 52, 40, 20, '#ffd76a', '#6b4020', 5);
      for (const x of [716, 806, 894]) { rr(x, 1200, 12, 300, '#7a5a30'); }
      line(c, [[m(722), 1500], [m(812), 1360], [m(900), 1500]], '#7a5a30', 7); line(c, [[m(722), 1350], [m(812), 1212], [m(900), 1350]], '#7a5a30', 7);
      for (const [a, b, y, sag] of [[908, 1504, 1200, 22], [990, 1130, 1500, 6]]) {
        c.beginPath(); c.moveTo(m(a), y - 46); c.quadraticCurveTo(m((a + b) / 2), y - 46 + sag * 2.6, m(b), y - 46); c.strokeStyle = '#e8c27a'; c.lineWidth = 3; c.stroke();
        for (let x = a; x <= b; x += 74) line(c, [[m(x), y - 46 + sag * 4 * ((x - a) / (b - a)) * (1 - (x - a) / (b - a))], [m(x), y + 14]], '#a8823a', 3);
      }
      palm(c, m(95), 1530, 1.15); palm(c, m(560), 1502, 1.35); palm(c, m(970), 1502, 0.9);
      tiki(c, m(190), 1502, '#b9713d'); tiki(c, m(660), 1502, '#8a5a8a');
      // Torches.
      for (const x of [214, 500, 925]) { line(c, [[m(x), 1500], [m(x), 1446]], '#6b4020', 6); const f = 13 + Math.sin(t * 11 + x) * 4; ell(c, m(x), 1442 - f / 2, 7, f, '#ff8a2a', null); ell(c, m(x), 1444 - f / 3, 3.5, f / 2, '#ffe27a', null); }
    }
    for (const [x, y] of plants(view.sim.T, view.sim.map.X)) if (view.sim.T.solid(view.sim.map.X(x), y + 3)) chili(c, x, y + 3, 1 + ((x * 3) % 7) / 14, t);
  },
  wideFront: true,
  front(c, view) {
    const s = view.sim.s; const t = view.time;
    if (!s.map.aim) return;
    for (const [x, y] of s.map.aim) {
      const k = 1 + Math.sin(t * 7) * 0.12;
      ell(c, x, y - 3, 34 * k, 10 * k, 'rgba(255,60,30,.35)', '#ffd23f', 3);
      const a = y - 62 + Math.sin(t * 6 + x) * 5;
      poly(c, [[x, a - 22], [x + 20, a + 13], [x - 20, a + 13]], t * 3 % 2 < 1 ? '#ffd23f' : '#ff5d3b', INK, 2.5);
      box(c, x - 2.5, a - 9, 5, 12, 2, INK, null); ell(c, x, a + 7.5, 2.8, 2.8, INK, null);
    }
  },
};
