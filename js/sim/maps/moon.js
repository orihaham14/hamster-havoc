import { rnd, rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1 } from './lib.js';

// Cell colours, from the theme's `mats`.
const HULL = 4; const RED = 5; const GLASS = 6; const STEEL = 7; const RIND = 8; const GOLD = 9; const BLUEMOULD = 10; const SOLAR = 11; const CHEESE = 12;

function at(pts, x) {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < x) i++;
  const [a, b] = pts[i - 1]; const [c, d] = pts[i];
  return b + ((d - b) * (Math.min(c, Math.max(a, x)) - a)) / (c - a);
}
const LAND = [[0, 1520], [120, 1300], [640, 1300], [730, 1280], [820, 1355], [960, 1365], [1060, 1270], [1110, 1180], [1280, 950], [1360, 925], [1450, 945], [1600, 1200], [1660, 1300], [3450, 1300], [3530, 1350], [3600, 1300], [3730, 1300], [3830, 1180], [4040, 830], [4110, 800], [4240, 800], [4320, 850], [4470, 1250], [4520, 1330], [4600, 1520]];
const TUBES = [
  { h: 64, f: [[220, 1490], [4420, 1490]] },
  { h: 96, f: [[690, 1290], [710, 1290], [910, 1490], [940, 1490]] },
  { h: 96, f: [[1730, 1300], [1750, 1300], [1940, 1490], [1970, 1490]] },
  { h: 96, f: [[2680, 1490], [2710, 1490], [2900, 1300], [2920, 1300]] },
  { h: 96, f: [[3400, 1490], [3420, 1490], [3610, 1300], [3630, 1300]] },
  { h: 62, f: [[1070, 1130], [1610, 1130]] },
  { h: 62, f: [[3830, 1100], [4460, 1100]] },
  { h: 62, f: [[3930, 950], [4380, 950]] },
  { h: 90, f: [[4090, 1100], [4110, 1100], [4260, 950], [4280, 950]] },
];
// Round holes in the cheese, all sitting on a tunnel floor so that they can be walked into.
const BUBBLES = [[360, 1490, 90], [620, 1490, 60], [1250, 1490, 120], [1530, 1490, 70], [2120, 1490, 80], [2480, 1490, 110], [3060, 1490, 130], [3800, 1490, 90], [4200, 1490, 110], [1350, 1130, 80], [4180, 1100, 70]];
const DOME = { x: 2300, y: 1300, rx: 620, ry: 520 };

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** Stairs whose foot hangs above the floor, so hamsters can walk under them. */
function stairs(T, x0, y0, x1, y1, v) {
  ramp(T, x0, y0 - 36, x1, y1, v, 12);
  T.rect(x1 > x0 ? x0 - 30 : x0, y0 - 42, 30, 12, v);
}

const PAIR = ['#ff5fd2', '#5fe8ff', '#8dff6a'];
/** One end of a portal. Ends with the same `pair` are joined; you keep facing the same way. */
const portal = {
  label: 'Use portal',
  use(sim, g, h) {
    const o = sim.s.gear.find((q) => q.kind === 'moonPortal' && q.pair === g.pair && q.id !== g.id);
    if (!o || !sim.T.fits(o.x, o.y - 1, 11)) { sim.emit('nope', {}); return false; }
    sim.emit('tube', { x: h.x, y: h.y, x2: o.x, y2: o.y - 1 });
    h.x = o.x; h.y = o.y - 1; h.vx = h.vy = 0; h.ground = false; h.tumble = false; h.slide = 0;
    return true;
  },
  draw(c, g, view) {
    const col = PAIR[g.pair]; const t = view.time;
    ell(c, 0, -8, 19, 25, col, INK, 2.4); ell(c, 0, -8, 13, 19, '#170a35', INK, 1.4);
    c.save(); c.translate(0, -8); c.scale(0.68, 1);
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 5 + i * 5, t * (3 - i) + i * 2, t * (3 - i) + i * 2 + 4); c.strokeStyle = col; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
    box(c, -22, 9, 44, 6, 2, '#8d99a3', INK, 1.8);
  },
};
function launch(sim, g, h) {
  h.vx = g.dir * g.vx; h.vy = -g.vy; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir; h.slide = 0;
  sim.emit('fx', { x: g.x, y: g.y + 8, n: 24, col: ['#fff', '#ffd23f', '#ff8a2a'], v: [1, 4], say: '3, 2, 1...', shake: 4, sfx: 'boom' });
}
const pad = {
  label: 'Blast off',
  step(sim, g) { if (!sim.T.solid(g.x - 16, g.y + 16) && !sim.T.solid(g.x + 16, g.y + 16)) g.gone = true; },
  use(sim, g, h) { launch(sim, g, h); return true; },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    const on = sim.alive().filter((h) => h.ground && Math.abs(h.x - g.x) < 24 && Math.abs(h.y - g.y) < 16);
    for (const h of on) launch(sim, g, h);
    return on.length > 0;
  },
  draw(c, g, view) {
    box(c, -28, 7, 56, 9, 4, '#e9eef2', INK, 2);
    for (let i = -20; i < 24; i += 14) poly(c, [[i - 4, 9], [i + 3, 9], [i - 1, 14], [i - 8, 14]], '#ffb21f', null);
    c.save(); c.scale(g.dir, 1); const b = (view.time * 26) % 20; c.globalAlpha = 1 - b / 24;
    line(c, [[-7 + b * 0.6, -6 - b], [3 + b * 0.6, -11 - b], [1 + b * 0.6, 0 - b]], '#8dff6a', 4); c.restore();
  },
};

function earth(c, x, y, r) {
  const q = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.5); q.addColorStop(0, 'rgba(110,190,255,.55)'); q.addColorStop(1, 'rgba(110,190,255,0)'); c.fillStyle = q; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  ell(c, x, y, r, r, '#2a7fe0', null);
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  for (const [dx, dy, a, b] of [[-0.45, -0.3, 0.42, 0.3], [-0.2, 0.3, 0.2, 0.36], [0.45, -0.15, 0.34, 0.5], [0.3, 0.55, 0.3, 0.18]]) ell(c, x + dx * r, y + dy * r, a * r, b * r, '#4fc06a', null, 1, dx);
  for (const [dx, dy, a] of [[-0.3, -0.6, 0.45], [0.2, 0.1, 0.55], [-0.5, 0.55, 0.3]]) ell(c, x + dx * r, y + dy * r, a * r, a * r * 0.2, 'rgba(255,255,255,.75)', null);
  ell(c, x + r * 0.55, y + r * 0.35, r * 1.1, r * 1.1, 'rgba(5,8,40,.38)', null);
  c.restore();
}

export default {
  name: 'Cheese Moon Base', theme: 'moon', w: 4600, h: 1700, big: 1, waterStep: 90, gravity: 0.09,
  text: 'Low gravity! Portals join far places, launch pads throw you into space, and the cheese is full of holes.',
  colors: {
    sky: ['#05071c', '#2a1f5c'], far: ['#3c3478', '#292358'], soil: ['#ffcb3d', '#f0a81f'], top: '#fff0a0', top2: '#e8a21a', water: '#7b2fb5', sun: '#8fd0ff', shape: 'stars',
    mats: {
      4: ['#e6ecf2', '#ffffff', (x, y) => (y % 40 < 2 || x % 56 < 2 ? 0.8 : (x % 56 - 8) * (x % 56 - 8) + (y % 40 - 8) * (y % 40 - 8) < 8 ? 0.7 : 1)],
      5: ['#e8493c', '#ff9d8a'],
      6: ['#8fe0ee', '#e9ffff', (x, y) => ((x + y) % 80 < 8 ? 1.3 : x % 74 < 3 || y % 74 < 3 ? 0.72 : 1)],
      7: ['#7d889c', '#d3dcea', (x, y) => ((x + y) % 16 < 3 ? 0.84 : 1)],
      8: ['#d9822b', '#ffc25e', (x, y) => ((x * 5 + y * 3) % 67 < 9 ? 0.82 : 1)],
      9: ['#d8a42c', '#ffe27a', (x, y) => ((x * 3 + y * 7) % 29 < 7 ? 1.25 : (x * 5 - y + 9000) % 23 < 5 ? 0.78 : 1)],
      10: ['#d8d3a2', '#fffbd0', (x, y) => { const a = x % 34 - 17; const b = y % 30 - 15; return a * a + b * b < 50 ? 0.55 : 1; }],
      11: ['#26478f', '#8fb4ff', (x, y) => (x % 18 < 2 || y % 12 < 2 ? 1.7 : 1)],
      12: ['#fcc53a', '#fff3a6', (x, y) => {
        // Dimples and little holes, as in a proper cheese.
        const i = x / 84 | 0; const j = y / 66 | 0; const k = (i * 37 + j * 61) % 17;
        const a = x % 84 - 30 - k; const b = y % 66 - 22 - (k % 9); const d = a * a + b * b; const r = 5 + (k % 7) * 2;
        return d < r * r ? (b < -r * 0.35 ? 0.66 : 0.8) : d < (r + 3) * (r + 3) && b > 0 ? 1.14 : 1;
      }],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#03041a'); g.addColorStop(0.7, '#1d1650'); g.addColorStop(1, '#4a2a78'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (const [x, y, r, col] of [[260, 220, 260, '150,60,200'], [640, 120, 200, '40,110,200'], [1060, 420, 280, '190,60,140']]) { const q = c.createRadialGradient(x, y, 10, x, y, r); q.addColorStop(0, `rgba(${col},.28)`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
        for (let i = 0; i < 380; i++) { c.fillStyle = `rgba(255,${235 + (i % 3) * 10},${200 + (i % 5) * 13},${0.3 + (i % 7) / 10})`; const s = i % 23 ? 1 + (i % 4 === 0) : 3; c.fillRect((i * 733) % w, (i * 389 + i * i) % h, s, s); }
        earth(c, w * 0.78, h * 0.25, 105);
        ell(c, w * 0.16, h * 0.16, 26, 26, '#e0705a', null); ell(c, w * 0.16, h * 0.16, 48, 9, null, '#ffcf9a', 4, -0.3);
        return;
      }
      const base = h * (n === 1 ? 0.72 : 0.83); const col = n === 1 ? '#57468a' : '#382c66'; const dark = n === 1 ? '#453674' : '#2a2052';
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) c.lineTo(x, base + Math.sin(x * 0.008 + n * 2) * 40 + Math.sin(x * 0.023 + n) * 14);
      c.lineTo(w, h); c.fill();
      for (let i = 0; i < 16; i++) ell(c, (i * 211 + n * 90) % w, base + 62 + ((i * 47) % 90), 22 + ((i * 31) % 30), 9 + ((i * 13) % 9), dark, null);
    },
  },
  gear: [
    { kind: 'moonPortal', x: 270, y: 1478, pair: 0 }, { kind: 'moonPortal', x: 2300, y: 928, pair: 0 },
    { kind: 'moonPortal', x: 510, y: 928, pair: 1 }, { kind: 'moonPortal', x: 4175, y: 788, pair: 1 },
    { kind: 'moonPortal', x: 2320, y: 1478, pair: 2 }, { kind: 'moonPortal', x: 3300, y: 938, pair: 2 },
    { kind: 'moonPad', x: 600, y: 1288, dir: 1, vx: 3.6, vy: 7.5 }, { kind: 'moonPad', x: 3690, y: 1288, dir: 1, vx: 2.4, vy: 10 },
  ],
  parts: { moonPortal: portal, moonPad: pad },
  make(T, o) {
    const bump = noise1(o, 70); const rind = noise1(o, 150);
    for (let x = 0; x < T.w; x++) {
      const flat = (x > 1660 && x < 3450) || (x > 130 && x < 640) || Math.abs(x - 3690) < 60;
      const y = Math.round(at(LAND, x) + (flat ? 0 : (bump(x) - 0.5) * 22));
      for (let j = y; j < T.h; j++) T.mask[j * T.w + x] = j > 1545 + rind(x) * 50 ? RIND : CHEESE;
    }
    for (const [x, f, r] of BUBBLES) { const rr = r + rint(o, -8, 8); for (let a = -rr; a <= rr; a++) { const hh = Math.round(Math.sqrt(rr * rr - a * a) * 0.95); T.rect(x + a, f - hh, 1, hh, 0); } }
    for (const v of TUBES) {
      const n = noise1(o, 40);
      for (let x = v.f[0][0]; x < v.f[v.f.length - 1][0]; x++) { const y = Math.round(at(v.f, x)); const h = v.h + Math.round(n(x) * 14); T.rect(x, y - h, 1, h, 0); }
    }
    // Blue mould in the deep holes, and crater rocks to hide behind.
    for (const [x, f] of [[1250, 1490], [3060, 1490], [4200, 1490], [2480, 1490]]) { for (let j = f; j < f + 12; j++) for (let i = x - 70; i < x + 70; i++) if (T.at(i, j)) T.mask[j * T.w + i] = BLUEMOULD; T.circle(x + rint(o, -40, 40), f + 2, rint(o, 14, 22), BLUEMOULD); }
    for (const x of [890, 1030, 3530, 4400]) T.circle(x + rint(o, -20, 20), at(LAND, x) + 6, rint(o, 18, 30), rnd(o) < 0.5 ? BLUEMOULD : RIND);

    // The rocket: four decks to climb, and a nose to stand on.
    for (const x of [320, 544]) { T.rect(x, 830, 16, 470, HULL); for (const f of [1300, 1180, 1060, 940]) T.rect(x, f - 62, 16, 62, 0); }
    for (const y of [1180, 1060, 940, 830]) T.rect(320, y, 240, 12, STEEL);
    for (const y of [1180, 940]) { T.rect(286, y, 34, 12, RED); T.rect(560, y, 34, 12, RED); }
    stairs(T, 390, 1300, 484, 1186, STEEL); T.rect(388, 1180, 88, 12, 0);
    stairs(T, 474, 1180, 384, 1066, STEEL); T.rect(392, 1060, 88, 12, 0);
    stairs(T, 390, 1060, 484, 946, STEEL); T.rect(388, 940, 88, 12, 0);
    ramp(T, 326, 834, 440, 704, RED, 18); ramp(T, 440, 704, 554, 834, RED, 18);
    T.rect(384, 830, 64, 12, 0); // a hatch into the nose

    // The glass dome, its floors and the two airlocks.
    for (let x = -DOME.rx; x <= DOME.rx; x++) {
      const out = Math.round(DOME.ry * Math.sqrt(1 - (x * x) / (DOME.rx * DOME.rx)));
      const k = DOME.rx - 16; const inn = Math.abs(x) < k ? Math.round((DOME.ry - 16) * Math.sqrt(1 - (x * x) / (k * k))) : 0;
      T.rect(DOME.x + x, DOME.y - out, 1, out - inn, GLASS);
    }
    for (const x of [1630, 2850]) {
      T.rect(x, 1200, 120, 100, 0);
      T.rect(x, 1198, 120, 18, STEEL);
      for (const w of [x, x + 106]) T.rect(w, 1216, 14, 20, STEEL);
    }
    T.rect(1850, 1180, 900, 14, HULL); T.rect(1990, 1060, 640, 14, HULL); T.rect(2090, 940, 430, 14, HULL);
    stairs(T, 1840, 1300, 1990, 1186, STEEL); T.rect(1894, 1180, 90, 14, 0);
    stairs(T, 2560, 1180, 2420, 1066, STEEL); T.rect(2428, 1060, 90, 14, 0);
    stairs(T, 2090, 1060, 2250, 946, STEEL); T.rect(2154, 940, 90, 14, 0);
    // A hatch in the roof.
    T.rect(2310, 770, 100, 40, 0); stairs(T, 2470, 940, 2320, 790, STEEL); T.rect(2364, 940, 90, 14, 0);
    // Lab benches and crates of cheese.
    for (const [x, y] of [[2150, 1300], [2560, 1300], [2250, 1180], [2120, 1180]]) if (rnd(o) < 0.8) { T.rect(x, y - 30, 56, 8, GOLD); T.rect(x + 4, y - 22, 8, 22, STEEL); T.rect(x + 44, y - 22, 8, 22, STEEL); }
    T.rect(2680, 1152, 40, 28, BLUEMOULD); T.rect(2030, 1034, 36, 26, GOLD);

    // The rover.
    T.circle(3012, 1283, 17, STEEL); T.circle(3100, 1283, 17, STEEL);
    T.rect(2992, 1250, 130, 16, GOLD); T.rect(3104, 1200, 12, 50, HULL); T.rect(3060, 1190, 62, 12, HULL);

    // The dish on its tower.
    T.rect(3180, 1180, 240, 12, STEEL); T.rect(3150, 1060, 400, 12, STEEL);
    stairs(T, 3190, 1300, 3320, 1186, STEEL); T.rect(3224, 1180, 90, 12, 0);
    stairs(T, 3380, 1180, 3240, 1066, STEEL); T.rect(3248, 1060, 90, 12, 0);
    stairs(T, 3530, 1060, 3424, 878, STEEL);
    for (let x = -126; x <= 126; x++) T.rect(3300 + x, Math.round(952 - (x * x * 84) / 15876), 1, 16, HULL);
    // Solar panels.
    for (const x of [1680, 4520]) { const y = x === 1680 ? 1090 : 1200; T.rect(x - 70, y, 130, 12, SOLAR); }

    for (const g of this.gear) T.rect(g.x - 26, g.y - 30, 52, 41, 0);
  },
  back(c, view) {
    const t = view.time;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Inside the cheese.
    for (const v of TUBES) {
      const end = v.f[v.f.length - 1][0]; const low = []; c.beginPath();
      for (let x = v.f[0][0]; x <= end; x += 6) { const f = at(v.f, x); const top = Math.min(f + 6, Math.max(at(LAND, x) + 6, f - v.h - 18)); c.lineTo(x, top); low.push([x, f + 6]); }
      for (const [x, y] of low.reverse()) c.lineTo(x, y); c.fillStyle = '#a8620f'; c.fill();
    }
    for (const [x, f, rad] of BUBBLES) { c.beginPath(); c.arc(x, f, rad + 6, Math.PI, 0); c.fillStyle = '#a8620f'; c.fill(); ell(c, x + rad * 0.3, f - rad * 0.45, rad * 0.22, rad * 0.18, '#874a0c', null); ell(c, x - rad * 0.4, f - rad * 0.25, rad * 0.14, rad * 0.12, '#874a0c', null); }
    // Behind the glass.
    c.beginPath(); c.ellipse(DOME.x, DOME.y, DOME.rx - 8, DOME.ry - 8, 0, Math.PI, 0); c.fillStyle = 'rgba(70,110,170,.55)'; c.fill();
    c.save(); c.beginPath(); c.ellipse(DOME.x, DOME.y, DOME.rx - 8, DOME.ry - 8, 0, Math.PI, 0); c.clip();
    r(1680, 1180, 1240, 120, '#5a6a9a'); r(1850, 1060, 900, 120, '#647aa8'); r(1990, 940, 640, 120, '#6f8ab6');
    for (const [x, y] of [[2040, 1220], [2260, 1220], [2480, 1220], [2700, 1220], [2080, 1100], [2300, 1100], [2520, 1100], [2180, 978], [2400, 978]]) {
      box(c, x, y, 62, 42, 8, '#1b2a4a', '#c5d4ea', 4);
      for (let i = 0; i < 4; i++) r(x + 8 + i * 13, y + 34 - ((i * 11 + (t * 8 | 0) * 7 + x) % 24), 8, 4, i % 2 ? '#8dff6a' : '#5fe8ff');
      ell(c, x + 76, y + 6, 4, 4, (t * 2 + x) % 2 < 1 ? '#ff5d5d' : '#5fe8ff', null);
    }
    // Hydroponic cheese plants.
    for (const x of [1780, 1810, 2760, 2800]) { box(c, x - 14, 1272, 28, 28, 4, '#c3cede', INK, 2); line(c, [[x, 1272], [x, 1236]], '#3f9a4c', 4); for (const s of [-1, 1]) ell(c, x + s * 11, 1248, 11, 6, '#5fd36a', INK, 1.3, s * 0.5); ell(c, x, 1232, 9, 8, '#ffd23f', INK, 1.3); }
    c.restore();
    for (const k of [0.45, 0.75]) { c.beginPath(); c.ellipse(DOME.x, DOME.y, (DOME.rx - 8) * k, DOME.ry - 8, 0, Math.PI, 0); c.strokeStyle = 'rgba(210,240,255,.28)'; c.lineWidth = 5; c.stroke(); }
    for (const x of [1630, 2850]) { r(x + 14, 1216, 92, 84, '#3f4964'); for (let i = 0; i < 6; i++) poly(c, [[x + 14 + i * 16, 1216], [x + 22 + i * 16, 1216], [x + 14 + i * 16, 1230]], '#ffd23f', null); ell(c, x + 60, 1246, 9, 9, t % 2 < 1 ? '#8dff6a' : '#2c6a30', INK, 2); }
    // The rocket behind its decks.
    r(330, 838, 220, 462, '#8a94b4'); poly(c, [[330, 840], [440, 712], [550, 840]], '#b83a34', null);
    for (const y of [880, 1000, 1120, 1230]) { ell(c, 500 - ((y / 120 | 0) % 2) * 116, y, 22, 22, '#9be8ff', '#e6ecf2', 6); }
    for (const s of [-1, 1]) { const x = 440 + s * 118; poly(c, [[x, 1150], [x + s * 90, 1302], [x, 1262]], '#e8493c', INK, 3); }
    line(c, [[440, 704], [440, 640]], '#c5d4ea', 5); ell(c, 440, 636, 7, 7, t % 1.4 < 0.7 ? '#ff5d5d' : '#7a2a3a', INK, 2);
    // The dish tower and its antenna.
    for (const [a, b] of [[3190, 3240], [3410, 3360]]) line(c, [[a, 1300], [b, 952]], '#77819c', 9);
    for (let y = 1000; y < 1290; y += 60) line(c, [[3236, y], [3364, y + 44]], '#5c6580', 4);
    line(c, [[3540, 1066], [3540, 1300]], '#77819c', 9);
    line(c, [[3300, 946], [3300, 790]], '#c5d4ea', 6); ell(c, 3300, 786, 11, 11, '#ffd23f', INK, 2);
    for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; c.beginPath(); c.arc(3300, 786, 18 + p * 70, -2.4, -0.7); c.strokeStyle = `rgba(143,255,230,${0.8 - p * 0.8})`; c.lineWidth = 4; c.stroke(); }
    // Posts under the panels, a flag, and the rover's eye.
    for (const [x, y] of [[1680, 1090], [4520, 1200]]) line(c, [[x, y + 6], [x, at(LAND, x) + 20]], '#77819c', 8);
    line(c, [[1365, 930], [1365, 830]], '#e6ecf2', 5); poly(c, [[1365, 832], [1432, 846 + Math.sin(t * 3) * 4], [1365, 872]], '#ffd23f', INK, 2); ell(c, 1388, 850, 7, 6, '#e8a21a', null);
    line(c, [[3010, 1250], [3010, 1196]], '#c5d4ea', 5); box(c, 2994, 1180, 34, 22, 7, '#e6ecf2', INK, 2); ell(c, 3018, 1191, 6, 6, '#5fe8ff', INK, 1.6);
  },
  front(c) {
    // Wheels on the rover.
    for (const x of [3012, 3100]) { ell(c, x, 1283, 17, 17, null, INK, 4); ell(c, x, 1283, 6, 6, '#c5d4ea', INK, 2); }
  },
};
