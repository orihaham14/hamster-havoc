import { rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1, ground } from './lib.js';
import { hoist } from './fort.js';

// Inside a very big hamster cage.
const W = 4800; const H = 1700; const FL = 1480;
// Cell colours, from `colors.mats` below.
const SHAVE = 4; const TRAY = 5; const ORANGE = 6; const GREEN = 7; const PINK = 8; const YELLOW = 9; const RED = 10; const BLUE = 11; const LADDER = 12; const HOUSE = 13; const ROOF = 14; const CERAMIC = 15; const METAL = 16; const SEED = 17; const BARK = 18;

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** A ladder from the floor at y0 to a shelf edge at x1, whose foot hangs so hamsters can walk under it. */
function ladder(T, x0, y0, x1, y1) {
  ramp(T, x0, y0 - 38, x1, y1 + 6, LADDER);
  T.rect(x1 > x0 ? x0 - 34 : x0, y0 - 44, 34, 12, LADDER);
}
const shelf = (T, x0, x1, y, v) => { T.rect(x0, y, x1 - x0, 22, v); };
const TUBES = [
  [YELLOW, [[945, 657], [1150, 590], [1500, 600], [1806, 757]]],
  [RED, [[2996, 757], [3304, 657]]],
  [BLUE, [[746, 457], [960, 385], [1750, 385], [2154, 537]]],
  [BLUE, [[3620, 1457], [3960, 1457]]],
  [RED, [[4180, 1457], [4440, 1457]]],
];
/** Hollow plastic tubes along lists of points. All shells go first, so joins stay open. */
function tubes(T, list) {
  const walk = (pts, fn) => {
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = pts[k - 1]; const [c, d] = pts[k];
      const n = Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)) / 2);
      for (let i = 0; i <= n; i++) fn(a + ((c - a) * i) / n, b + ((d - b) * i) / n);
    }
  };
  for (const [v, pts] of list) walk(pts, (x, y) => T.circle(x, y, 35, v));
  for (const [, pts] of list) {
    walk(pts, (x, y) => T.circle(x, y, 23, 0));
    // Open both mouths.
    for (const [p, q] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) {
      const dx = p[0] - q[0]; const dy = p[1] - q[1]; const l = Math.sqrt(dx * dx + dy * dy);
      for (let d = 0; d <= 34; d += 2) T.circle(p[0] + (dx / l) * d, p[1] + (dy / l) * d, 23, 0);
    }
  }
}

/** The exercise wheel: hop in, and it flings you out the way you are facing. */
const wheel = {
  label: 'Spin',
  use(sim, g, h) {
    h.vx = h.face * 8.5; h.vy = -8.5; h.ground = false; h.tumble = false; h.soft = true;
    g.spun = sim.s.tick; g.dir = h.face;
    sim.emit('toast', { x: g.x, y: g.y });
    sim.emit('fx', { x: g.x, y: g.y, n: 12, col: ['#f8dc9d', '#fff'], say: 'WHIRRR!' });
    return true;
  },
  draw(c, g) {
    box(c, -30, 9, 60, 7, 3, '#ff7a3d', INK, 1.8);
    for (const x of [-12, 0, 12]) line(c, [[x - 4, 10], [x + 2, 13], [x - 4, 15]], '#fff', 1.8);
  },
};

export default {
  name: 'The Great Cage', theme: 'greatcage', w: W, h: H, big: 1, waterStep: 90,
  text: 'Plastic tubes, ladders and a lift. Spin the exercise wheel to fling yourself across.',
  colors: {
    sky: ['#bfe6dc', '#fdf6df'], far: ['#b4cfbd', '#9dbdaa'], soil: ['#c99555', '#bd8a4c'], top: '#f8dc9d', top2: '#d3a35a', water: '#5aa9c9', sun: null, shape: 'bars',
    mats: {
      [SHAVE]: ['#eec37c', '#ffe6ae', (x, y) => { const a = (x + ((y * 7) % 23)) % 31; const b = (y + ((x * 5) % 17)) % 19; return a < 9 && b < 3 ? 1.13 : (x * 3 + y * 11) % 47 < 4 ? 0.84 : 1; }],
      [TRAY]: ['#3b7fd0', '#8fc4ff', (x, y) => (y % 46 < 5 ? 1.18 : 1)],
      [ORANGE]: ['#ff8a2a', '#ffc07a', (x) => (x % 40 < 4 ? 0.86 : 1)],
      [GREEN]: ['#5cc255', '#b2f08e', (x) => (x % 40 < 4 ? 0.86 : 1)],
      [PINK]: ['#f2619a', '#ffb3d1', (x) => (x % 40 < 4 ? 0.86 : 1)],
      [YELLOW]: ['#ffcb1f', '#fff08a', (x, y) => ((x + y) % 34 < 6 ? 1.2 : 1)],
      [RED]: ['#e8483f', '#ffa090', (x, y) => ((x + y) % 34 < 6 ? 1.2 : 1)],
      [BLUE]: ['#2f9be0', '#9fdcff', (x, y) => ((x + y) % 34 < 6 ? 1.2 : 1)],
      [LADDER]: ['#c98f52', '#f0c488', (x, y) => ((x + y) % 18 < 5 ? 0.66 : 1)],
      [HOUSE]: ['#d8a062', '#f4cc94', (x, y) => (y % 20 < 3 || (x + (Math.floor(y / 20) % 2) * 45) % 90 < 3 ? 0.76 : 1)],
      [ROOF]: ['#c9483c', '#f08a70', (x, y) => ((x + (Math.floor(y / 12) % 2) * 12) % 24 < 3 || y % 12 < 2 ? 0.76 : 1)],
      [CERAMIC]: ['#6a8ee8', '#c4d6ff', (x, y) => (y % 30 < 6 ? 1.35 : 1)],
      [METAL]: ['#8c9aa6', '#dbe4ea', (x, y) => (y % 60 < 6 ? 1.2 : 1)],
      [SEED]: ['#8a5a2e', '#c99a5c', (x, y) => ((x * 5 + y * 3) % 29 < 6 ? 1.35 : 1)],
      [BARK]: ['#8a5a36', '#b98a5a', (x, y) => ((x + Math.floor(y / 9) * 13) % 27 < 5 ? 0.76 : 1)],
    },
    paint(c, n, w, h) {
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#a9dccf'); g.addColorStop(1, '#f6efd6'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < w; x += 80) c.fillRect(x, 0, 34, h);
        c.fillStyle = '#8fd0f4'; c.fillRect(150, 110, 260, 220); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(150, 110, 260, 220); c.beginPath(); c.moveTo(280, 110); c.lineTo(280, 330); c.moveTo(150, 220); c.lineTo(410, 220); c.stroke();
        return;
      }
      if (n === 1) {
        c.fillStyle = '#93bfae';
        // A bookshelf and a wall clock.
        c.fillRect(820, 200, 330, 16); c.fillRect(780, 410, 400, 18);
        for (let i = 0; i < 9; i++) c.fillRect(840 + i * 30, 200 - 60 - ((i * 37) % 40), 24, 60 + ((i * 37) % 40));
        for (let i = 0; i < 7; i++) c.fillRect(800 + i * 34, 410 - 80 - ((i * 53) % 34), 28, 80 + ((i * 53) % 34));
        c.beginPath(); c.arc(590, 170, 74, 0, 7); c.fill(); c.strokeStyle = '#f6efd6'; c.lineWidth = 8; c.beginPath(); c.moveTo(590, 120); c.lineTo(590, 170); c.lineTo(626, 188); c.stroke();
      } else {
        c.fillStyle = '#80ab98';
        // A sofa, a lamp and a pot plant.
        c.beginPath(); c.roundRect(90, 540, 400, 200, 40); c.roundRect(70, 590, 70, 150, 26); c.roundRect(450, 590, 70, 150, 26); c.fill();
        c.fillRect(940, 380, 12, 340); c.beginPath(); c.moveTo(895, 400); c.lineTo(995, 400); c.lineTo(970, 320); c.lineTo(920, 320); c.fill();
        c.fillRect(1120, 620, 90, 100); for (let a = 0; a < 7; a++) { c.beginPath(); c.ellipse(1165 + Math.cos(a) * 30, 560 + Math.sin(a * 2) * 40, 22, 66, a * 0.9, 0, 7); c.fill(); }
      }
    },
  },
  parts: { hoist, wheel },
  gear: [
    { kind: 'wheel', x: 2400, y: 1468 },
    { kind: 'hoist', x: 4680, y: 1468, to: 1468, stops: [1468, 868, 468] },
  ],
  make(T, o) {
    // Wood shavings in a plastic tray.
    const n = noise1(o, 130);
    ground(T, () => FL);
    T.rect(0, FL, W, 80, SHAVE); T.rect(0, FL + 80, W, H - FL - 80, TRAY);
    // Low mounds, away from the wheel, the tubes and the ladder feet.
    for (const [a, b] of [[660, 860], [1780, 2000], [2180, 2330], [4540, 4600]]) for (let x = a; x < b; x++) { const h = Math.round(Math.min((x - a) * 0.3, (b - x) * 0.3, 8 + n(x) * 14)); if (h > 0) T.rect(x, FL - h, 1, h, SHAVE); }
    // The frame at both ends.
    T.rect(0, 200, 34, FL + 80 - 200, METAL); T.rect(W - 34, 200, 34, FL + 80 - 200, METAL);

    // Left tower of shelves.
    shelf(T, 150, 800, 1280, ORANGE); shelf(T, 350, 1000, 1080, GREEN); shelf(T, 120, 700, 880, PINK); shelf(T, 300, 950, 680, ORANGE); shelf(T, 450, 750, 480, GREEN);
    ladder(T, 940, FL, 800, 1280); ladder(T, 230, 1280, 350, 1080); ladder(T, 840, 1080, 700, 880); ladder(T, 170, 880, 300, 680); ladder(T, 330, 680, 450, 480);
    // Right tower.
    shelf(T, 3000, 3650, 1280, PINK); shelf(T, 3450, 4200, 1080, ORANGE); shelf(T, 3900, 4634, 880, GREEN); shelf(T, 3300, 4000, 680, PINK); shelf(T, 4070, 4634, 480, ORANGE);
    ladder(T, 2870, FL, 3000, 1280); ladder(T, 3320, 1280, 3450, 1080); ladder(T, 3770, 1080, 3900, 880); ladder(T, 4130, 880, 4000, 680); ladder(T, 3940, 680, 4070, 480);
    // The middle: a long walk above the wheel, a lookout, and a rope bridge up to them.
    shelf(T, 1800, 3000, 780, GREEN); shelf(T, 2150, 2650, 560, PINK);
    ladder(T, 2020, 780, 2150, 560); ladder(T, 2780, 780, 2650, 560);
    for (let x = 1000; x <= 1310; x++) { const t = (x - 1000) / 310; T.rect(x, 1080 + Math.round(4 * t * (1 - t) * 26), 1, 12, LADDER); }
    shelf(T, 1310, 1600, 1080, ORANGE); shelf(T, 1480, 1670, 880, PINK);
    ladder(T, 1340, 1080, 1480, 880); ladder(T, 1650, 880, 1800, 780);

    // The little house.
    for (const x of [1150, 1626]) { T.rect(x, 1344, 24, FL - 1344, HOUSE); T.rect(x, FL - 66, 24, 66, 0); }
    T.rect(1134, 1338, 532, 16, HOUSE);
    for (let x = 1134; x < 1666; x++) { const h = Math.round((266 - Math.abs(x - 1400)) * 0.46); T.rect(x, 1338 - h, 1, h + 2, ROOF); }
    // The attic, open to the right, and a ladder up to it from inside.
    for (let x = 1180; x < 1620; x++) { const h = Math.round((266 - Math.abs(x - 1400)) * 0.46) - 26; if (h > 0) T.rect(x, 1338 - h, 1, h, 0); }
    T.rect(1540, 1292, 130, 46, 0);
    ramp(T, 1010, FL - 6, 1140, 1344, LADDER);
    T.rect(1448, 1338, 90, 16, 0); ladder(T, 1540, FL, 1440, 1338);

    // Food bowl with seeds, a water bottle's spout, and chewed logs.
    const bx = 520 + rint(o, -40, 40);
    for (let x = 0; x <= 50; x++) { const h = Math.round(x * 0.9); T.rect(bx - 150 + x, FL - h, 1, h, CERAMIC); T.rect(bx + 150 - x, FL - h, 1, h, CERAMIC); }
    T.rect(bx - 100, FL - 12, 200, 12, CERAMIC);
    for (let i = 0; i < 9; i++) T.circle(bx - 70 + i * 17 + rint(o, -5, 5), FL - 14 - rint(o, 0, 8), 9, SEED);
    T.rect(34, 1180, 90, 14, METAL);
    for (const x of [2030 + rint(o, -40, 40), 3340 + rint(o, -50, 40)]) { for (let i = -30; i <= 120; i++) { const h = Math.min(30, Math.min(i + 30, 120 - i)); T.rect(x + i, FL - h, 1, h, BARK); } }

    tubes(T, TUBES);
    // Peep holes to shoot from.
    for (const [x, y] of [[1330, 568], [1150, 358], [1450, 358], [3790, 1430], [4310, 1430]]) T.circle(x, y, 17, 0);
    for (const g of this.gear) T.rect(g.x - 34, g.y - 34, 68, 45, 0);
  },
  back(c, view) {
    const t = view.time || 0;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Bars behind everything.
    for (let x = 60; x < W; x += 96) { r(x, 200, 7, FL - 200, '#c4d0d6'); r(x + 1, 200, 2, FL - 200, '#fff'); }
    for (const y of [200, 620, 1030]) { r(20, y, W - 40, 11, '#b4c2ca'); r(20, y + 2, W - 40, 3, '#fff'); }
    // Posts holding the shelves.
    for (const [x, y] of [[170, 480], [680, 480], [1000, 1080], [1600, 880], [1830, 780], [2970, 780], [3030, 680], [3660, 680], [4180, 480], [4590, 480]]) { r(x - 6, y, 12, FL - y, '#e9d3a6'); r(x - 6, y, 4, FL - y, '#f8ead0'); }
    // Inside the house.
    r(1174, 1354, 452, FL - 1354, '#8a5636'); poly(c, [[1180, 1338], [1232, 1292], [1400, 1222], [1568, 1292], [1620, 1338]], '#6d432c', null);
    c.beginPath(); c.arc(1400, 1412, 34, 0, 7); c.fillStyle = '#ffe9a8'; c.fill(); c.strokeStyle = '#5a3620'; c.lineWidth = 7; c.stroke(); line(c, [[1366, 1412], [1434, 1412]], '#5a3620', 4); line(c, [[1400, 1378], [1400, 1446]], '#5a3620', 4);
    // The water bottle.
    box(c, 46, 760, 120, 330, 40, 'rgba(150,215,245,.75)', INK, 4); r(52, 880 + Math.sin(t) * 3, 108, 190, 'rgba(47,155,224,.55)'); box(c, 68, 1086, 76, 34, 8, '#e8483f', INK, 3);
    line(c, [[106, 1118], [106, 1160], [124, 1182]], '#8c9aa6', 14); ell(c, 126, 1202 + (t * 30) % 46, 5, 8, '#8fd4f7', null); r(70, 790, 16, 230, 'rgba(255,255,255,.55)');
    // The see-through insides of the tubes.
    c.lineCap = 'butt'; c.lineJoin = 'round';
    for (const [v, pts] of TUBES) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = 52; c.strokeStyle = { [YELLOW]: 'rgba(255,203,31,.42)', [RED]: 'rgba(232,72,63,.34)', [BLUE]: 'rgba(47,155,224,.34)' }[v]; c.stroke(); c.save(); c.translate(0, -11); c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke(); c.restore(); }
    // Rope bridge ropes.
    c.strokeStyle = '#b9894e'; c.lineWidth = 4; c.beginPath(); c.moveTo(1000, 1036); c.quadraticCurveTo(1155, 1090, 1310, 1036); c.stroke();
    for (let x = 1030; x < 1300; x += 44) { const u = (x - 1000) / 310; line(c, [[x, 1036 + 108 * u * (1 - u)], [x, 1082 + 104 * u * (1 - u)]], '#b9894e', 3); }
    // The exercise wheel.
    const s = view.sim?.s; const g = s?.gear.find((q) => q.kind === 'wheel');
    const age = g && g.spun !== undefined ? (s.tick - g.spun) / 60 : 9;
    const turn = age < 3 ? (g.dir || 1) * 14 * (age - (age * age) / 6) : Math.sin(t * 0.4) * 0.12;
    const x = 2400; const y = 1212; const R = 262;
    line(c, [[x - 150, FL], [x, y], [x + 150, FL]], '#3b7fd0', 24);
    c.save(); c.translate(x, y);
    ell(c, 0, 0, R, R, 'rgba(120,205,235,.28)', null);
    c.rotate(turn);
    for (let i = 0; i < 40; i++) { c.rotate(0.15708); box(c, -6, R - 30, 12, 30, 4, '#8fdcf2', '#2f86b8', 2); }
    for (let i = 0; i < 6; i++) { c.rotate(1.0472); line(c, [[0, 0], [0, R - 12]], '#ff8a2a', 11); }
    c.restore();
    ell(c, x, y, R, R, null, '#2f9be0', 16); ell(c, x, y, R - 32, R - 32, null, '#2f9be0', 7);
    ell(c, x, y, 28, 28, '#ffcb1f', INK, 4); ell(c, x, y, 9, 9, '#8c9aa6', INK, 2);
    // A bell and a swinging toy.
    const sw = Math.sin(t * 1.7) * 26;
    line(c, [[2400, 796], [2400 + sw, 890]], '#8c9aa6', 3); poly(c, [[2378 + sw, 920], [2390 + sw, 888], [2410 + sw, 888], [2422 + sw, 920]], '#ffcb1f', INK, 2.4); ell(c, 2400 + sw, 924, 7, 7, '#a8771a', INK, 2);
    // Name tag on the frame.
    box(c, 2250, 214, 300, 90, 16, '#fff6dc', INK, 4); c.fillStyle = '#c9483c'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText('NIBBLES', 2400, 276);
  },
};
