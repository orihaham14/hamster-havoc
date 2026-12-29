import { rnd, rint, pick, len } from '../core.js';
import { BOUNCE } from '../terrain.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Cell colours, from `colors.mats`.
const WAFER = 4; const DOUGH = 5; const ICING = 6; const CHOC = 7; const CANE = 8; const MINT = 9; const STEEL = 10; const COPPER = 11; const RED = 12; const BLUE = 13; const LEMON = 14; const CREAM = 15;
const BALLS = [RED, BLUE, LEMON, MINT, CREAM];
const FLOOR = 1400;
const RIVER = [2150, 2700];
const TUNNELS = [
  [[720, 1380], [860, 1455], [1300, 1452], [1900, 1455], [2040, 1380]],
  [[2770, 1380], [2900, 1455], [3400, 1450], [3900, 1455], [4150, 1455], [4280, 1380]],
];
/** Donut towers: the middle of each, and its donuts as [height, size, floor of the filling]. */
const TOWERS = [960, 3440];
const DONUTS = [[1372, 106, 1400], [1162, 106, 1190], [952, 106, 980], [742, 100, 770]];
const BEANS = [[2300, 1040], [2540, 1040], [2420, 790], [4330, 700], [4500, 820], [4660, 690], [1900, 800]];

function stroke(T, x0, y0, x1, y1, r, v) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / (n || 1), y0 + ((y1 - y0) * i) / (n || 1), r, v);
}
/** A walkway whose top runs from one point to the other. */
const link = (T, x0, y0, x1, y1, v = WAFER) => stroke(T, x0, y0 + 6, x1, y1 + 6, 6, v);
/** A candy cane from the floor at y0 up to the floor at y1. Its foot hangs just above the lower floor. */
function climb(T, x0, y0, x1, y1, v = CANE) {
  const y = y0 - 38;
  link(T, x0, y, x1, y1, v);
  T.rect(x1 > x0 ? x0 - 34 : x0, y, 34, 12, v);
}
const floorAt = (T, x0, x1, y, v = WAFER) => T.rect(x0, y, x1 - x0, 16, v);

/** A conveyor belt. After every round it carries whoever stands on it along. */
const conveyor = {
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    const on = sim.alive().some((h) => h.ground && Math.abs(h.x - g.x) < g.w / 2 && Math.abs(h.y - g.y) < 8);
    if (on) { g.run = 55; sim.emit('fx', { x: g.x, y: g.y + 14, n: 8, col: ['#fff3cf'], say: 'Clunk!', sfx: 'tick' }); }
    return on;
  },
  step(sim, g) {
    if (!g.run) return;
    g.run--;
    for (const h of sim.s.hams) {
      if (h.dead || !h.ground || Math.abs(h.x - g.x) >= g.w / 2 || Math.abs(h.y - g.y) >= 8) continue;
      sim.walk(h, 11, g.dir * 1.2, 5);
    }
  },
  busy: (g) => g.run > 0,
  draw(c, g, view) {
    const turn = view.time * (g.run ? 9 : 1) * g.dir; const half = g.w / 2;
    box(c, -half, 10, g.w, 18, 9, '#4a5563', INK, 2);
    for (let x = -half + 10; x <= half - 8; x += 30) { ell(c, x, 19, 6.5, 6.5, '#aebcc6', INK, 1.4); line(c, [[x, 19], [x + Math.cos(turn) * 5, 19 + Math.sin(turn) * 5]], INK, 1.6); }
    const off = ((turn * 4) % 26 + 26) % 26;
    for (let x = -half + 6 + off; x < half - 10; x += 26) line(c, [[x - 3 * g.dir, 9], [x + 3 * g.dir, 12], [x - 3 * g.dir, 15]], '#ffd23f', 2.4);
  },
};
/** A sugar cannon: climb in and it shoots you over the chocolate. */
const cannon = {
  label: 'Fire!',
  step(sim, g) {
    if (g.y > sim.s.water) { g.gone = true; sim.emit('splash', { x: g.x }); return; }
    if (sim.T.fits(g.x, g.y + 1, 10)) g.y += 2;
  },
  use(sim, g, h) {
    h.vx = g.dir * 6; h.vy = -9; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir;
    sim.emit('fx', { x: g.x + g.dir * 24, y: g.y - 20, n: 22, col: ['#ffffff', '#ffd0e4', '#ffe98a'], v: [1, 4], say: 'Fwoomp!', shake: 4, sfx: 'boom' });
    return true;
  },
  draw(c, g) {
    c.scale(g.dir, 1);
    c.save(); c.translate(-2, -2); c.rotate(-0.9);
    box(c, -10, -15, 46, 30, 8, '#ff7eb6', INK, 2.4); for (const x of [0, 14]) box(c, x, -15, 7, 30, 1, '#fff', null); box(c, 32, -18, 10, 36, 4, '#ffc629', INK, 2);
    c.restore();
    ell(c, -8, 6, 11, 11, '#8a5229', INK, 2.4); ell(c, -8, 6, 3.5, 3.5, '#ffc629', INK, 1.2);
  },
};
/** A pinball bumper. Anything that flies into it hard is knocked away. */
const bumper = {
  step(sim, g) {
    for (const h of sim.s.hams) {
      if (h.dead || h.ground || h.boing >= 5) continue;
      const dx = h.x - g.x; const dy = h.y - g.y; const d = len(dx, dy);
      if (d > 37 || d < 1) continue;
      const nx = dx / d; const ny = dy / d;
      if (h.vx * nx + h.vy * ny > -2) continue;
      const out = Math.min(7, len(h.vx, h.vy) * 0.8 + 2.5);
      h.vx = nx * out; h.vy = ny * out; h.tumble = true; h.soft = false; h.boing++; g.at = sim.s.tick;
      sim.emit('boing', { x: h.x, y: h.y });
    }
  },
  draw(c, g, view) {
    const hit = g.at !== undefined && view.sim.s.tick - g.at < 14;
    const q = hit ? 31 : 26;
    ell(c, 0, 0, q + 6, q + 6, hit ? 'rgba(255,240,140,.55)' : 'rgba(255,255,255,.22)', null);
    ell(c, 0, 0, q, q, '#ff4f9a', INK, 2.6); ell(c, 0, 0, q * 0.66, q * 0.66, '#fff', INK, 1.6); ell(c, 0, 0, q * 0.36, q * 0.36, hit ? '#ffe14a' : '#5ad1ff', INK, 1.4);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + view.time; ell(c, Math.cos(a) * q * 0.83, Math.sin(a) * q * 0.83, 2.4, 2.4, '#fff', null); }
  },
};

export default {
  name: 'Candy Factory', theme: 'candy', w: 4800, h: 1600, big: 1, waterStep: 60,
  text: 'Conveyor belts roll after every round, sugar cannons launch you and bumpers bat you about.',
  parts: { conveyor, cannon, bumper },
  gear: [
    { kind: 'conveyor', x: 1330, y: 1389, w: 260, dir: 1 }, { kind: 'conveyor', x: 1750, y: 969, w: 250, dir: -1 },
    { kind: 'conveyor', x: 3150, y: 1179, w: 180, dir: -1 }, { kind: 'conveyor', x: 3760, y: 1389, w: 240, dir: -1 },
    { kind: 'cannon', x: 2085, y: 1389, dir: 1 }, { kind: 'cannon', x: 2755, y: 1389, dir: -1 },
    ...BEANS.map(([x, y]) => ({ kind: 'bumper', x, y })),
    { kind: 'pipe', x: 640, y: 1389, pair: 0 }, { kind: 'pipe', x: 1750, y: 549, pair: 0 },
    { kind: 'pipe', x: 3640, y: 1389, pair: 1 }, { kind: 'pipe', x: 360, y: 405, pair: 1 },
    { kind: 'pipe', x: 1600, y: 1469, pair: 2 }, { kind: 'pipe', x: 4680, y: 969, pair: 2 },
  ],
  colors: {
    sky: ['#ff9ac8', '#ffe8d4'], far: ['#f7a8c8', '#e98db5'], soil: ['#e3a862', '#cf8e48'], top: '#ff86bd', top2: '#d9559a', water: '#6b3a22', sun: '#ffffff', shape: 'clouds',
    mats: {
      4: ['#e9b566', '#ffdc9a', (x, y) => (x % 18 < 3 || y % 9 < 2 ? 0.82 : 1.03)],
      5: ['#d8934a', '#f6bd74', (x, y) => ((x * 7 + y * 13) % 97 < 6 ? 0.9 : 1)],
      6: ['#ff6fb0', '#ffb3d6', (x, y) => { const k = (Math.floor(x / 9) * 7 + Math.floor(y / 5) * 13) % 23; return k === 0 ? 1.4 : k === 5 ? 0.7 : 1; }],
      7: ['#7a4326', '#a8663c', (x, y) => (x % 34 < 3 || y % 34 < 3 ? 0.8 : 1)],
      8: ['#f4f0f0', '#ffffff', (x, y) => ((x + y) % 30 < 13 ? 0.62 : 1)],
      9: ['#4fd2a8', '#b0f5de'],
      10: ['#8b9bb0', '#d4deea', (x, y) => ((x % 48 < 5 && y % 48 < 5) ? 1.35 : 1)],
      11: ['#c9764a', '#f2ac7c', (x) => (x % 52 < 8 ? 1.22 : 1)],
      12: ['#e8434f', '#ff9aa0'], 13: ['#3f97e0', '#a6d6ff'], 14: ['#ffd02e', '#fff09a'], 15: ['#fff0dc', '#ffffff'],
      21: ['#8fe04a', '#d8ffa8', (x, y) => ((x + y * 2) % 58 < 12 ? 1.16 : 1)],
    },
    paint(c, n, w, h) {
      const r = (x, y, a, b, col) => { c.fillStyle = col; c.fillRect(x * w, y * h, a * w, b * h); };
      const blob = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x * w, y * h, q * h, 0, 7); c.fill(); };
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5a2b6e'); g.addColorStop(0.55, '#c25a8e'); g.addColorStop(1, '#ffc2a8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Tall factory windows.
        for (let i = 0; i < 8; i++) { const x = 0.02 + i * 0.128; r(x, 0.16, 0.07, 0.42, 'rgba(255,226,190,.42)'); blob(x + 0.035, 0.16, 0.062, 'rgba(255,226,190,.42)'); r(x + 0.033, 0.1, 0.004, 0.48, 'rgba(120,50,100,.5)'); r(x, 0.33, 0.07, 0.008, 'rgba(120,50,100,.5)'); }
      } else if (n === 1) {
        for (let i = 0; i < 6; i++) {
          const x = 0.03 + i * 0.172; const top = 0.42 + (i % 3) * 0.07;
          r(x, top, 0.09, 1, '#a04a7e'); blob(x + 0.045, top, 0.085, '#a04a7e'); r(x + 0.038, top - 0.22, 0.014, 0.2, '#8c3d70');
          for (let k = 0; k < 3; k++) blob(x + 0.022 + k * 0.022, top + 0.08, 0.012, '#ffd7a0');
        }
        r(0, 0.2, 1, 0.022, '#8c3d70');
      } else {
        for (let i = 0; i < 24; i++) blob(i / 23, 0.86 + ((i * 7) % 4) * 0.015, 0.085 + ((i * 5) % 3) * 0.018, i % 2 ? '#8f3a6a' : '#7d3160');
        r(0, 0.88, 1, 0.12, '#7d3160');
      }
    },
  },
  make(T, o) {
    T.rect(0, FLOOR, T.w, T.h - FLOOR, 1);
    T.rect(RIVER[0], FLOOR, RIVER[1] - RIVER[0], T.h - FLOOR, 0);
    // Jelly blocks as stepping stones over the chocolate.
    for (const x of [2210, 2370, 2535]) { T.rect(x, FLOOR, 90, T.h - FLOOR, MINT); T.rect(x, FLOOR, 90, 14, BOUNCE); }

    // The gumball machine: a cabinet with two floors under a glass globe.
    T.circle(360, 700, 285, CREAM); T.circle(360, 700, 269, 0);
    T.rect(170, 980, 380, 16, RED);
    for (const x of [170, 530]) { T.rect(x, 980, 20, 420, RED); T.rect(x, 1330, 20, 70, 0); T.rect(x, 1125, 20, 65, 0); }
    floorAt(T, 190, 530, 1190, STEEL);
    T.rect(330, 1190, 90, 16, 0); climb(T, 270, 1400, 424, 1190);
    floorAt(T, 213, 507, 930, STEEL);
    T.rect(296, 930, 104, 66, 0); T.rect(300, 955, 90, 45, 0); climb(T, 470, 1190, 300, 930);
    for (const x of [170, 500]) T.rect(x, 862, 50, 68, 0);
    T.rect(285, 415, 150, 16, RED);
    // Gumballs that fell out.
    for (const [x, y] of [[470, 930], [110, 1400], [640 - 560, 1400]]) T.circle(x, y - 14, rint(o, 13, 17), pick(o, BALLS));
    link(T, 522, 930, 872, 980);

    // Donut towers, each donut with a passage through its filling.
    for (const x of TOWERS) {
      for (const [cy, r] of DONUTS) {
        for (let i = -r; i <= r; i++) { const e = Math.floor(Math.sqrt(r * r - i * i)); T.rect(x + i, cy - e, 1, Math.min(2 * e, FLOOR - cy + e), DOUGH); }
        for (let i = -r; i <= r; i++) {
          const top = Math.round(cy - Math.sqrt(r * r - i * i));
          const drip = cy - r * 0.3 + (((i + 200) % 34) < 17 ? (i + 200) % 17 : 17 - ((i + 200) % 17));
          if (drip > top) T.rect(x + i, top, 1, drip - top, ICING);
        }
      }
      // The hole in the middle of each donut is the way through it.
      for (const [, r, floor] of DONUTS) { T.circle(x, floor - 30, 44, 0); T.rect(x - r - 20, floor - 52, 2 * r + 40, 52, 0); }
      T.rect(x - 110, FLOOR, 220, 12, 1);
      for (const [, r, floor] of DONUTS.slice(1)) floorAt(T, x - r, x + r, floor, CHOC);
      T.circle(x, 640, 9, RED);
    }
    // Up to the cherry on top of the left tower, and over to the lid of the globe.
    link(T, 935, 646, 505, 452, CANE);

    // The wafer hall.
    floorAt(T, 1150, 1650, 1190); floorAt(T, 1190, 2000, 980); floorAt(T, 1140, 1560, 770); floorAt(T, 1250, 1830, 560);
    for (const y of [1190, 980, 770]) link(T, 1040, y, 1200, y, CHOC);
    T.rect(1380, 1190, 90, 16, 0); climb(T, 1560, 1400, 1376, 1190);
    T.rect(1310, 980, 90, 16, 0); climb(T, 1224, 1190, 1404, 980);
    T.rect(1360, 770, 90, 16, 0); climb(T, 1530, 980, 1356, 770);
    T.rect(1350, 560, 90, 16, 0); climb(T, 1262, 770, 1444, 560);
    climb(T, 1150, 770, 990, 647);

    // A candy cane bridge over the river, up and down again.
    link(T, 1996, 980, 2420, 880, CANE); link(T, 2420, 880, 2804, 980, CANE);

    // The mixing room.
    floorAt(T, 2790, 3250, 1190, STEEL); floorAt(T, 2800, 3200, 980, STEEL); floorAt(T, 2860, 3170, 770, STEEL);
    T.rect(2940, 1190, 90, 16, 0); climb(T, 3120, 1400, 2936, 1190);
    T.rect(2910, 980, 90, 16, 0); climb(T, 2836, 1190, 3004, 980);
    T.rect(2960, 770, 90, 16, 0); climb(T, 3128, 980, 2956, 770);
    link(T, 3240, 1190, 3360, 1190, CHOC); link(T, 3190, 980, 3360, 980, CHOC); link(T, 3160, 770, 3360, 770, CHOC);
    // Up to a mint gantry and over the top of the right tower.
    floorAt(T, 2740, 3060, 570, MINT);
    T.rect(2870, 770, 30, 16, STEEL); climb(T, 3120, 770, 2980, 570); T.rect(2980, 570, 80, 16, MINT);
    link(T, 3056, 570, 3200, 600, MINT); link(T, 3200, 600, 3400, 652, MINT);

    // Pipes and wafers on the right.
    floorAt(T, 3640, 4300, 1190); floorAt(T, 3640, 4150, 980); floorAt(T, 3640, 4010, 770); floorAt(T, 3850, 4520, 560);
    for (const y of [1190, 980, 770]) link(T, 3520, y, 3650, y, CHOC);
    T.rect(4000, 1190, 90, 16, 0); climb(T, 4180, 1400, 3996, 1190);
    T.rect(3800, 980, 90, 16, 0); climb(T, 3724, 1190, 3894, 980);
    T.rect(3860, 770, 90, 16, 0); climb(T, 4036, 980, 3856, 770);
    T.rect(3850, 560, 90, 16, 0); climb(T, 3744, 770, 3944, 560);
    // The far ledges.
    climb(T, 4330, 1400, 4504, 1190);
    floorAt(T, 4500, 4770, 1190); floorAt(T, 4460, 4770, 980);
    T.rect(4560, 980, 90, 16, 0); climb(T, 4706, 1190, 4556, 980);
    T.rect(4772, 940, 28, 460, COPPER);
    // Copper pipes to crouch behind, and sweets lying about.
    for (const [x, y] of [[1700, 1400], [1900, 1190], [2950, 570], [4200, 560], [4400, 1400]]) {
      if (rnd(o) < 0.3) continue;
      if (y === 1190) continue;
      T.rect(x, y - 34, 30, 34, COPPER); T.rect(x - 5, y - 42, 40, 10, STEEL);
    }
    for (const [x0, x1, y] of [[1620, 1840, 1400], [1640, 1900, 980], [1590, 1700, 560], [3180, 3260, 1400], [4080, 4280, 560], [4040, 4240, 1190], [4440, 4520, 1400]]) {
      for (let x = x0 + rint(o, 0, 50); x < x1; x += rint(o, 90, 150)) {
        const k = rnd(o); const col = pick(o, BALLS);
        if (k < 0.35) T.circle(x, y - 13, rint(o, 13, 17), col);
        else if (k < 0.55) { T.rect(x - 16, y - 24, 32, 24, col); T.rect(x - 24, y - 18, 8, 12, col); T.rect(x + 16, y - 18, 8, 12, col); }
      }
    }
    // Jelly trampolines on the floor.
    for (const x of [1980, 2850, 4560, 4680]) { T.rect(x, FLOOR - 16, 56, 16, BOUNCE); }

    // Tunnels through the cake, then room at every part.
    for (const [r, v] of [[36, CHOC], [28, 0]]) {
      for (const path of TUNNELS) {
        for (let i = 1; i < path.length; i++) {
          const [[x0, y0], [x1, y1]] = [path[i - 1], path[i]];
          if (v) stroke(T, x0, Math.max(y0, 1440), x1, Math.max(y1, 1440), r, v); else stroke(T, x0, y0, x1, y1, r, v);
        }
      }
    }
    for (const g of this.gear) {
      if (g.kind === 'bumper') continue;
      if (g.kind === 'conveyor') { T.rect(g.x - g.w / 2, g.y + 11, g.w, 16, STEEL); continue; }
      T.rect(g.x - 30, g.y - 34, 60, 45, 0); T.rect(g.x - 30, g.y + 11, 60, 8, g.y > 1420 ? CHOC : g.y > 1300 ? 1 : g.y < 420 ? RED : WAFER);
    }
  },
  back(c) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const dot = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
    const cane = (x, y, hgt) => {
      c.lineCap = 'round';
      for (const [col, dash] of [['#fff2f4', []], ['#e2506a', [20, 22]]]) { c.strokeStyle = col; c.lineWidth = 30; c.setLineDash(dash); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - hgt); c.arc(x + 46, y - hgt, 46, Math.PI, Math.PI * 1.95); c.stroke(); }
      c.setLineDash([]);
    };
    // Overhead pipes and their drips.
    for (const [y, col, hi] of [[150, '#b0587c', '#d27fa0'], [300, '#8e5590', '#ae77ad']]) { r(0, y, 4800, 44, col); r(0, y + 7, 4800, 9, hi); for (let x = 120; x < 4800; x += 310) { r(x, y - 8, 34, 60, '#7a4474'); } }
    for (const x of [1500, 2420, 3900]) { r(x - 34, 190, 68, 150, '#7a4474'); poly(c, [[x - 70, 340], [x + 70, 340], [x + 44, 390], [x - 44, 390]], '#8e5590', INK, 3); }
    // A chocolate fall into the river.
    r(2398, 390, 44, 1210, 'rgba(122,67,38,.82)'); r(2406, 390, 9, 1210, 'rgba(180,114,70,.8)');
    // Gears on the wall.
    for (const [x, y, q] of [[1760, 260, 90], [1880, 340, 56], [3280, 420, 120], [4520, 300, 100]]) {
      for (let i = 0; i < 10; i++) dot(x + Math.cos(i * 0.628) * q, y + Math.sin(i * 0.628) * q, q * 0.18, '#a05a8c');
      dot(x, y, q, '#a05a8c'); dot(x, y, q * 0.6, '#c3789f'); dot(x, y, q * 0.2, '#7a4474');
    }
    cane(700, 1400, 620); cane(2060, 1400, 430); cane(3660, 1400, 880); cane(4600, 940, 380);
    // The hall and the mixing room behind their floors.
    r(1190, 576, 610, 824, 'rgba(255,214,150,.55)');
    for (let x = 1220; x < 1800; x += 120) for (let y = 620; y < 1340; y += 210) { box(c, x, y, 66, 90, 30, '#ffe9c4', '#c98a55', 6); dot(x + 33, y + 55, 17, '#ff9ac0'); }
    r(2800, 586, 420, 814, 'rgba(150,170,200,.5)');
    box(c, 2860, 1000, 300, 170, 60, '#b9c6d8', '#6f7f96', 8); box(c, 2880, 1030, 260, 36, 14, '#ff9ac0', null);
    line(c, [[3010, 790], [3010, 1010]], '#6f7f96', 18); line(c, [[2975, 1010], [3045, 1010]], '#6f7f96', 14);
    r(3660, 576, 620, 824, 'rgba(255,190,200,.45)');
    for (let x = 3700; x < 4260; x += 140) { r(x, 576, 22, 824, '#c97b56'); r(x + 4, 576, 6, 824, '#e8a47c'); }
    // Donut fillings.
    for (const x of TOWERS) for (const [, q, floor] of DONUTS) { r(x - q + 14, floor - 54, 2 * q - 28, 54, 'rgba(168,69,110,.8)'); dot(x, floor - 30, 46, '#8a2f5c'); }
    // The gumball machine: glass, gumballs and the coin slot.
    dot(360, 700, 270, 'rgba(190,232,255,.5)');
    const cols = ['#e8434f', '#3f97e0', '#ffd02e', '#4fd2a8', '#ff86bd', '#b06be0'];
    for (let i = 0; i < 120; i++) {
      const x = 130 + ((i * 89) % 462); const y = 500 + ((i * 53) % 430) + (i % 7) * 4;
      if ((x - 360) * (x - 360) + (y - 700) * (y - 700) > 240 * 240 || y < 610 + Math.abs(x - 360) * 0.2) continue;
      dot(x, y, 26, cols[i % 6]); dot(x - 8, y - 9, 7, 'rgba(255,255,255,.65)');
    }
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 16; c.beginPath(); c.arc(360, 700, 230, 3.5, 4.4); c.stroke();
    r(190, 996, 340, 404, '#b7324a'); box(c, 300, 1240, 120, 110, 18, '#ffd02e', INK, 5); box(c, 346, 1256, 28, 64, 8, '#7a4a22', null);
    // The chocolate river.
    r(RIVER[0], 1505, RIVER[1] - RIVER[0], 95, '#6b3a22');
    for (let x = RIVER[0] + 20; x < RIVER[1] - 60; x += 90) { r(x, 1512, 46, 5, '#8d5230'); r(x + 40, 1530, 34, 4, '#8d5230'); }
    // Cake seen inside the tunnels.
    r(0, 1412, RIVER[0], 188, '#8a4a2e'); r(RIVER[1], 1412, 4800 - RIVER[1], 188, '#8a4a2e');
    for (let i = 0; i < 90; i++) { const x = (i * 431) % 4800; if (x > RIVER[0] - 10 && x < RIVER[1] + 10) continue; dot(x, 1430 + ((i * 47) % 150), 4 + (i % 3), cols[i % 6]); }
    // Lollipops.
    for (const [x, y, q, col] of [[1120, 420, 66, '#ff86bd'], [2060, 560, 52, '#4fd2a8'], [2760, 380, 70, '#ffd02e'], [4200, 380, 60, '#3f97e0']]) {
      line(c, [[x, y], [x, y + 230]], '#fff6e8', 14);
      dot(x, y, q, col); c.strokeStyle = '#fff'; c.lineWidth = 10; c.beginPath(); for (let a = 0; a < 15; a += 0.3) { const k = (a / 15) * q * 0.9; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.stroke();
    }
  },
};
