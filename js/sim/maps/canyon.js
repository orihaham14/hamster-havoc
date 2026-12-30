import { rnd, rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Cell colours, from the theme's `mats`.
const ROCK = 4; const PLANK = 5; const TIMBER = 6; const RED = 7; const TEAL = 8; const CACTUS = 9; const GOLD = 10; const BRICK = 11; const WHITE = 12;
const FLOOR = 1280; const DECK = 900; const TOP = 872;
const LEFT = 1680; const RIGHT = 3322;
/** The train's solid parts, from its middle: two flat wagons and the engine. */
const CARS = [[-170, 12, 100, 16], [-62, 12, 100, 16], [46, -14, 124, 42]];

/** A straight plank whose walking surface runs from x0,y0 to x1,y1. */
function path(T, x0, y0, x1, y1, v, thick = 12) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + thick / 2, thick / 2, v);
}
/** Stairs from a floor up through a slab of thickness s. The foot hangs, so the floor stays open. */
function flight(T, x0, floor, x1, top, v, s = 16) {
  const d = x1 > x0 ? 1 : -1; const y = floor - 44;
  const hole = Math.round(((36 + s) * Math.abs(x1 - x0)) / (y - top)) + 12;
  T.rect(d > 0 ? x1 - hole : x1, top, hole, s, 0);
  path(T, x0, y, x1, top, v);
  T.rect(d > 0 ? x0 - 34 : x0, y, 34, 12, v);
}
/** Carves a walkable tunnel whose floor runs from x0,y0 to x1,y1. */
function tunnel(T, x0, y0, x1, y1, r) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2);
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n - r, r, 0);
}
/** A hollow mesa of red rock with doors at the bottom. */
function mesa(T, o, x0, x1, top, in0, in1, shelves) {
  T.rect(x0, top, x1 - x0, FLOOR - top, ROCK);
  for (let y = top + 24; y < FLOOR - 120; y += 34) {
    if (x0 > 0) T.circle(x0 - rint(o, 2, 8), y, 14, ROCK);
    if (x1 < T.w) T.circle(x1 + rint(o, -4, 5), y + 12, 12, ROCK);
  }
  T.rect(in0, top + 38, in1 - in0, FLOOR - top - 38, 0);
  if (x0 > 0) T.rect(x0 - 20, 1196, in0 - x0 + 20, FLOOR - 1196, 0);
  if (x1 < T.w) T.rect(in1, 1196, x1 - in1 + 20, FLOOR - 1196, 0);
  for (const y of shelves) T.rect(in0, y, in1 - in0, 16, PLANK);
}
function cactus(T, x, base, h) {
  T.rect(x, base - h, 14, h, CACTUS); T.circle(x + 7, base - h, 7, CACTUS);
  T.rect(x - 14, base - h * 0.62, 16, 8, CACTUS); T.rect(x - 14, base - h * 0.9, 8, h * 0.3, CACTUS);
  T.rect(x + 12, base - h * 0.45, 14, 8, CACTUS); T.rect(x + 20, base - h * 0.7, 8, h * 0.28, CACTUS);
}
/** A wooden house with an upstairs and a flat roof. */
function house(T, x0, x1, base, v, door) {
  T.rect(x0, base - 230, x1 - x0, 14, TIMBER);
  T.rect(x0 + 6, base - 115, x1 - x0 - 12, 14, PLANK);
  for (const x of [x0, x1 - 14]) { T.rect(x, base - 216, 14, 216, v); T.rect(x, base - door, 14, door, 0); T.rect(x, base - 190, 14, 52, 0); }
}
const bridgeY = (x) => { const t = (x - 360) / 4090; return 470 - 60 * t + 600 * t * (1 - t); };

const toytrain = {
  box: (g) => CARS.map(([x, y, w, h]) => ({ x: g.x + x, y: g.y + y, w, h })),
  busy: (g) => !!g.go,
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    g.to = g.x > sim.map.X((LEFT + RIGHT) / 2) ? sim.map.X(LEFT) : sim.map.X(RIGHT);
    g.go = true; g.hit = [];
    sim.emit('fx', { x: g.x + 100, y: g.y - 60, n: 16, col: ['#ffffff', '#e8e2da'], say: 'Toot toot!', sfx: 'toast' });
    return true;
  },
  step(sim, g) {
    if (!g.go) return;
    const dx = Math.max(-6, Math.min(6, g.to - g.x)); const d = dx > 0 ? 1 : -1;
    for (const h of sim.shift(g, dx, 0)) {
      if (Math.abs(h.x - g.x) > 190 || Math.abs(h.y - g.y) > 60) continue;
      for (let k = 0; k < 50 && !sim.T.fits(h.x, h.y, 11); k++) h.y -= 2;
      if (g.hit.includes(h.id)) continue;
      g.hit.push(h.id);
      sim.hurt(h, 8);
      sim.push(h, d * 4, -4);
    }
    if (g.x === g.to) g.go = false;
    else if (sim.s.tick % 8 === 0) sim.emit('fx', { x: g.x + 138, y: g.y - 56, n: 3, col: ['#ffffff', '#d8d0c8'], up: 1.5 });
  },
  draw(c, g, view) {
    const roll = g.x / 9;
    const wheel = (x, r) => { ell(c, x, 40 - r, r, r, '#39444c', INK, 2); line(c, [[x - Math.cos(roll) * r, 40 - r - Math.sin(roll) * r], [x + Math.cos(roll) * r, 40 - r + Math.sin(roll) * r]], '#e9eef2', 2); ell(c, x, 40 - r, 2.5, 2.5, '#ffc629', null); };
    line(c, [[-70, 20], [50, 20]], INK, 5);
    for (const [x, col] of [[-170, '#2f86d6'], [-62, '#ffc629']]) { box(c, x, 12, 100, 16, 3, col, INK, 2); for (let i = 1; i < 5; i++) line(c, [[x + i * 20, 14], [x + i * 20, 26]], 'rgba(43,26,20,.35)', 2); wheel(x + 20, 9); wheel(x + 80, 9); }
    box(c, 46, -14, 60, 42, 6, '#e8493c', INK, 2); box(c, 56, -8, 26, 18, 4, '#bfe8ff', INK, 1.6);
    box(c, 104, -8, 58, 30, 14, '#39444c', INK, 2); box(c, 130, -34, 16, 27, 3, '#39444c', INK, 2); box(c, 126, -40, 24, 9, 3, '#e8493c', INK, 1.8);
    box(c, 42, -18, 68, 8, 3, '#ffc629', INK, 1.8); poly(c, [[160, 12], [172, 30], [150, 30]], '#ffc629', INK, 1.8); ell(c, 162, 2, 5, 6, '#fff7b0', INK, 1.4);
    wheel(64, 12); wheel(96, 12); wheel(132, 9); wheel(155, 8);
    if (g.go) for (let i = 1; i < 4; i++) { c.globalAlpha = 0.7 - i * 0.18; ell(c, 138 - i * 22 * Math.sign(g.to - g.x || 1), -44 - i * 9, 9 + i * 3, 8 + i * 2, '#fff', null); c.globalAlpha = 1; }
  },
};

export default {
  name: 'Toy Train Canyon', theme: 'canyon', w: 5000, h: 1600, big: 1, waterStep: 70,
  text: 'The toy train crosses after every round. Ride it, or get off the tracks!',
  colors: {
    sky: ['#57c6d8', '#ffe0a8'], far: ['#c87a86', '#b05a62'], soil: ['#c9713f', '#b25c33'], top: '#ffdc8a', top2: '#e0a24c', water: '#2f9db5', sun: '#fff3b0', shape: 'mesas',
    mats: {
      4: ['#b9573a', '#e8955a', (x, y) => ((y + ((x / 90) | 0) * 3) % 52 < 9 ? 1.16 : (y % 52 > 38 ? 0.87 : 1))],
      5: ['#d49a56', '#f2c98c', (x) => (x % 26 < 3 ? 0.78 : 1)],
      6: ['#8a5532', '#bd8150', (x, y) => ((x + y) % 30 < 3 || y % 14 < 2 ? 0.8 : 1)],
      7: ['#d8473a', '#ff8f70', (x) => (x % 18 < 3 ? 0.8 : 1)],
      8: ['#2f9d94', '#7fdcc9', (x) => (x % 18 < 3 ? 0.82 : 1)],
      9: ['#4f9d3a', '#9fdc62', (x) => (x % 7 < 2 ? 0.82 : 1)],
      10: ['#ffc629', '#fff09a', (x, y) => ((x * 3 + y * 7) % 29 < 4 ? 1.25 : 1)],
      11: ['#cf8a5c', '#eab58c', (x, y) => (y % 18 < 3 || (x + (((y / 18) | 0) % 2) * 18) % 36 < 3 ? 0.8 : 1)],
      12: ['#f4ead2', '#ffffff', (x, y) => (y % 12 < 2 ? 0.9 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4bbfd6'); g.addColorStop(0.65, '#ffd9a0'); g.addColorStop(1, '#ff9d6e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        ell(c, w * 0.72, h * 0.3, 90, 90, '#fff3b0', null); c.globalAlpha = 0.3; ell(c, w * 0.72, h * 0.3, 130, 130, '#fff3b0', null); c.globalAlpha = 0.85;
        for (const [x, y, r] of [[170, 120, 60], [520, 70, 44], [1100, 150, 52]]) { ell(c, x, y, r, r * 0.34, '#fff', null); ell(c, x - r * 0.3, y - r * 0.22, r * 0.45, r * 0.3, '#fff', null); ell(c, x + r * 0.3, y - r * 0.15, r * 0.4, r * 0.26, '#fff', null); }
        c.globalAlpha = 1; return;
      }
      const base = h * (n === 1 ? 0.7 : 0.82); const col = n === 1 ? '#d98a86' : '#bd6356';
      for (let i = 0; i < 6; i++) {
        const x = i * 250 + n * 90 - 60; const wd = 90 + ((i * 67 + n * 31) % 110); const ht = 70 + ((i * 53 + n * 47) % 130);
        poly(c, [[x - 30, base], [x, base - ht], [x + wd, base - ht], [x + wd + 30, base]], col, null);
        c.fillStyle = 'rgba(255,220,170,.22)'; c.fillRect(x - 8, base - ht * 0.7, wd + 16, 9);
      }
      c.fillStyle = col; c.fillRect(0, base - 1, w, h);
    },
  },
  gear: [{ kind: 'toytrain', x: LEFT, y: TOP - 12, to: LEFT, go: false, hit: [] }],
  parts: { toytrain },
  make(T, o) {
    T.rect(0, FLOOR, T.w, T.h - FLOOR, 1);

    // Four mesas, each with stairs inside.
    mesa(T, o, 0, 760, TOP - 172, 336, 724, [1090, 895]);
    flight(T, 620, FLOOR, 430, 1090, PLANK); flight(T, 420, 1090, 610, 895, PLANK); flight(T, 610, 895, 420, 700, PLANK, 38);
    for (const y of [1090, 895]) T.rect(724, y - 62, 50, 62, 0);
    T.rect(60, 1196, 276, 84, 0);
    mesa(T, o, 1120, 1500, TOP, 1156, 1464, [1085]);
    flight(T, 1370, FLOOR, 1220, 1085, PLANK); flight(T, 1250, 1085, 1400, TOP, PLANK, 38);
    mesa(T, o, 3500, 3880, TOP, 3536, 3844, [1085]);
    flight(T, 3630, FLOOR, 3780, 1085, PLANK); flight(T, 3750, 1085, 3600, TOP, PLANK, 38);
    for (const x of [1120, 3844]) T.rect(x - 20, 1023, 76, 62, 0);
    mesa(T, o, 4240, T.w, 640, 4276, 4720, [1070, 855]);
    flight(T, 4620, FLOOR, 4420, 1070, PLANK); flight(T, 4380, 1070, 4580, 855, PLANK); flight(T, 4560, 855, 4360, 640, PLANK, 38);
    for (const y of [1070, 855]) T.rect(4220, y - 62, 60, 62, 0);

    // Plank bridges over the gaps, the trestle, and two station roofs.
    path(T, 760, 700, 1120, TOP, PLANK, 14); path(T, 3880, TOP, 4240, 640, PLANK, 14);
    T.rect(1500, DECK, 2000, 14, TIMBER);
    T.rect(1180, 800, 150, 10, RED); T.rect(3670, 800, 150, 10, RED);

    // Saloon, bank and water tower.
    house(T, 40, 360, 700, RED, 72);
    flight(T, 270, 700, 140, 585, PLANK, 14); flight(T, 150, 585, 290, 470, PLANK, 14);
    house(T, 4450, 4720, 640, BRICK, 72);
    T.rect(4494, 618, 60, 22, GOLD); T.rect(4508, 600, 32, 18, GOLD);
    flight(T, 4640, 640, 4520, 525, PLANK, 14); flight(T, 4540, 525, 4670, 410, PLANK, 14);
    T.rect(4776, 320, 200, 126, TEAL); T.rect(4790, 334, 172, 100, 0); T.rect(4776, 352, 14, 82, 0); T.rect(4766, 308, 220, 14, RED);

    // The high rope bridge with its lookout.
    for (let x = 360; x <= 4450; x += 2) T.circle(x, bridgeY(x) + 5, 5, PLANK);
    T.rect(2336, 524, 164, 10, RED);

    // A store in the ghost town under the trestle.
    house(T, 2340, 2760, FLOOR, TEAL, 80);
    flight(T, 2640, FLOOR, 2500, 1165, PLANK, 14); flight(T, 2500, 1165, 2640, 1050, PLANK, 14);

    // The mine, with four ways down.
    T.rect(1180, 1400, 2700, 90, 0); T.rect(2340, 1360, 320, 130, 0);
    tunnel(T, 940, FLOOR, 1190, 1490, 38); tunnel(T, 1840, FLOOR, 2090, 1490, 38);
    tunnel(T, 3230, FLOOR, 2980, 1490, 38); tunnel(T, 4120, FLOOR, 3870, 1490, 38);
    for (let i = 0; i < 26; i++) { const x = 1250 + i * 100 + rint(o, 0, 60); T.circle(x, rnd(o) < 0.5 ? 1494 : 1394, rint(o, 5, 9), GOLD); }

    // Cactus and boulders.
    for (const [x, y] of [[560, 700], [880, FLOOR], [1620, FLOOR], [2150, FLOOR], [4000 - rint(o, 130, 160), TOP], [4180, FLOOR]]) if (rnd(o) < 0.85) cactus(T, x + rint(o, 0, 40), y, rint(o, 40, 54));
    for (const x of [500, 1720, 2240, 2900, 3420, 4700]) { const r = rint(o, 20, 30); T.circle(x + rint(o, -40, 40), FLOOR + 2, r, ROCK); }
    for (const x of [1900, 2600, 3050]) if (rnd(o) < 0.8) { const px = x + rint(o, -60, 60); T.rect(px, DECK - 26, 30, 26, PLANK); }
  },
  back(c) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const txt = (t, x, y, s, col) => { c.font = `bold ${s}px Georgia, serif`; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    // Far buttes behind the trestle.
    for (const [x, w, top] of [[1640, 260, 780], [2160, 150, 640], [2900, 300, 720]]) {
      poly(c, [[x - 70, FLOOR], [x, top], [x + w, top], [x + w + 70, FLOOR]], 'rgba(193,98,86,.55)', null);
      r(x - 20, top + 90, w + 40, 22, 'rgba(255,205,150,.35)'); r(x - 45, top + 260, w + 90, 30, 'rgba(255,205,150,.3)');
    }
    // Trestle legs and track.
    c.strokeStyle = '#7a4a2e'; c.lineWidth = 10;
    for (let x = 1530; x < 3500; x += 140) {
      line(c, [[x, DECK + 10], [x - 14, FLOOR]], '#7a4a2e', 11); line(c, [[x + 70, DECK + 10], [x + 84, FLOOR]], '#7a4a2e', 11);
      line(c, [[x, 930], [x + 76, 1080]], '#8d5a38', 6); line(c, [[x + 70, 930], [x - 8, 1080]], '#8d5a38', 6); line(c, [[x - 8, 1090], [x + 80, 1090]], '#7a4a2e', 7);
    }
    for (let x = 1504; x < 3500; x += 24) r(x, DECK - 4, 12, 4, '#5a3a24');
    r(1500, DECK - 7, 2000, 3, '#8d99a3');
    // Inside the mesas.
    for (const [x, y, w] of [[336, 738, 388], [1156, 910, 308], [3536, 910, 308], [4276, 678, 444]]) {
      r(x - 4, y - 4, w + 8, FLOOR - y + 4, '#7c3f34'); r(x + 18, y + 16, w - 36, FLOOR - y - 16, '#96503d');
      for (let j = y + 60; j < FLOOR; j += 120) for (let i = x + 70; i < x + w - 30; i += 150) { box(c, i, j, 30, 36, 6, '#ffd27a', INK, 2); line(c, [[i + 15, j], [i + 15, j + 36]], INK, 1.5); }
    }
    r(60, 1190, 280, 90, '#7c3f34'); for (const [x0, x1] of [[0, 760], [1120, 1500], [3500, 3880], [4240, 5000]]) r(x0, 1196, x1 - x0, 84, '#8a4636');
    // The mine and the burrows into it.
    r(1180, 1368, 2700, 232, '#4b2c2e');
    for (const [a, b] of [[940, 1190], [1840, 2090], [3230, 2980], [4120, 3870]]) line(c, [[a, FLOOR - 4], [b, 1462]], '#4b2c2e', 60);
    for (let x = 1260; x < 3860; x += 190) { r(x, 1372, 14, 118, '#8a5532'); r(x - 16, 1380, 46, 12, '#a36a3e'); ell(c, x + 7, 1412, 22, 22, 'rgba(255,200,80,.25)', null); ell(c, x + 7, 1410, 7, 9, '#ffd23f', INK, 2); }
    line(c, [[1190, 1488], [3870, 1488]], '#8d99a3', 4);
    // Buildings.
    r(46, 484, 308, 216, '#f0c07a'); r(4456, 424, 258, 216, '#d9e6c8'); r(2346, 1064, 408, 216, '#f2d9a0'); r(4788, 332, 176, 104, '#22685f');
    for (const [x0, x1, y] of [[46, 354, 484], [4456, 4714, 424], [2346, 2754, 1064]]) { for (let x = x0 + 20; x < x1; x += 44) r(x, y, 8, 216, 'rgba(120,70,40,.14)'); r(x0, y + 101, x1 - x0, 8, 'rgba(60,30,20,.25)'); }
    for (const x of [80, 190, 4480, 4580, 2400, 2660]) { const y = x < 400 ? 605 : x > 4000 ? 545 : 1180; box(c, x, y, 36, 40, 3, '#8fd4f7', INK, 3); line(c, [[x + 18, y], [x + 18, y + 40]], '#fff', 3); }
    poly(c, [[30, 470], [30, 400], [110, 400], [130, 370], [270, 370], [290, 400], [370, 400], [370, 470]], '#c9503e', INK, 3); txt('SALOON', 200, 440, 46, '#ffe08a');
    box(c, 4500, 360, 170, 50, 6, '#f4ead2', INK, 3); txt('BANK', 4585, 398, 36, '#ffc629');
    box(c, 2440, 1008, 220, 42, 6, '#a8653a', INK, 3); txt('STORE', 2550, 1040, 30, '#ffe9c4');
    // Water tower legs, station posts and rope.
    for (const x of [4800, 4948]) { line(c, [[x, 440], [x, 640]], '#7a4a2e', 12); }
    line(c, [[4800, 470], [4948, 630]], '#8d5a38', 6); line(c, [[4948, 470], [4800, 630]], '#8d5a38', 6);
    for (const x of [1190, 1318, 3682, 3808]) r(x, 808, 8, 64, '#7a4a2e');
    txt('WEST', 1255, 790, 22, '#fff'); txt('EAST', 3745, 790, 22, '#fff');
    const rope = [[360, 420]]; for (let x = 440; x <= 4450; x += 80) rope.push([x, bridgeY(x) - 44]);
    line(c, rope, '#a8794a', 3);
    for (let x = 440; x <= 4400; x += 80) line(c, [[x, bridgeY(x) - 44], [x, bridgeY(x) + 4]], '#a8794a', 2.5);
    for (const x of [2348, 2486]) line(c, [[x, 530], [x, bridgeY(x) + 2]], '#7a4a2e', 9);
  },
};
