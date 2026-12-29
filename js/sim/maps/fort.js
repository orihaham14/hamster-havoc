import { rnd, rint, clamp } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Two pillow forts in a bedroom at night. Everything is built twice, mirrored, so it is fair.
const W = 5000; const H = 1600; const G = 1180;
// Cell colours, from `colors.mats` below. Walls, quilts and pillows come in both team colours.
const BOARD = 4; const WALL = [5, 6]; const QUILT = [7, 8]; const PILLOW = [9, 14]; const BLOCK = 10; const BOOK = 11; const RULER = 12; const CARD = 13;
const HONEY = 22;

/** Draws one half of the map; side 1 is the mirror image. */
function half(T, side) {
  const X = (x) => (side ? W - x : x);
  const rect = (x, y, w, h, v) => T.rect(side ? W - x - w : x, y, w, h, v);
  const circle = (x, y, r, v) => T.circle(X(x), y, r, v);
  const ramp = (x0, y0, x1, y1, v, thick = 14) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let i = 0; i <= n; i++) circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
  };
  /** A ramp whose foot hangs just above the floor y0, so hamsters can walk under it and hop on. */
  const stairs = (x0, y0, x1, y1, v = RULER) => {
    ramp(x0, y0 - 38, x1, y1, v);
    rect(x1 > x0 ? x0 - 34 : x0, y0 - 44, 34, 12, v);
  };
  return { rect, circle, ramp, stairs };
}

/** A lift outside a wall. The button sends it to the next stop. Also used by the Great Cage. */
export const hoist = {
  label: 'Lift',
  box: (g) => ({ x: g.x - 36, y: g.y + 12, w: 72, h: 12 }),
  use(sim, g) {
    if (g.to !== g.y) return false;
    g.from = g.y;
    g.to = g.stops[(g.stops.indexOf(g.y) + 1) % g.stops.length];
    sim.emit('tick', { x: g.x, y: g.y });
    return true;
  },
  busy: (g) => g.to !== g.y,
  step(sim, g) {
    if (g.to === g.y) return;
    const dy = clamp(g.to - g.y, -2, 2);
    const hit = sim.shift(g, 0, dy).filter((h) => Math.abs(h.x - g.x) < 50 && Math.abs(h.y - g.y - 18) < 32);
    if (!hit.length) return;
    // Somebody is in the way: go back, and if that is blocked too, stop where it is.
    sim.shift(g, 0, -dy);
    if (g.from !== undefined && g.from !== g.to) { const back = g.from; g.from = g.to; g.to = back; g.bumps = (g.bumps || 0) + 1; }
    if (g.bumps > 1) { g.to = g.y; g.bumps = 0; }
  },
  draw(c, g) {
    const top = g.stops.reduce((a, b) => Math.min(a, b)) - 70;
    line(c, [[-32, top - g.y], [-32, 14]], '#d9c9a0', 2.5); line(c, [[32, top - g.y], [32, 14]], '#d9c9a0', 2.5);
    ell(c, -32, top - g.y, 7, 7, '#8d99a3'); ell(c, 32, top - g.y, 7, 7, '#8d99a3');
    box(c, -36, 12, 72, 12, 3, '#e8a64a', INK, 2);
    for (const x of [-24, -4, 16]) line(c, [[x, 15], [x + 9, 21]], '#8a5a22', 2.4);
    ell(c, 0, 18, 4, 4, g.to !== g.y ? '#ff4b55' : '#7ed957', INK, 1.2);
  },
};

/** A spoon catapult on the battlements. It throws a hamster toward the middle, and lands it softly. */
const catapult = {
  label: 'Fling',
  step(sim, g) {
    if (g.y > sim.s.water) { g.gone = true; sim.emit('splash', { x: g.x }); return; }
    if (g.shot > 0) g.shot--;
    if (sim.T.fits(g.x, g.y + 1, 10)) g.y += 2;
  },
  use(sim, g, h) {
    h.vx = g.dir * 7; h.vy = -10; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir; g.shot = 30;
    sim.emit('toast', { x: g.x, y: g.y });
    sim.emit('fx', { x: g.x, y: g.y, n: 6, col: ['#fff', '#ffd23f'], say: 'WHEEE!' });
    return true;
  },
  draw(c, g) {
    c.scale(g.dir, 1);
    poly(c, [[-16, 11], [-4, -6], [4, -6], [16, 11]], '#a8653a', INK, 1.8);
    c.save(); c.translate(0, -2); c.rotate(g.shot > 0 ? 0.6 : -0.45);
    box(c, -34, -3, 40, 6, 3, '#d8dee4', INK, 1.6); ell(c, -34, -1, 11, 7, '#eef2f5', INK, 1.6); c.restore();
    ell(c, 0, -3, 3.4, 3.4, '#ffc629'); box(c, -22, 9, 44, 4, 2, '#7a4a22');
  },
};

export default {
  name: 'Fort Fluff', theme: 'fortfluff', w: W, h: H, big: 1, waterStep: 80, throw: 1.35, barrels: 6, traps: 4,
  text: 'Two pillow forts at night, and shots fly farther here. Ride the lifts, fling yourself off the catapults, and mind the honey moats.',
  sides: [[280, 1280], [3720, 4720]],
  colors: {
    sky: ['#171a45', '#4a2f66'], far: ['#2c2458', '#231c48'], soil: ['#54373b', '#4d3136'], top: '#b9825a', top2: '#8d5c3c', water: '#3d6fd6', sun: null, shape: 'hills',
    mats: {
      [BOARD]: ['#c58a52', '#f0c088', (x, y) => ((x + (Math.floor(y / 14) % 2) * 60) % 120 < 3 || y % 14 < 2 ? 0.76 : 1)],
      [WALL[0]]: ['#d9604c', '#ffa58c', (x) => (x % 10 < 4 ? 0.88 : 1)],
      [WALL[1]]: ['#4c7fd4', '#97c4ff', (x) => (x % 10 < 4 ? 0.88 : 1)],
      [QUILT[0]]: ['#e8685e', '#ffc1b0', (x, y) => ((Math.floor(x / 16) + Math.floor(y / 16)) % 2 ? 0.84 : 1)],
      [QUILT[1]]: ['#5a9be6', '#c4e2ff', (x, y) => ((Math.floor(x / 16) + Math.floor(y / 16)) % 2 ? 0.84 : 1)],
      [PILLOW[0]]: ['#ffc9c0', '#fff0ea', (x, y) => ((x + y) % 26 < 2 || (x - y + 26000) % 26 < 2 ? 0.86 : 1)],
      [PILLOW[1]]: ['#bcdcff', '#eef7ff', (x, y) => ((x + y) % 26 < 2 || (x - y + 26000) % 26 < 2 ? 0.86 : 1)],
      [BLOCK]: ['#f4b731', '#ffe58a', (x, y) => (x % 44 < 4 || y % 40 < 4 ? 0.78 : 1)],
      [BOOK]: ['#4fa06a', '#a6e0a0', (x, y) => (y % 22 < 4 ? 1.35 : y % 22 < 6 ? 0.7 : 1)],
      [RULER]: ['#e9bd68', '#fff0b8', (x, y) => ((x + y) % 14 < 2 ? 0.78 : 1)],
      [CARD]: ['#b98a5c', '#e0b98a', (x) => (x % 12 < 4 ? 0.88 : 1)],
    },
    paint(c, n, w, h) {
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#141740'); g.addColorStop(0.7, '#3c2a63'); g.addColorStop(1, '#6a3b66'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,236,170,${0.12 + (i % 6) / 14})`; const x = (i * 733) % w; const y = (i * 389) % (h * 0.85); const r = 1 + (i % 4); c.beginPath(); c.moveTo(x, y - r * 2); c.lineTo(x + r / 2, y - r / 2); c.lineTo(x + r * 2, y); c.lineTo(x + r / 2, y + r / 2); c.lineTo(x, y + r * 2); c.lineTo(x - r / 2, y + r / 2); c.lineTo(x - r * 2, y); c.lineTo(x - r / 2, y - r / 2); c.fill(); }
        // The window, with the moon.
        c.fillStyle = '#0c1233'; c.fillRect(470, 90, 340, 260);
        const q = c.createRadialGradient(690, 175, 20, 690, 175, 150); q.addColorStop(0, '#fff6cf'); q.addColorStop(0.3, '#fff3b0'); q.addColorStop(0.32, 'rgba(255,243,176,.25)'); q.addColorStop(1, 'rgba(255,243,176,0)'); c.fillStyle = q; c.fillRect(470, 90, 340, 260);
        c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) c.fillRect(480 + ((i * 197) % 320), 100 + ((i * 89) % 240), 2, 2);
        c.strokeStyle = '#d9c3a0'; c.lineWidth = 12; c.strokeRect(470, 90, 340, 260); c.lineWidth = 7; c.beginPath(); c.moveTo(640, 90); c.lineTo(640, 350); c.moveTo(470, 220); c.lineTo(810, 220); c.stroke();
        for (const [x, d] of [[440, 1], [840, -1]]) { c.fillStyle = '#8e3d68'; c.beginPath(); c.moveTo(x, 60); c.quadraticCurveTo(x + d * 70, 190, x + d * 8, 400); c.lineTo(x - d * 50, 400); c.lineTo(x - d * 40, 60); c.fill(); }
        return;
      }
      c.fillStyle = n === 1 ? '#2b2152' : '#1f1a40';
      if (n === 1) {
        // A bed and a wardrobe.
        c.beginPath(); c.roundRect(40, 420, 46, 300, 14); c.roundRect(60, 520, 360, 80, 30); c.roundRect(90, 480, 120, 60, 28); c.rect(380, 540, 34, 180); c.fill();
        c.beginPath(); c.roundRect(980, 250, 210, 480, 12); c.fill(); c.fillStyle = '#3a2e66'; c.fillRect(996, 270, 84, 420); c.fillRect(1090, 270, 84, 420);
      } else {
        c.fillRect(0, 650, w, 70);
        for (let i = 0; i < 9; i++) { const x = 40 + i * 150 + ((i * 53) % 40); if (i % 3 === 0) { c.beginPath(); c.arc(x, 640, 42, 0, 7); c.arc(x - 30, 602, 16, 0, 7); c.arc(x + 30, 602, 16, 0, 7); c.fill(); } else if (i % 3 === 1) { c.fillRect(x - 30, 590, 60, 60); c.fillRect(x - 18, 548, 40, 42); } else { c.beginPath(); c.moveTo(x, 540); c.lineTo(x + 30, 650); c.lineTo(x - 30, 650); c.fill(); } }
      }
    },
  },
  parts: { hoist, catapult },
  gear: [
    { kind: 'hoist', x: 1298, y: 1168, to: 1168, stops: [1168, 1048, 928, 808] },
    { kind: 'hoist', x: W - 1298, y: 1168, to: 1168, stops: [1168, 1048, 928, 808] },
    { kind: 'catapult', x: 1080, y: 808, dir: 1 }, { kind: 'catapult', x: W - 1080, y: 808, dir: -1 },
  ],
  make(T, o) {
    T.rect(0, G, W, H - G, 1);
    T.rect(0, G, W, 22, BOARD);
    // Seeded choices, the same for both sides.
    const a = rint(o, -30, 30); const b = rint(o, -20, 30); const tall = rnd(o) < 0.5; const extra = rnd(o) < 0.6; const c = rint(o, -30, 20);
    // Underground: cellars, the tunnel between them and the room under the middle.
    T.rect(290, 1202, 940, 138, 0); T.rect(W - 1230, 1202, 940, 138, 0);
    T.rect(1220, 1272, W - 2440, 68, 0);
    T.rect(2200, 1202, 600, 138, 0);
    for (let side = 0; side < 2; side++) {
      const S = half(T, side); const wall = WALL[side]; const quilt = QUILT[side]; const pillow = PILLOW[side];
      // Cellar stairs, and crates of snacks down there.
      S.rect(1022, G, 90, 22, 0); S.stairs(1000, 1340, 1120, 1186);
      S.rect(420 + a, 1306, 44, 34, BLOCK); S.rect(640 - a, 1312, 60, 28, BOOK);

      // Walls with a back door, a gate, and windows that open onto the lift.
      S.rect(260, 820, 28, 360, wall); S.rect(260, 1116, 28, 64, 0); S.rect(260, 990, 28, 44, 0); S.rect(260, 870, 28, 44, 0);
      S.rect(1232, 820, 28, 360, wall); S.rect(1232, 1110, 28, 70, 0); S.rect(1232, 1000, 28, 60, 0); S.rect(1232, 880, 28, 60, 0);
      S.rect(288, 1060, 944, 14, quilt); S.rect(288, 940, 944, 14, quilt); S.rect(260, 820, 1000, 16, quilt);
      // Ramps between the floors.
      S.rect(722, 1060, 90, 14, 0); S.stairs(700, G, 820, 1066);
      S.rect(448, 940, 90, 14, 0); S.stairs(560, 1060, 440, 946);
      S.rect(922, 820, 90, 16, 0); S.stairs(900, 940, 1020, 826);
      // Room walls with doorways: the treasure room is at the back of the ground floor.
      S.rect(520, 1074, 18, 48, wall); S.rect(980, 954, 16, 48, wall); S.rect(700, 834, 16, 48, wall);
      // Furniture to hide behind.
      S.rect(316, 1150, 56, 30, BLOCK); S.circle(1110, 1060, 24, pillow); S.rect(1080, 1060, 60, 14, quilt);
      S.rect(320 + b, 912, 54, 28, BOOK); S.circle(610 + a, 940, 22, pillow); S.rect(588 + a, 940, 44, 14, quilt);
      S.rect(640 + b, 1032, 30, 28, BLOCK); S.rect(1090 - b, 912, 40, 28, BLOCK);

      // Battlements, with pillows for cover.
      S.rect(1150, 794, 26, 26, wall); S.rect(1196, 794, 26, 26, wall);
      S.circle(850, 824, 30, pillow); S.rect(814, 820, 72, 16, quilt);

      // The tower, two more storeys at the back.
      S.rect(260, 590, 28, 230, wall); S.rect(532, 590, 28, 230, wall);
      S.rect(532, 762, 28, 58, 0); S.rect(532, 640, 28, 52, 0); S.rect(260, 640, 28, 40, 0); S.rect(260, 750, 28, 40, 0);
      S.rect(288, 700, 272, 14, quilt); S.rect(260, 590, 300, 14, quilt);
      S.stairs(700, 820, 560, 706); S.rect(532, 640, 28, 60, 0);
      S.stairs(466, 700, 376, 596); S.rect(388, 590, 90, 14, 0);
      for (const x of [260, 322, 534]) S.rect(x, 564, 26, 26, wall);

      // No-man's land: pillows, blocks, a shelf on strings and a high shelf.
      for (let x = -70; x <= 70; x++) { const k = 1 - (x * x) / 4900; const h = Math.round((tall ? 40 : 30) * Math.sqrt(k)); S.rect(1420 + c + x, G - h, 1, h + 2, pillow); }
      S.stairs(1500, G, 1600, 1006); S.rect(1600, 1000, 200, 16, BOARD);
      S.stairs(1760, 1000, 1840, 886); S.rect(1840, 880, 130 + b, 14, BOOK);
      S.rect(1690 + a, 1140, 44, 40, BLOCK); if (extra) S.rect(1602, 970, 34, 30, BLOCK);
      S.circle(1690, 996, 18, pillow); S.rect(1668, 1000, 44, 16, BOARD);

      // The honey moat and the bridge over it.
      for (let x = 1870; x <= 2070; x++) { const d = Math.min(58, Math.min(x - 1870, 2070 - x) * 1.1); S.rect(x, G - 2, 1, d + 2, 0); if (d > 20) S.rect(x, G + d, 1, 12, HONEY); }
      S.stairs(1800, G, 1884, 1116); S.rect(1880, 1110, 180, 12, RULER); S.stairs(2140, G, 2056, 1116);
      S.rect(1950, 1086, 30 + a / 2, 24, BOOK);

      // The central tower of books, shared by both halves.
      S.rect(2356, 956, 20, 150, CARD);
      S.stairs(2180, G, 2340, 946, BOOK); S.rect(2340, 940, 161, 16, BOOK);
      S.stairs(2360, 940, 2436, 856); S.rect(2440, 850, 61, 14, CARD);
      S.rect(2480, 814, 21, 36, BLOCK);
      // Ramps up out of the room under the middle.
      S.rect(2382, G, 90, 22, 0); S.stairs(2360, 1340, 2480, 1186);
      S.rect(2230, 1310, 46, 30, BLOCK);
      // A shoe box at the back of the fort.
      S.rect(110, 1150, 100, 30, CARD);
    }
    // Room to stand at every lift and catapult.
    for (const g of this.gear) { if (g.kind === 'catapult') T.rect(g.x - 30, g.y - 34, 60, 45, 0); else T.rect(g.x - 34, g.y - 30, 68, 42, 0); }
  },
  back(c, view) {
    const t = view.time || 0;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // A giant teddy bear watches from behind the middle.
    const fur = '#8a5f55'; const fur2 = '#b4877a';
    for (const [x, y, rx, ry, col] of [[2500, 1060, 190, 170, fur], [2330, 1150, 90, 60, fur], [2670, 1150, 90, 60, fur], [2380, 600, 62, 62, fur], [2620, 600, 62, 62, fur], [2380, 600, 34, 34, fur2], [2620, 600, 34, 34, fur2], [2500, 720, 160, 150, fur], [2500, 780, 72, 54, fur2], [2500, 1080, 110, 110, fur2]]) ell(c, x, y, rx, ry, col, null);
    for (const x of [2440, 2560]) { ell(c, x, 700, 13, 15, '#20141c', null); ell(c, x + 4, 694, 4, 4, '#fff', null); }
    ell(c, 2500, 760, 22, 15, '#3a2228', null); line(c, [[2500, 772], [2500, 796], [2478, 806]], '#3a2228', 5); line(c, [[2500, 796], [2522, 806]], '#3a2228', 5);
    poly(c, [[2500, 868], [2420, 836], [2420, 900]], '#d94f7a', null); poly(c, [[2500, 868], [2580, 836], [2580, 900]], '#d94f7a', null); ell(c, 2500, 868, 20, 20, '#ff6f9c', null);
    // Underground.
    for (const x of [290, W - 1230]) r(x, 1202, 940, 138, '#3a2430');
    r(1220, 1272, W - 2440, 68, '#2a1a26'); r(2200, 1202, 600, 138, '#43283a');
    for (let x = 1330; x < 3700; x += 190) { r(x, 1272, 14, 68, '#5a3a30'); ell(c, x + 80, 1284, 5, 5, `rgba(255,214,120,${0.7 + Math.sin(t * 3 + x) * 0.2})`, null); }
    // Stacks of books and letter blocks behind the middle shelves, and a toy train.
    for (let side = 0; side < 2; side++) {
      c.save(); if (side) { c.translate(W, 0); c.scale(-1, 1); }
      let y = 1180;
      for (const [w, h, col] of [[190, 34, '#6a4a86'], [170, 30, '#3f6f7a'], [200, 36, '#8a4a5a'], [150, 32, '#56588c'], [176, 30, '#7a6a4a']]) { box(c, 1700 - w / 2 + (h % 7) * 4, y - h, w, h, 4, col, '#241a3a', 3); r(1700 - w / 2 + 14, y - h + 8, w - 36, 4, 'rgba(255,240,200,.35)'); y -= h; }
      for (const [x, yy, col, ch] of [[1350, 1118, '#7a5a9a', 'A'], [1404, 1126, '#4a8a7a', 'B'], [1374, 1066, '#9a5a5a', 'C'], [2100, 1126, '#8a7a4a', 'D']]) { box(c, x, yy, 52, 54, 6, col, '#241a3a', 3); c.fillStyle = 'rgba(255,240,210,.7)'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(ch, x + 26, yy + 38); }
      for (const [x, col] of [[2130, '#8a4a4a'], [2212, '#4a6a9a']]) { box(c, x, 1128, 70, 34, 8, col, '#241a3a', 3); box(c, x + 8, 1104, 26, 26, 4, col, '#241a3a', 3); for (const q of [16, 54]) ell(c, x + q, 1167, 13, 13, '#2a2040', '#c9b98a', 3); }
      c.restore();
    }
    // Strings holding the shelves in the middle.
    for (const x of [1610, 1790, 1850, 1960]) for (const q of [x, W - x]) line(c, [[q, 300], [q, x > 1820 ? 886 : 1006]], 'rgba(230,215,180,.35)', 2.5);
    for (const q of [2444, 2556]) r(q - 3, 956, 6, 150, 'rgba(230,215,180,.25)');
    for (let side = 0; side < 2; side++) {
      const col = side ? ['#2f4a80', '#3a5a9a', '#1f8fff', '#9fd2ff'] : ['#7c3440', '#98434c', '#ff5d3b', '#ffb199'];
      c.save(); if (side) { c.translate(W, 0); c.scale(-1, 1); }
      // Blanket walls inside, with patches.
      r(288, 836, 944, 344, col[0]); r(288, 604, 244, 216, col[0]);
      for (let y = 860; y < 1180; y += 120) for (let x = 320; x < 1200; x += 150) { r(x, y, 56, 56, col[1]); c.setLineDash([6, 5]); c.strokeStyle = col[3]; c.globalAlpha = 0.4; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, 48, 48); c.globalAlpha = 1; c.setLineDash([]); }
      // Treasure room: a chest and a heap of seeds and coins.
      r(288, 1074, 232, 106, '#4a2b3c');
      box(c, 396, 1132, 76, 48, 6, '#9a5a2c', INK, 2.5); box(c, 396, 1118, 76, 22, 10, '#b56d35', INK, 2.5); box(c, 428, 1134, 12, 16, 3, '#ffd23f');
      for (let i = 0; i < 22; i++) ell(c, 300 + ((i * 41) % 200), 1176 - ((i * 7) % 13), 8, 5, i % 3 ? '#ffc629' : '#ffe58a', '#a8771a', 1.2);
      c.globalAlpha = 0.18 + Math.sin(t * 2) * 0.06; ell(c, 420, 1140, 110, 60, '#ffd23f', null); c.globalAlpha = 1;
      // Drawings pinned up, and lanterns.
      for (const [x, y] of [[860, 870], [600, 980], [900, 1096]]) { box(c, x, y, 62, 46, 3, '#f6ecd4'); ell(c, x + 20, y + 24, 11, 10, col[2], null); line(c, [[x + 36, y + 36], [x + 46, y + 14], [x + 56, y + 36]], '#4a7a3a', 3); }
      for (const [x, y] of [[660, 854], [360, 974], [1150, 1090], [420, 724]]) { line(c, [[x, y - 18], [x, y]], INK, 2); ell(c, x, y + 10, 34, 30, 'rgba(255,200,90,.16)', null); box(c, x - 8, y, 16, 20, 5, '#ffd873'); }
      // Fairy lights under the battlements and round the tower.
      const lamp = ['#ffd23f', '#ff7eb6', '#7ed957', '#6fc0ff'];
      for (const [x0, x1, y] of [[292, 1228, 840], [292, 528, 608]]) for (let x = x0; x < x1 - 60; x += 120) { c.strokeStyle = '#2c5a3c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 60, y + 34, x + 120, y); c.stroke(); for (let i = 1; i < 4; i++) { const u = i / 4; const yy = y + 68 * u * (1 - u) + 5; const k = lamp[(i + x) % 4]; ell(c, x + 120 * u, yy, 9, 9, `${k}44`, null); ell(c, x + 120 * u, yy, 3.4, 4.6, k, null); } }
      // Flag on the tower.
      line(c, [[300, 564], [300, 440]], '#d9c9a0', 6);
      const f = Math.sin(t * 3) * 6; poly(c, [[303, 442], [350, 452 + f], [396, 448 - f], [396, 494 - f], [350, 498 + f], [303, 488]], col[2], INK, 2); ell(c, 345, 470 + f * 0.6, 11, 9, col[3], null);
      for (const x of [337, 345, 353]) ell(c, x, 458 + f * 0.6, 3.4, 4.4, col[3], null);
      c.restore();
    }
  },
};
