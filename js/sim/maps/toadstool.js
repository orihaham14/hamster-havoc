import { rnd, rint, len } from '../core.js';
import { noise1, ground, ramp as smooth } from './lib.js';
import { BOUNCE } from '../terrain.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Cell colours, from `colors.mats`.
const STALK = 4; const RED = 5; const PURPLE = 6; const TEAL = 7; const BARK = 8; const INNER = 9; const VINE = 10; const PLASTER = 11; const PINK = 12; const STONE = 13; const GLOW = 14; const MOSS = 15; const DIRT = 16; const DECK = 17;

/** The forest floor: [x, height]. */
const LAND = [[0, 1560], [1100, 1560], [1250, 1540], [1400, 1560], [2900, 1560], [3050, 1540], [3200, 1560], [4600, 1560]];
function floor(x) {
  let i = 0;
  while (i < LAND.length - 2 && x > LAND[i + 1][0]) i++;
  const [a, y] = LAND[i]; const [b, z] = LAND[i + 1];
  return y + (z - y) * smooth(x, a, b);
}
const STREAM = [2175, 2425];
const ROOTS = [
  [[545, 1535], [700, 1655], [950, 1668], [1250, 1645], [1550, 1668], [1900, 1655], [2050, 1535]],
  [[2540, 1535], [2680, 1655], [2950, 1645], [3250, 1668], [3550, 1648], [3750, 1660], [3880, 1535]],
];
/** Giant mushrooms: [middle, underside of the cap, half width, cap height, colour, foot]. */
const SHROOMS = [
  [720, 1420, 100, 46, RED], [1090, 1250, 120, 50, PURPLE], [1460, 1080, 115, 48, TEAL], [1810, 910, 120, 50, RED],
  [1960, 1330, 100, 42, TEAL], [820, 640, 130, 48, TEAL],
  [2300, 720, 160, 58, PURPLE], [1900, 520, 105, 40, RED], [2610, 520, 120, 44, TEAL],
  [3280, 1350, 120, 46, PURPLE], [3680, 1130, 140, 52, RED], [3420, 780, 130, 46, TEAL], [3790, 600, 110, 44, PURPLE],
];
/** Hollow trunks: [left wall, floors inside, sides of the right and left walls that have doors]. */
const TRUNKS = [
  { x: 90, top: 420, floors: [1380, 1190, 1000, 800, 600, 420], right: [1560, 1000, 600], left: [] },
  { x: 3950, top: 380, floors: [1380, 1190, 1000, 790, 590, 380], right: [1560], left: [1560, 1000, 590] },
];
const HOUSES = [[2900, 1140], [2995, 940], [2880, 740]];

function stroke(T, x0, y0, x1, y1, r, v) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / (n || 1), y0 + ((y1 - y0) * i) / (n || 1), r, v);
}
/** A vine or plank whose top runs from one point to the other. */
const link = (T, x0, y0, x1, y1, v = VINE) => {
  stroke(T, x0, y0 + 6, x1, y1 + 6, 6, v);
  doors(T, x0, x1, (x) => y0 + ((x - x0) * (y1 - y0)) / (x1 - x0) - 4);
};
/** A ramp from the floor at y0 up to the floor at y1. Its foot hangs just above the lower floor. */
function climb(T, x0, y0, x1, y1, v = VINE) {
  const y = y0 - 38;
  link(T, x0, y, x1, y1, v);
  T.rect(x1 > x0 ? x0 - 34 : x0, y, 34, 12, v);
}
/** Cuts a doorway through any stalk that stands in the way of a walkway with surface y = f(x). */
function doors(T, x0, x1, f) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
    const top = Math.round(f(x));
    for (let y = top - 50; y < top; y++) if (T.at(x, y) === STALK) T.rect(x, y, 1, 1, 0);
  }
}
/** A mushroom cap with a springy skin. */
function cap(T, x, base, r, high, col) {
  for (let i = -r; i <= r; i++) {
    const q = 1 - (i * i) / (r * r);
    const y0 = Math.round(base - 14 - high * q); const y1 = Math.round(base + 5 - 14 * q);
    T.rect(x + i, y0, 1, y1 - y0, col); T.rect(x + i, y0, 1, 8, BOUNCE);
  }
  for (let i = -2; i <= 2; i++) T.circle(x + i * Math.floor(r * 0.36), base - 16 - Math.floor(high * 0.4) + (i & 1) * 6, 7 + (i & 1) * 3, GLOW);
}

/** A ring of little toadstools. Two with the same `pair` are joined by magic. */
const fairyring = {
  label: 'Step into ring',
  use(sim, g, h) {
    const o = sim.s.gear.find((q) => q.kind === 'fairyring' && q.pair === g.pair && q.id !== g.id);
    if (!o || !sim.T.fits(o.x, o.y - 2, 11)) { sim.emit('nope', {}); return false; }
    sim.emit('tube', { x: h.x, y: h.y, x2: o.x, y2: o.y - 2 });
    h.x = o.x; h.y = o.y - 2; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
    return true;
  },
  draw(c, g, view) {
    const col = ['#7ef0ff', '#ffb0f0', '#c8ff7e'][g.pair % 3]; const t = view.time;
    ell(c, 0, 10, 30, 7, null, col, 2.5);
    for (const [x, y, k] of [[-28, 9, 1], [-18, 14, 0.8], [27, 9, 1], [18, 14, 0.8], [-12, 5, 0.6], [12, 5, 0.6]]) {
      box(c, x - 2 * k, y - 7 * k, 4 * k, 8 * k, 1, '#fff3dc', INK, 1);
      c.beginPath(); c.ellipse(x, y - 7 * k, 6 * k, 5 * k, 0, Math.PI, 0); c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
    }
    for (let i = 0; i < 5; i++) { const k = (t * 0.6 + i * 0.2) % 1; ell(c, Math.sin(t * 2 + i * 2.5) * 18, 8 - k * 38, 2 * (1 - k) + 0.6, 2 * (1 - k) + 0.6, col, null); }
  },
};
/** A puffball. It bursts after every round and nudges whoever is near. */
const puffball = {
  step(sim, g) {
    if (!sim.T.solid(g.x - 9, g.y + 13) && !sim.T.solid(g.x + 9, g.y + 13)) { g.gone = true; sim.emit('tick', { x: g.x, y: g.y }); }
  },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    g.at = sim.s.tick;
    let any = false;
    for (const h of sim.alive()) {
      if (len(h.x - g.x, h.y - g.y) > 100) continue;
      sim.push(h, h.x < g.x ? -2.4 : 2.4, -3.6); h.soft = true; any = true;
    }
    sim.emit('fx', { x: g.x, y: g.y - 10, n: 26, col: ['#f4e6ff', '#d9b6ff', '#ffffff'], v: [1, 3.5], up: 0.6, r: [4, 10], sfx: 'poof', say: 'Poof!' });
    return any;
  },
  draw(c, g, view) {
    const age = g.at === undefined ? 999 : view.sim.s.tick - g.at;
    const k = age < 50 ? 0.55 : age < 140 ? 0.55 + (age - 50) / 200 : 1 + Math.sin(view.time * 2.4 + g.x) * 0.04;
    ell(c, 0, 11 - 14 * k, 17 * k, 14 * k, '#e8d4ff', INK, 2);
    for (const [x, y] of [[-8, -4], [5, -8], [8, 4], [-3, 5]]) ell(c, x * k, 11 - 14 * k + y * k, 2.6 * k, 2.6 * k, '#b98cf0', null);
  },
};

export default {
  name: 'Toadstool Forest', theme: 'forest', w: 4600, h: 1800, big: 1, waterStep: 90,
  text: 'Caps bounce you, fairy rings whisk you away, and puffballs burst after every round.',
  parts: { fairyring, puffball },
  gear: [
    { kind: 'fairyring', x: 1250, y: 1529, pair: 0 }, { kind: 'fairyring', x: 4180, y: 369, pair: 0 },
    { kind: 'fairyring', x: 3060, y: 1529, pair: 1 }, { kind: 'fairyring', x: 300, y: 409, pair: 1 },
    { kind: 'fairyring', x: 1550, y: 1674, pair: 2 }, { kind: 'fairyring', x: 2690, y: 729, pair: 2 },
    { kind: 'puffball', x: 900, y: 1549 }, { kind: 'puffball', x: 1830, y: 1549 }, { kind: 'puffball', x: 2825, y: 1129 }, { kind: 'puffball', x: 3560, y: 1549 },
  ],
  colors: {
    sky: ['#0b1030', '#1f3b5c'], far: ['#1b4050', '#142f3d'], soil: ['#4a3350', '#3b2742'], top: '#3fbf8f', top2: '#1f7a6a', water: '#2a9fc0', sun: '#f3ffd0', shape: 'hills',
    mats: {
      4: ['#efe0c4', '#fff7e4', (x) => (x % 17 < 3 ? 0.9 : 1)],
      5: ['#d8434f', '#ff8a8a'], 6: ['#8a4fd0', '#c495ff'], 7: ['#1f9c98', '#63e0d0'],
      8: ['#5f3f34', '#8d6450', (x, y) => ((x + Math.sin(y * 0.05) * 8 + 800) % 21 < 5 ? 0.76 : 1)],
      9: ['#a8794f', '#d3a472', (x, y) => ((x * 3 + y) % 53 < 5 ? 0.85 : 1)],
      10: ['#3f8f4a', '#8ae07a', (x, y) => ((x + y) % 18 < 4 ? 0.82 : 1)],
      11: ['#b9a6dc', '#e8dcff'],
      12: ['#e86aa8', '#ffb3d6', (x, y) => (y % 12 < 2 || (x + (Math.floor(y / 12) % 2) * 9) % 18 < 2 ? 0.8 : 1)],
      13: ['#6c7488', '#a9b4c8', (x, y) => ((x * 13 + y * 7) % 67 < 7 ? 0.84 : 1)],
      14: ['#ffe98a', '#fffbd0'],
      15: ['#2f8f68', '#7fe0a8', (x, y) => ((x * 5 + y * 3) % 29 < 4 ? 1.18 : 1)],
      16: ['#5a3c46', '#7a5560', (x, y) => ((x * 11 + y * 17) % 71 < 7 ? 1.25 : 1)],
      17: ['#b07c52', '#e6b57e', (x) => (x % 26 < 2 ? 0.7 : 1)],
      21: ['#ff77c8', '#ffd2f0', (x, y) => ((x + y) % 24 < 8 ? 1.15 : 1)],
    },
    paint(c, n, w, h) {
      const blob = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0d2b'); g.addColorStop(0.6, '#1d2c55'); g.addColorStop(1, '#2a6470'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 130; i++) blob(((i * 733) % 1280) * w / 1280, ((i * 389) % 500) * h / 720, 1 + (i % 3) * 0.5, 1 + (i % 3) * 0.5, `rgba(255,255,255,${0.3 + (i % 6) / 10})`);
        blob(w * 0.2, h * 0.2, h * 0.14, h * 0.14, 'rgba(235,250,210,.14)'); blob(w * 0.2, h * 0.2, h * 0.08, h * 0.08, '#eefbd0'); blob(w * 0.22, h * 0.18, h * 0.07, h * 0.07, '#141b3f');
      } else {
        const col = n === 1 ? '#173a4c' : '#102b37';
        for (let i = 0; i < 11; i++) {
          const x = ((i * 0.097 + n * 0.031) % 1) * w; const top = h * (0.34 + ((i * 7 + n * 3) % 9) * 0.035 + n * 0.12);
          c.fillStyle = col; c.fillRect(x - w * 0.008, top, w * 0.016, h);
          c.beginPath(); c.ellipse(x, top, w * (0.03 + (i % 3) * 0.012), h * (0.07 + (i % 2) * 0.03), 0, Math.PI, 0); c.fill();
          for (let k = 0; k < 4; k++) blob(x + (k - 1.5) * w * 0.012, top - h * 0.025 - (k % 2) * h * 0.012, 3, 3, n === 1 ? '#3a8f8f' : '#2b6f76');
        }
        c.fillStyle = col; c.fillRect(0, h * (0.78 + n * 0.06), w, h);
      }
    },
  },
  make(T, o) {
    const a = noise1(o, 55);
    ground(T, (x) => floor(x) + a(x) * 6 - 3);
    // The stream, with stepping stones and an arched root over it.
    T.rect(STREAM[0], 1480, STREAM[1] - STREAM[0], 320, 0);
    for (let i = -140; i <= 140; i++) { const y = Math.round(1494 + (i * i) / 300); T.rect(2300 + i, y, 1, 16, BARK); }
    const arch = (x) => 1494 + ((x - 2300) * (x - 2300)) / 300;

    // Mushroom stalks reach down to the ground, each with a door through its foot.
    for (const [x, base, r, high, col] of SHROOMS) {
      const w = Math.floor(r * 0.28);
      const foot = x > STREAM[0] && x < STREAM[1] ? 1800 : 1580;
      T.rect(x - w / 2, base - 8, w, foot - base + 8, STALK);
    }
    for (const [x, base, r, high, col] of SHROOMS) {
      const w = Math.floor(r * 0.28);
      const foot = x > STREAM[0] && x < STREAM[1] ? 1800 : 1580;
      cap(T, x, base, r, high, col);
      // Another mushroom's stalk may run through this cap: walk through it.
      doors(T, x - r, x + r, (i) => base - 12 - high * (1 - ((i - x) * (i - x)) / (r * r)));
      if (foot > 1700) doors(T, x - w, x + w, arch);
      if (foot < 1700) { T.rect(x - w / 2 - 2, 1496, w + 4, floor(x) - 1493, 0); T.rect(x - w / 2 - 5, 1486, w + 10, 10, col); }
    }

    // Hollow trunks: floors inside, joined by ramps that swap sides.
    for (const tr of TRUNKS) {
      const l = tr.x; const r = l + 420;
      T.rect(l, tr.top - 40, 40, 1620 - tr.top, BARK); T.rect(r, tr.top - 40, 40, 1620 - tr.top, BARK);
      T.rect(l + 40, 1490, 380, 70, 0);
      let below = 1560;
      tr.floors.forEach((y, i) => {
        T.rect(l + 40, y, 380, 16, INNER);
        const right = i % 2 === 1;
        if (right) { T.rect(l + 140, y, 90, 16, 0); climb(T, l + 310, below, l + 140, y, INNER); } else { T.rect(l + 210, y, 90, 16, 0); climb(T, l + 120, below, l + 300, y, INNER); }
        below = y;
      });
      for (const [x, doors] of [[l, tr.left], [r, tr.right]]) for (const y of doors) T.rect(x, y - 62, 40, 62, 0);
    }
    for (const [x, y] of [[90, 1560], [510, 1560], [3950, 1560], [4370, 1560]]) T.rect(x - 45, y - 62, 130, 62, 0);

    // Vines and root bridges. They meet each cap at its rim, so nothing blocks the way across.
    climb(T, 950, 1560, 822, 1406);
    climb(T, 1740, 1560, 1862, 1316);
    link(T, 820, 1406, 972, 1236);
    link(T, 1208, 1236, 1347, 1066);
    link(T, 1573, 1066, 1692, 896);
    link(T, 1928, 896, 2142, 706);
    link(T, 510, 1000, 972, 1236, BARK);
    link(T, 510, 600, 692, 626, BARK);
    link(T, 1347, 1066, 948, 626);
    link(T, 2142, 706, 2003, 506);
    link(T, 2003, 506, 2492, 506, BARK);

    // The fairy village: three decks on stilts, with little houses.
    for (const [x0, x1, y] of [[2540, 3130, 1140], [2630, 3130, 940], [2640, 3010, 740]]) T.rect(x0, y, x1 - x0, 16, DECK);
    for (const [x, y] of HOUSES) {
      T.rect(x, y - 68, 120, 10, PLASTER); T.rect(x, y - 68, 10, 68, PLASTER); T.rect(x + 110, y - 68, 10, 68, PLASTER);
      T.rect(x, y - 46, 10, 46, 0); T.rect(x + 110, y - 46, 10, 46, 0);
      for (let k = 0; k < 74; k++) { const h = Math.floor((74 - k) * 0.82); T.rect(x + 60 + k, y - 68 - h, 1, h, PINK); T.rect(x + 60 - k, y - 68 - h, 1, h, PINK); }
    }
    T.rect(2660, 1350, 110, 14, DECK); climb(T, 2520, 1560, 2664, 1350);
    T.rect(2600, 1140, 90, 16, 0); climb(T, 2770, 1350, 2604, 1140);
    T.rect(2840, 940, 90, 16, 0); climb(T, 2740, 1140, 2928, 940);
    T.rect(2720, 740, 90, 16, 0); climb(T, 2920, 940, 2726, 740);
    link(T, 2650, 740, 2458, 706, BARK);
    link(T, 2870, 740, 2728, 506);
    link(T, 3006, 740, 3292, 766, BARK);

    // The far mushrooms, on to the old trunk.
    climb(T, 3040, 1560, 3162, 1336);
    link(T, 3398, 1336, 3542, 1116);
    link(T, 3128, 1140, 3542, 1116, BARK);
    link(T, 3548, 766, 3682, 586);
    link(T, 3898, 586, 3955, 590, BARK);
    link(T, 3818, 1116, 3955, 1000, BARK);

    // Stones, ferns of moss and glowing buds on the floor.
    for (let x = 640 + rint(o, 0, 80); x < 3900; x += rint(o, 170, 290)) {
      if (x > 2000 && x < 2600) continue;
      const r = rint(o, 14, 27); const y = Math.round(floor(x));
      if (rnd(o) < 0.5) T.circle(x, y + 4, r, rnd(o) < 0.5 ? STONE : MOSS);
    }

    // Root tunnels, then room at every ring and puffball.
    for (const [r, v] of [[44, DIRT], [28, 0]]) {
      for (const path of ROOTS) {
        for (let i = 1; i < path.length; i++) {
          const [[x0, y0], [x1, y1]] = [path[i - 1], path[i]];
          if (v) stroke(T, x0, Math.max(y0, floor(x0) + 50), x1, Math.max(y1, floor(x1) + 50), r, v); else stroke(T, x0, y0, x1, y1, r, v);
        }
      }
    }
    for (const g of this.gear) { T.rect(g.x - 30, g.y - 34, 60, 45, 0); T.rect(g.x - 30, g.y + 11, 60, 8, g.y > 1600 ? DIRT : g.y > 1500 ? 1 : g.y === 369 || g.y === 409 ? INNER : DECK); }
  },
  back(c) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const dot = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
    const glow = (x, y, q, rgb) => { const g = c.createRadialGradient(x, y, 2, x, y, q); g.addColorStop(0, `rgba(${rgb},.42)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); };
    // Far trees.
    for (let i = 0; i < 14; i++) {
      const x = 260 + i * 330 + (i % 3) * 50; r(x, 150 + (i % 4) * 90, 70 + (i % 3) * 26, 1500, 'rgba(14,26,44,.55)');
      for (let k = 0; k < 4; k++) dot(x - 60 + k * 60, 160 + (i % 4) * 90 - (k % 2) * 50, 90, 'rgba(18,48,58,.55)');
    }
    // Cap glow.
    for (const [x, base, q, , col] of SHROOMS) glow(x, base - 20, q * 1.5, col === RED ? '255,110,130' : col === PURPLE ? '190,120,255' : '80,240,220');
    // Earth behind the roots and the stream bed.
    c.beginPath(); c.moveTo(0, 1800);
    for (let x = 0; x <= 4600; x += 20) c.lineTo(x, x >= STREAM[0] && x <= STREAM[1] ? 1800 : floor(x) + 16);
    c.lineTo(4600, 1800); c.closePath(); c.fillStyle = '#2c1c33'; c.fill();
    c.lineCap = 'round';
    for (let i = 0; i < 40; i++) { const x = 300 + i * 107; if (x > 2100 && x < 2500) continue; line(c, [[x, 1575], [x + ((i * 37) % 80) - 40, 1650], [x + ((i * 53) % 120) - 60, 1760]], '#4a3038', 8 + (i % 3) * 4); }
    // Inside the trunks.
    for (const tr of TRUNKS) {
      line(c, [[tr.x + 12, 1470], [tr.x - 46, 1578]], '#5f3f34', 30); line(c, [[tr.x + 408, 1470], [tr.x + 466, 1578]], '#5f3f34', 30);
      r(tr.x + 40, tr.top - 20, 380, 1580 - tr.top, '#3d2620');
      for (let k = 0; k < 8; k++) r(tr.x + 62 + k * 46, tr.top - 20, 9, 1580 - tr.top, '#4b3027');
      for (const y of tr.floors.slice(0, -1)) { glow(tr.x + 230, y - 90, 120, '255,200,110'); ell(c, tr.x + 230, y - 95, 24, 30, '#ffdf8a', '#6b4330', 6); line(c, [[tr.x + 230, y - 125], [tr.x + 230, y - 66]], '#6b4330', 4); }
      for (let k = 0; k < 7; k++) dot(tr.x - 30 + k * 80, tr.top - 120 - (k % 2) * 60, 100, '#1e5a4c');
    }
    for (const x of [2556, 3114]) r(x, 1156, 10, 420, '#7a5540');
    // Fairy houses: warm windows, and lantern strings between the stilts.
    for (const [x, y] of HOUSES) { r(x + 10, y - 58, 100, 58, '#6a4a80'); glow(x + 60, y - 30, 70, '255,210,120'); ell(c, x + 60, y - 32, 14, 14, '#ffe08a', '#3b2a50', 4); line(c, [[x + 60, y - 45], [x + 60, y - 19]], '#3b2a50', 2.5); line(c, [[x + 47, y - 32], [x + 73, y - 32]], '#3b2a50', 2.5); }
    for (const [x0, x1, y] of [[2540, 3130, 1170], [2630, 3130, 970], [2640, 3010, 770]]) {
      c.strokeStyle = '#c9b8e8'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y - 14); c.quadraticCurveTo((x0 + x1) / 2, y + 60, x1, y - 14); c.stroke();
      for (let i = 1; i < 8; i++) { const k = i / 8; const py = y - 14 + 148 * k * (1 - k); glow(x0 + (x1 - x0) * k, py + 8, 22, '255,230,150'); dot(x0 + (x1 - x0) * k, py + 8, 6, ['#ffd86a', '#ff9ad0', '#8ff0ff'][i % 3]); }
    }
    // Hanging vines and leaves.
    for (let i = 0; i < 34; i++) {
      const x = 120 + i * 134; const l = 90 + ((i * 97) % 260);
      c.strokeStyle = '#1f5a48'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 46, l * 0.5, x + 8, l); c.stroke();
      for (let k = 1; k < 5; k++) ell(c, x + 20 + (k % 2) * 18, (l * k) / 5, 14, 7, '#2b7a58', null, 0, k % 2 ? 0.6 : -0.6);
    }
    // Gills under the caps.
    for (const [x, base, q] of SHROOMS) { c.strokeStyle = 'rgba(255,240,220,.55)'; c.lineWidth = 3; c.beginPath(); for (let i = -5; i <= 5; i++) { c.moveTo(x + i * 5, base + 26); c.lineTo(x + (i * q) / 6, base - 2); } c.stroke(); }
    // Ferns along the floor.
    for (let i = 0; i < 60; i++) {
      const x = 80 + ((i * 617) % 4460); if (x > STREAM[0] - 40 && x < STREAM[1] + 40) continue;
      for (let k = -2; k <= 2; k++) line(c, [[x, floor(x) + 4], [x + k * 12, floor(x) - 22], [x + k * 27, floor(x) - 30 + Math.abs(k) * 8]], i % 2 ? '#2f8062' : '#256b55', 5);
    }
  },
  /** Fireflies drift in front of everything. */
  front(c, view) {
    const t = view.time;
    for (let i = 0; i < 70; i++) {
      const x = 60 + ((i * 911) % 4500) + Math.sin(t * 0.6 + i) * 34; const y = 220 + ((i * 569) % 1320) + Math.sin(t * 0.9 + i * 2.7) * 24;
      const a = 0.45 + Math.sin(t * 3 + i * 1.7) * 0.4;
      ell(c, x, y, 7, 7, `rgba(210,255,120,${a * 0.22})`, null); ell(c, x, y, 2.2, 2.2, `rgba(250,255,190,${a + 0.15})`, null);
    }
  },
};
