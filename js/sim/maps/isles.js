import { rnd, rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { BOUNCE } from '../terrain.js';

// Cell colours, from the theme's `mats`. The sponge is BOUNCE.
const CHINA = 4; const WOOD = 5; const HULL = 6; const SUDS = 7; const DUCK = 8; const BEAK = 9; const SOAP = 10; const CHROME = 11; const PLANK = 12; const MINT = 13; const GRAPE = 14;
const DECK = 1240; const HOLD = 1400; const SOAPY = 1310; const SHELF = 620;

function path(T, x0, y0, x1, y1, v, thick = 12) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + thick / 2, thick / 2, v);
}
/** Stairs from a floor up through a slab of thickness s. The foot hangs, so the floor stays open. */
function flight(T, x0, floor, x1, top, v, s) {
  const d = x1 > x0 ? 1 : -1; const y = floor - 44;
  const hole = Math.round(((36 + s) * Math.abs(x1 - x0)) / (y - top)) + 12;
  T.rect(d > 0 ? x1 - hole : x1, top, hole, s, 0);
  path(T, x0, y, x1, top, v);
  T.rect(d > 0 ? x0 - 34 : x0, y, 34, 12, v);
}
/** A rounded bar, for soap and sponge. */
function bar(T, x, y, w, h, v) {
  T.rect(x + 14, y, w - 28, h, v); T.rect(x, y + 14, w, h - 28, v);
  for (const a of [x + 14, x + w - 14]) for (const b of [y + 14, y + h - 14]) T.circle(a, b, 14, v);
}
/** One pirate ship with its cabin, mast, and the walk up to the tub's rim. `m` mirrors it for the right side. */
function ship(T, o, m) {
  const R = (x, y, w, h, v) => T.rect(m < 0 ? T.w - x - w : x, y, w, h, v);
  const X = (x) => (m < 0 ? T.w - x : x);
  const P = (x0, y0, x1, y1, v, t) => path(T, X(x0), y0, X(x1), y1, v, t);
  const F = (x0, floor, x1, top, v, s) => flight(T, X(x0), floor, X(x1), top, v, s);
  // Hull, hold and portholes.
  for (let y = DECK; y < T.h; y++) { const k = (y - DECK) * 0.35; R(520 + k, y, 1080 - k * 2, 1, HULL); }
  R(520, DECK, 1080, 18, WOOD);
  R(640, DECK + 18, 840, HOLD - DECK - 18, 0);
  R(520, 1306, 130, 62, 0); R(1470, 1306, 140, 62, 0);
  F(1330, HOLD, 1190, DECK, PLANK, 18); F(800, HOLD, 940, DECK, PLANK, 18);
  R(1010, HOLD - 30, 46, 30, BEAK); if (rnd(o) < 0.7) R(690, HOLD - 26, 34, 26, BEAK);
  // Stern cabin with its own upper deck.
  R(540, 1120, 340, 16, WOOD); R(540, 1136, 16, 104, HULL); R(864, 1136, 16, 104, HULL);
  R(540, 1172, 16, 68, 0); R(864, 1172, 16, 68, 0);
  F(1040, DECK, 880, 1120, PLANK, 16);
  R(540, 1096, 14, 24, HULL);
  // Crow's nest, and up to the shower shelf.
  R(1090, 900, 140, 16, WOOD); R(1090, 880, 8, 20, WOOD);
  R(1090, 880, 8, 20, 0);
  P(660, 1076, 860, 900, PLANK); R(626, 1076, 34, 12, PLANK);
  P(858, 900, 1096, 900, PLANK);
  P(1226, 900, 1600, SHELF, PLANK);
  // Soap dish, tap ledge, the tub wall and the washing line from its rim.
  R(0, 556, 260, T.h - 556, CHINA); R(0, 540, 292, 26, CHINA);
  for (let y = 1300; y < T.h; y++) R(260, y, Math.round((y - 1300) * 0.3), 1, CHINA);
  R(250, 1090, 150, 18, CHINA);
  P(392, 1090, 546, 1120, PLANK);
  R(250, 870, 195, 24, CHROME); R(420, 894, 25, 34, CHROME);
  P(443, 870, 634, 900, CHROME);
  P(632, 900, 772, 900, PLANK);
  P(288, 540, 1515, SHELF, PLANK, 10);
}

/** A soap bubble that carries a hamster up to the shower shelf. */
const soapbubble = {
  label: 'Ride bubble',
  busy: (g) => !!g.rider,
  use(sim, g, h) {
    if (g.rider) return false;
    g.rider = h.id + 1; g.t = 0;
    h.ground = false; h.tumble = false; h.y -= 3; h.vx = h.vy = 0;
    sim.emit('tube', { x: h.x, y: h.y, x2: h.x, y2: h.y });
    return true;
  },
  step(sim, g) {
    if (!g.rider) return;
    const h = sim.s.hams[g.rider - 1];
    const up = h.y - 2.4;
    const stop = h.dead || h.tumble;
    if (!stop && up > g.top && g.t++ < 600 && sim.T.fits(g.x, up, 11)) {
      h.x = g.x; h.y = up; h.vx = h.vy = 0; h.ground = false;
      g.y = up;
      return;
    }
    if (!stop) { h.vx = g.dir * 2; h.vy = -1.6; h.soft = true; h.ground = false; }
    g.rider = 0; g.y = g.home;
    sim.emit('fx', { x: h.x, y: h.y, n: 16, col: ['#ffffff', '#cdefff', '#ffd6ee'], say: 'Pop!' });
  },
  draw(c, g, view) {
    const t = view?.time || 0; const r = 23 + Math.sin(t * 3 + g.x) * 1.5;
    if (!g.rider) box(c, -24, 8, 48, 6, 3, '#9adfd0', INK, 1.6);
    c.globalAlpha = 0.28; ell(c, 0, -5, r, r, '#d8f6ff', null); c.globalAlpha = 1;
    ell(c, 0, -5, r, r, null, '#ffffff', 2.5); ell(c, 0, -5, r - 3, r - 3, null, 'rgba(255,140,200,.6)', 1.5); ell(c, -9, -14, 6, 4, '#ffffff', null, 0, -0.6);
    if (!g.rider) poly(c, [[-6, -34], [0, -41], [6, -34]], '#ffffff', INK, 1.2);
  },
};
/** A cannon that fires the hamster standing by it over to the other ship. */
const shipcannon = {
  label: 'Fire me!',
  use(sim, g, h) {
    h.vx = g.dir * 19; h.vy = -13.5; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir;
    sim.emit('fx', { x: g.x + g.dir * 24, y: g.y - 12, n: 22, col: ['#ffffff', '#ffd23f', '#9a8f96'], shake: 6, say: 'BOOM!', sfx: 'boom' });
    return true;
  },
  draw(c, g) {
    c.scale(g.dir, 1);
    c.save(); c.translate(0, -3); c.rotate(-0.72);
    box(c, -18, -13, 50, 26, 10, '#3d4653', INK, 2.2); box(c, 26, -15, 10, 30, 3, '#262d38', INK, 2); box(c, -2, -13, 6, 26, 1, '#ffc629', INK, 1.2); c.restore();
    for (const x of [-13, 13]) { ell(c, x, 5, 8, 8, '#a8653a', INK, 2); ell(c, x, 5, 2.5, 2.5, '#ffc629', null); }
    ell(c, -19, -1, 3, 4, '#ff8a2a', null);
  },
};

export default {
  name: 'Pirate Bathtub', theme: 'isles', w: 5000, h: 1500, big: 1, waterStep: 60,
  text: 'Fire yourself from the ship cannons or ride a soap bubble. Do not fall in!',
  colors: {
    sky: ['#ffd9e8', '#d4f5ea'], far: ['#f7c1d9', '#bfead9'], soil: ['#ffffff', '#e8eef6'], top: '#ffffff', top2: '#f3c9dc', water: '#4cc3d9', sun: null, shape: 'tiles',
    mats: {
      4: ['#d9e3f2', '#ffffff', (x, y) => (x % 120 < 6 || (x + y) % 190 < 14 ? 0.95 : 1)],
      5: ['#c98a4f', '#f0c08a', (x) => (x % 34 < 3 ? 0.76 : 1)],
      6: ['#8c4f3c', '#c17b5a', (x, y) => (y % 26 < 4 ? 0.74 : (x + (((y / 26) | 0) % 2) * 45) % 90 < 3 ? 0.8 : 1)],
      7: ['#ffe3f1', '#ffffff', (x, y) => (((x % 22) - 11) * ((x % 22) - 11) + ((y % 20) - 10) * ((y % 20) - 10) < 50 ? 1.08 : 0.95)],
      8: ['#ffd62e', '#fff08a', (x, y) => ((x + y * 2) % 90 < 9 ? 1.06 : 1)],
      9: ['#ff8c2b', '#ffc070'],
      10: ['#ff9fc4', '#ffd5e6', (x, y) => ((x * 2 + y) % 70 < 10 ? 1.14 : 1)],
      11: ['#a9bccb', '#f4fbff', (x, y) => ((x + y) % 32 < 7 ? 1.18 : 1)],
      12: ['#e0ab6b', '#fbd7a0', (x) => (x % 22 < 3 ? 0.75 : 1)],
      13: ['#63cdb2', '#b8f2e2', (x) => (x % 16 < 3 ? 1.15 : 1)],
      14: ['#a98be0', '#ddcdfa', (x) => (x % 16 < 3 ? 1.15 : 1)],
      21: ['#f6d94a', '#8fd36b', (x, y) => (((x % 27) - 13) * ((x % 27) - 13) + ((y % 23) - 11) * ((y % 23) - 11) < 30 ? 0.72 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        for (let i = 0; i * 80 < w; i++) for (let j = 0; j * 80 < h; j++) {
          c.fillStyle = (i + j) % 2 ? '#ffd3e4' : '#cff0e4'; c.fillRect(i * 80, j * 80, 80, 80);
          c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(i * 80 + 6, j * 80 + 6, 24, 6);
        }
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 5;
        for (let x = 0; x <= w; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (let y = 0; y <= h; y += 80) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        const g = c.createLinearGradient(0, h * 0.55, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        return;
      }
      for (let i = 0; i < 16; i++) {
        const x = (i * 353 + n * 191) % w; const y = (i * 227 + n * 97) % h; const r = 10 + ((i * 31 + n * 7) % 30) + n * 5;
        c.globalAlpha = 0.35; ell(c, x, y, r, r, '#ffffff', null); c.globalAlpha = 0.9; ell(c, x, y, r, r, null, '#ffffff', 3); ell(c, x - r * 0.4, y - r * 0.4, r * 0.22, r * 0.16, '#fff', null); c.globalAlpha = 1;
      }
    },
  },
  gear: [
    { kind: 'shipcannon', x: 1450, y: DECK - 12, dir: 1 }, { kind: 'shipcannon', x: 3550, y: DECK - 12, dir: -1 },
    { kind: 'soapbubble', x: 1950, y: SOAPY - 12, home: SOAPY - 12, top: SHELF - 55, dir: 1, rider: 0, t: 0 },
    { kind: 'soapbubble', x: 3050, y: SOAPY - 12, home: SOAPY - 12, top: SHELF - 55, dir: -1, rider: 0, t: 0 },
  ],
  parts: { soapbubble, shipcannon },
  make(T, o) {
    ship(T, o, 1); ship(T, o, -1);

    // The rubber duck: a belly you can walk through, and stairs up onto its back.
    for (let x = 2150; x <= 2850; x++) {
      const k = 1 - ((x - 2500) * (x - 2500)) / (350 * 350);
      const half = 170 * Math.sqrt(k);
      T.rect(x, 1345 - half, 1, 2 * half, DUCK);
    }
    for (let i = 0; i < 66; i++) T.rect(2236 + i, 1150 + i * 0.55, 1, 78 - i * 0.55, DUCK);
    T.circle(2725, 1090, 98, DUCK); T.rect(2650, 1110, 140, 80, DUCK);
    T.rect(2805, 1076, 92, 16, BEAK); T.rect(2805, 1100, 70, 13, BEAK);
    T.rect(2090, 1228, 820, SOAPY - 1228, 0);
    T.rect(2305, 1150, 150, 78, 0);
    flight(T, 2450, SOAPY, 2305, 1205, PLANK, 24);
    path(T, 2452, 1176, 2680, 992, PLANK);

    // Soap bar and sponge, with planks from the ships to the duck.
    bar(T, 1770, SOAPY, 250, 200, SOAP); bar(T, 2980, SOAPY, 250, 200, BOUNCE);
    path(T, 1598, DECK, 1775, SOAPY, PLANK); path(T, 3402, DECK, 3225, SOAPY, PLANK);
    path(T, 2010, SOAPY, 2990, SOAPY, PLANK);
    T.circle(3060, 1420, 20, 0); T.circle(3170, 1380, 17, 0);

    // The shower shelf, with gaps for the bubbles, and bottles on it.
    for (const [a, b] of [[1598, 1910], [1990, 3010], [3090, 3402]]) T.rect(a, SHELF, b - a, 16, CHROME);
    T.rect(2910, SHELF, 100, 16, 0); T.rect(2910, SHELF, 100, 16, CHROME); T.rect(3010, SHELF, 80, 16, 0); T.rect(1910, SHELF, 80, 16, 0);
    for (const x of [1720, 2200, 2500, 2800, 3280]) {
      if (rnd(o) < 0.3) continue;
      const px = x + rint(o, -50, 50); const h = rint(o, 32, 48); const v = [MINT, GRAPE, SOAP][rint(o, 0, 2)];
      bar(T, px, SHELF - h, 30, h, v); T.rect(px + 9, SHELF - h - 7, 12, 8, CHROME);
    }
    // Foam heaps along the waterline.
    for (const x of [360, 1680, 2060, 2940, 3320, 4640]) for (let i = 0; i < 5; i++) T.circle(x + rint(o, -55, 55), 1462 + rint(o, -8, 8), rint(o, 14, 30), SUDS);
    for (const x of [60, 160, 4850, 4940]) T.circle(x + rint(o, -20, 20), 535, rint(o, 14, 26), SUDS);
    for (const [x, y] of [[1450, DECK], [3550, DECK], [1950, SOAPY], [3050, SOAPY]]) T.rect(x - 26, y - 36, 52, 36, 0);
  },
  back(c, view) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const t = view?.time || 0;
    // Mirror, towel rail and the shower.
    box(c, 1950, 90, 1100, 340, 160, '#dff6fb', '#ffffff', 26); line(c, [[2130, 340], [2330, 150]], '#ffffff', 26); line(c, [[2270, 370], [2390, 260]], '#ffffff', 14);
    line(c, [[3400, 250], [4200, 250]], '#a9bccb', 16);
    for (const [x, col] of [[3500, '#ff9fc4'], [3860, '#63cdb2']]) { box(c, x, 250, 220, 230, 14, col, INK, 3); for (let y = 390; y < 450; y += 28) r(x + 4, y, 212, 12, '#fff'); }
    line(c, [[5000, 130], [4560, 130], [4480, 200]], '#a9bccb', 30); ell(c, 4470, 214, 66, 30, '#c5d4df', INK, 3, -0.6);
    for (let i = 0; i < 18; i++) { const p = (t * 0.7 + i * 0.13) % 1; const x = 4440 - p * 180 + (i % 6) * 22; const y = 235 + p * 280; line(c, [[x, y], [x - 6, y + 14]], 'rgba(76,195,217,.7)', 4); }
    // Tap water.
    for (const x of [432, 4568]) { r(x - 9, 925, 18, 540, 'rgba(120,215,235,.55)'); r(x - 3 + Math.sin(t * 7) * 3, 925, 5, 540, 'rgba(255,255,255,.7)'); }
    for (const x of [300, 4700]) { line(c, [[x, 870], [x, 808]], '#a9bccb', 16); line(c, [[x - 30, 808], [x + 30, 808]], '#ff7eb6', 14); }
    // Shelf brackets.
    for (const x of [1660, 2150, 2850, 3340]) line(c, [[x, SHELF + 10], [x, SHELF - 190]], '#c5d4df', 7);
    for (const m of [1, -1]) {
      const X = (x) => (m < 0 ? 5000 - x : x);
      // Mast, sail and flag.
      line(c, [[X(1155), DECK], [X(1155), 700]], '#8c5a3c', 18);
      line(c, [[X(990), 950], [X(1330), 950]], '#8c5a3c', 9);
      poly(c, [[X(1000), 955], [X(1320), 955], [X(1350), 1070], [X(1290), 1180], [X(1030), 1180], [X(970), 1070]], m > 0 ? '#ff8a8a' : '#7fb8ff', INK, 3);
      for (const x of [1060, 1140, 1220]) line(c, [[X(x), 960], [X(x + 8), 1176]], 'rgba(255,255,255,.75)', 22);
      const wave = Math.sin(t * 4 + m) * 6;
      poly(c, [[X(1155), 702], [X(1270), 718 + wave], [X(1155), 766]], '#39323c', INK, 2); ell(c, X(1188), 728 + wave / 3, 12, 11, '#fff', null); ell(c, X(1184), 727 + wave / 3, 3, 3, INK, null); ell(c, X(1193), 727 + wave / 3, 3, 3, INK, null);
      // Rigging, hold and cabin.
      line(c, [[X(520), 1120], [X(1155), 720], [X(1640), DECK]], 'rgba(90,60,40,.55)', 3);
      r(Math.min(X(640), X(1480)), DECK + 18, 840, HOLD - DECK - 18, '#6e4336');
      for (let x = 660; x < 1480; x += 120) r(Math.min(X(x), X(x + 14)), DECK + 18, 14, HOLD - DECK - 18, '#59342b');
      for (const x of [720, 1070, 1400]) { ell(c, X(x), 1310, 24, 24, '#9be3f0', '#ffc629', 7); }
      r(Math.min(X(556), X(864)), 1136, 308, 104, '#b9735a');
      for (const x of [640, 760]) { box(c, X(x) - 26, 1158, 52, 44, 8, '#ffe9a8', INK, 3); line(c, [[X(x), 1158], [X(x), 1202]], INK, 2); }
      // Washing line posts.
      for (const x of [700, 1400]) line(c, [[X(x), 545 + (x - 288) * 0.06 - 60], [X(x), 545 + (x - 288) * 0.06 + 4]], '#a9bccb', 5);
      line(c, [[X(292), 500], [X(1510), 575]], '#ff7eb6', 3);
    }
    // Inside the duck.
    box(c, 2185, 1214, 630, SOAPY - 1208, 40, '#f0b424', '#c98a10', 5); box(c, 2305, 1160, 150, 90, 30, '#f0b424', null);
    for (const x of [2260, 2560, 2660]) { ell(c, x, 1262, 17, 17, '#bfeaf2', '#c98a10', 5); }
  },
  front(c) {
    ell(c, 2755, 1062, 17, 21, '#ffffff', INK, 3); ell(c, 2762, 1066, 9, 12, INK, null); ell(c, 2765, 1061, 3, 4, '#fff', null);
    c.beginPath(); c.moveTo(2540, 1350); c.quadraticCurveTo(2660, 1440, 2780, 1350); c.strokeStyle = '#e8a81e'; c.lineWidth = 9; c.stroke();
    ell(c, 2700, 1125, 20, 11, 'rgba(255,126,182,.5)', null);
  },
};
