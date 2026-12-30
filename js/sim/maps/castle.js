import { rint } from '../core.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1, ground } from './lib.js';

// A sandcastle by the sea. After every round the tide washes one side of the low beach, always inland.
const W = 4600; const H = 1600;
const LOW = 1380; const MOUND = 1260; const TIDE = 1340;
// Cell colours, from `colors.mats` below.
const SAND = 4; const RED = 5; const BLUE = 6; const WOOD = 8; const WAFFLE = 9; const YELLOW = 10; const WET = 11; const LEAF = 12; const TRUNK = 13; const SHELL = 14;
const ICECREAM = 20; const CANOPY = 21;

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** A ramp whose foot hangs just above the floor y0, so hamsters can walk under it and hop on. */
function stairs(T, x0, y0, x1, y1, v) {
  ramp(T, x0, y0 - 38, x1, y1, v);
  T.rect(x1 > x0 ? x0 - 34 : x0, y0 - 44, 34, 12, v);
}
function dome(T, cx, base, rx, ry, v) {
  for (let x = -rx; x <= rx; x++) { const h = Math.round(ry * Math.sqrt(1 - (x * x) / (rx * rx))); if (h > 0) T.rect(cx + x, base - h, 1, h, v); }
}
/** A hollow round tower, 300 wide, with a ramp up each storey. Returns nothing; `top` is its roof. */
function tower(T, L, top, mark) {
  const R = L + 300;
  T.rect(L, top, 24, MOUND - top, SAND); T.rect(R - 24, top, 24, MOUND - top, SAND);
  for (let y = MOUND - 120, k = 0; y >= top; y -= 120, k++) {
    T.rect(L, y, 300, 14, SAND);
    if (k % 2 === 0) { T.rect(L + 92, y, 90, 14, 0); stairs(T, L + 100, y + 120, L + 190, y + 6, WOOD); } else { T.rect(L + 118, y, 90, 14, 0); stairs(T, L + 200, y + 120, L + 110, y + 6, WOOD); }
  }
  // Doors on the ground and on the bridge level, windows elsewhere.
  for (let y = MOUND; y > top; y -= 120) {
    const door = y === MOUND || y === 1020;
    for (const x of [L, R - 24]) T.rect(x, door ? y - 62 : y - 60, 24, door ? 62 : 40, 0);
  }
  // Crenellations.
  for (const x of [0, 52, 222, 274]) { T.rect(L + x, top - 24, 26, 24, SAND); T.rect(L + x + 3, top - 30, 20, 8, mark); }
}

/** Which tower is the tall one and where the cone stands, from the seed, so the painting agrees. */
const picks = (seed) => ({ leftTop: seed & 1 ? 780 : 900, rightTop: seed & 1 ? 900 : 780, cone: 3530 + ((seed >>> 1) % 7) * 10 });

/** A crab's burrow. Holes with the same `pair` are joined under the sand. */
const crabhole = {
  label: 'Crab hole',
  use(sim, g, h) {
    const o = sim.s.gear.find((q) => q.kind === 'crabhole' && q.pair === g.pair && q.id !== g.id);
    if (!o || !sim.T.fits(o.x, o.y - 2, 11)) { sim.emit('nope', {}); return false; }
    sim.emit('tube', { x: h.x, y: h.y, x2: o.x, y2: o.y - 2 });
    h.x = o.x; h.y = o.y - 2; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
    return true;
  },
  draw(c, g, view) {
    const col = ['#ff6a3d', '#c85ad0', '#3fb6a8', '#ffb52e'][g.pair % 4];
    ell(c, 0, 9, 25, 9, '#e0a95c', INK, 2); ell(c, 0, 9, 16, 5.5, '#4a2c1a', INK, 1.4);
    const peek = Math.sin(view.time * 2 + g.x) * 2;
    for (const x of [-7, 7]) { line(c, [[x, 7], [x, -1 + peek]], col, 2.6); ell(c, x, -3 + peek, 3.8, 3.8, '#fff', INK, 1.2); ell(c, x, -3 + peek, 1.6, 1.6, INK, null); }
    ell(c, -23, 6, 6, 4, col, INK, 1.4, -0.5); ell(c, 23, 6, 6, 4, col, INK, 1.4, 0.5);
  },
};

export default {
  name: 'Sandcastle Beach', theme: 'beachcastle', w: W, h: H, big: 1, waterStep: 70,
  text: 'A wave washes one beach inland after every round. Crab holes are shortcuts, and the umbrella bounces.',
  colors: {
    sky: ['#2fb6ea', '#cdf6ff'], far: ['#4ec8d8', '#2fa9c8'], soil: ['#efc77c', '#e5b968'], top: '#ffe9a8', top2: '#e8b764', water: '#1496cf', sun: '#fffbe0', shape: 'clouds',
    mats: {
      [SAND]: ['#e9b65e', '#ffe29a', (x, y) => ((x + (Math.floor(y / 24) % 2) * 22) % 44 < 2 || y % 24 < 2 ? 0.87 : (Math.imul(x >> 1, 73) + Math.imul(y >> 1, 151)) % 11 === 0 ? 0.93 : 1)],
      [RED]: ['#ee4b4b', '#ff9c8c', (x, y) => (y % 34 < 4 ? 1.2 : 1)],
      [BLUE]: ['#2f8fe0', '#8fd0ff', (x, y) => (y % 34 < 4 ? 1.2 : 1)],
      [WOOD]: ['#c98f52', '#efc084', (x, y) => ((x * 2 + y * 3) % 23 < 3 ? 0.82 : 1)],
      [WAFFLE]: ['#d99a45', '#f6c878', (x, y) => ((x + y) % 18 < 3 || (x - y + 18000) % 18 < 3 ? 0.76 : 1)],
      [YELLOW]: ['#ffd023', '#fff08a', (x, y) => ((x + y) % 60 < 9 ? 1.1 : 1)],
      [WET]: ['#c99a5c', '#dcb474', (x, y) => ((x * 7 + y * 13) % 53 < 6 ? 0.85 : 1)],
      [LEAF]: ['#3fae52', '#8fe06a', (x, y) => ((x + y * 2) % 16 < 3 ? 0.8 : 1)],
      [TRUNK]: ['#a8703c', '#d49a5c', (x, y) => ((x - y + 16000) % 16 < 4 ? 0.74 : 1)],
      [SHELL]: ['#ff9fb8', '#ffe0e8', (x) => (x % 14 < 3 ? 0.84 : 1)],
      [ICECREAM]: ['#ff94bd', '#ffd9e8', (x, y) => ((x * 5 + y * 3) % 71 < 5 ? 1.2 : 1)],
      [CANOPY]: ['#ff5a5a', '#ffd9d9', (x) => (Math.floor(x / 28) % 2 ? 1.5 : 1)],
    },
    paint(c, n, w, h) {
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h * 0.62); g.addColorStop(0, '#2aaee6'); g.addColorStop(1, '#d6f8ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        const q = c.createRadialGradient(1010, 120, 20, 1010, 120, 200); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.28, '#fff3a0'); q.addColorStop(0.3, 'rgba(255,243,160,.45)'); q.addColorStop(1, 'rgba(255,243,160,0)'); c.fillStyle = q; c.fillRect(760, 0, 500, 370);
        const sea = c.createLinearGradient(0, h * 0.6, 0, h); sea.addColorStop(0, '#1f8fc4'); sea.addColorStop(1, '#6fd8d0'); c.fillStyle = sea; c.fillRect(0, h * 0.6, w, h * 0.4);
        c.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i < 90; i++) c.fillRect((i * 331) % w, h * 0.61 + ((i * 53) % (h * 0.36)), 14 + (i % 5) * 7, 2);
        return;
      }
      const cloud = (x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * 0.34, 0, 0, 7); c.ellipse(x - r * 0.35, y - r * 0.2, r * 0.4, r * 0.34, 0, 0, 7); c.ellipse(x + r * 0.2, y - r * 0.3, r * 0.45, r * 0.4, 0, 0, 7); c.fill(); };
      if (n === 1) {
        c.fillStyle = 'rgba(255,255,255,.92)'; cloud(180, 120, 110); cloud(620, 200, 80); cloud(880, 70, 60);
        for (const [x, y, k, col] of [[300, 448, 1, '#ff6a5a'], [860, 470, 0.7, '#ffc629']]) { poly(c, [[x, y - 96 * k], [x, y - 8], [x + 52 * k, y - 8]], col, null); poly(c, [[x - 5, y - 74 * k], [x - 5, y - 8], [x - 44 * k, y - 8]], '#fff', null); poly(c, [[x - 60 * k, y], [x + 66 * k, y], [x + 44 * k, y + 20 * k], [x - 42 * k, y + 20 * k]], '#8a4a3a', null); }
      } else {
        // A far headland with a lighthouse and palms.
        c.fillStyle = '#4aa88a'; c.beginPath(); c.moveTo(900, 450); c.quadraticCurveTo(1090, 340, 1280, 380); c.lineTo(1280, 450); c.fill();
        c.fillStyle = '#fff'; c.fillRect(1120, 270, 34, 110); c.fillStyle = '#e8493c'; c.fillRect(1120, 300, 34, 20); c.fillRect(1120, 345, 34, 20); c.fillRect(1114, 252, 46, 20);
        c.fillStyle = '#4aa88a'; c.beginPath(); c.ellipse(90, 452, 210, 46, 0, 3.1416, 0); c.fill();
        for (const x of [60, 150]) { c.strokeStyle = '#3a8a70'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, 430); c.quadraticCurveTo(x + 26, 390, x + 16, 356); c.stroke(); for (let a = 0; a < 6; a++) { c.beginPath(); c.ellipse(x + 16 + Math.cos(a) * 24, 356 + Math.sin(a) * 9 - 3, 28, 7, a, 0, 7); c.fill(); } }
      }
    },
  },
  parts: { crabhole },
  gear: [
    { kind: 'crabhole', x: 300, y: 1368, pair: 0 }, { kind: 'crabhole', x: 2380, y: 648, pair: 0 },
    { kind: 'crabhole', x: 1000, y: 1368, pair: 1 }, { kind: 'crabhole', x: 3270, y: 1368, pair: 1 },
    { kind: 'crabhole', x: 2000, y: 1248, pair: 2 }, { kind: 'crabhole', x: 4400, y: 1368, pair: 2 },
    { kind: 'crabhole', x: 1430, y: 768, pair: 3 }, { kind: 'crabhole', x: 3900, y: 1368, pair: 3 },
  ],
  make(T, o) {
    const look = picks(o.rng);
    const n = noise1(o, 260);
    const flat = (x, y) => [x, y];
    const pts = [flat(0, 1590), flat(170, LOW), flat(1100, LOW), flat(1190, 1465), flat(1260, 1465), flat(1350, LOW), flat(1430, LOW), flat(1560, MOUND), flat(3040, MOUND), flat(3170, LOW), flat(4440, LOW), flat(W, 1590)];
    ground(T, (x) => {
      let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
      const [a, ya] = pts[i]; const [b, yb] = pts[i + 1];
      const y = ya + ((x - a) / (b - a)) * (yb - ya);
      // Small ripples on the flat beach.
      return ya === LOW && yb === LOW ? y - Math.round(n(x) * 7 * Math.min(1, (x - a) / 60, (b - x) / 60)) : y;
    });
    T.rect(0, 1520, W, 80, WET);

    // The castle: two round towers, a keep, and bridges between them.
    const { leftTop, rightTop } = look;
    tower(T, 1580, leftTop, RED);
    tower(T, 2720, rightTop, BLUE);
    tower(T, 2150, 660, RED);
    for (const x of [1880, 2450]) {
      T.rect(x, 1020, 270, 16, SAND);
      for (const d of [70, 180]) T.rect(x + d, 998, 24, 22, SAND);
      // A wall stub to fight from in the courtyard, and an upturned bucket.
      T.rect(x + 60 + rint(o, -10, 20), MOUND - 34, 26, 34, SAND);
      for (let j = 0; j < 40; j++) T.rect(x + 180 - Math.floor(j / 4), MOUND - 40 + j, 40 + Math.floor(j / 2), 1, x < 2000 ? RED : BLUE);
    }
    // A high lookout on the keep, with the battlements under its ramp taken away.
    T.rect(2368, 630, 82, 30, 0);
    T.rect(2160, 560, 136, 14, BLUE); T.rect(2164, 574, 14, 86, SAND);
    stairs(T, 2392, 660, 2294, 566, WOOD);
    for (const x of [2164, 2204]) T.rect(x, 540, 20, 20, BLUE);
    // Driftwood lookouts off the sides of the towers.
    T.rect(1390, leftTop, 190, 14, WOOD); T.rect(3020, rightTop, 190, 14, WOOD);

    // Shovel bridge over the tide pool.
    stairs(T, 1050, LOW, 1126, 1336, WOOD); T.rect(1120, 1330, 214, 13, WOOD); stairs(T, 1400, LOW, 1330, 1336, RED);
    // Deckchair and beach umbrella, which bounces.
    stairs(T, 940 + rint(o, -10, 10), LOW, 850, 1266, BLUE); T.rect(770, 1260, 86, 12, BLUE);
    for (let x = -115; x <= 115; x++) { const h = Math.round(46 * Math.sqrt(1 - (x * x) / 13225)); T.rect(655 + x, 1260 - h, 1, h + 8, CANOPY); }
    // Half buried toys: a bucket, a ball and a duck.
    for (let j = 0; j < 46; j++) T.rect(420 - Math.floor(j / 5), LOW - 46 + j, 56 + Math.floor(j / 2.5), 1, RED);
    dome(T, 1490 - 1290, LOW + 4, 44, 36, SHELL);

    // The ice cream cone, stuck in the sand, with a slippery scoop.
    const cx = look.cone;
    stairs(T, cx - 190, LOW, cx - 84, 1262, WOOD);
    for (let j = 0; j < 72; j++) T.rect(cx - 86 + Math.floor(j * 0.85), 1256 + j, 172 - Math.floor(j * 1.7), 1, WAFFLE);
    T.circle(cx + 14, 1220, 40, ICECREAM);
    // A bucket on its side: a tunnel with a flat top.
    T.rect(3760, 1308, 190, 16, BLUE); T.rect(3760, 1300, 14, 30, BLUE); T.rect(3936, 1300, 14, 30, BLUE);
    stairs(T, 3720, LOW, 3774, 1312, WOOD);
    // A palm tree to climb.
    stairs(T, 4060, LOW, 4210, 1136, TRUNK);
    T.rect(4200, 1128, 150, 14, LEAF); dome(T, 4330, 1140, 56, 20, LEAF);
    // Lumps in the sand.
    dome(T, 4180 + rint(o, -20, 20), LOW + 6, 70, 30 + rint(o, 0, 10), YELLOW);
    dome(T, 640 + rint(o, -60, 60), LOW + 4, 60, 26, 1);
    dome(T, 3370 + rint(o, -10, 10), LOW + 4, 30, 24, SHELL);

    for (const g of this.gear) T.rect(g.x - 26, g.y - 30, 52, 40, 0);
  },
  /** The hole on the left lookout sits at whatever height that tower got. */
  setup(sim) {
    const g = sim.s.gear.find((q) => q.kind === 'crabhole' && q.pair === 3 && q.y < 1000);
    g.y = picks(sim.cfg.seed | 0).leftTop - 12;
  },
  /** After every round a wave washes one low beach, the left and the right in turn. It pushes inland, so it never drowns anyone. */
  between(sim) {
    const s = sim.s;
    if (s.turn % 2 || s.water < LOW + 20) return false;
    const dir = s.round % 2 ? 1 : -1;
    s.map.wave = s.tick; s.map.dir = dir;
    for (const h of sim.alive()) {
      if (!h.ground || h.y + 11 < TIDE || (dir > 0 ? h.x > sim.T.w / 2 : h.x < sim.T.w / 2)) continue;
      sim.push(h, dir * 3.2, -3);
      sim.emit('fx', { x: h.x, y: h.y, n: 9, col: ['#fff', '#8fe0ff'], up: 1.6, g: 0.1 });
    }
    sim.emit('fx', { x: dir > 0 ? 500 : sim.T.w - 500, y: LOW - 20, n: 20, col: ['#fff', '#bdeeff'], say: 'SPLOOSH!', sfx: 'splash' });
    return true;
  },
  back(c, view) {
    const t = view.time || 0;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // Castle walls behind the rooms.
    const inside = (L, top) => {
      r(L + 10, top, 280, MOUND - top, '#c99148');
      for (let y = top + 6; y < MOUND; y += 30) for (let x = L + 16 + ((y / 30) % 2 | 0) * 26; x < L + 270; x += 56) r(x, y, 44, 22, '#d29b51');
      for (let y = MOUND - 120; y >= top; y -= 120) { c.beginPath(); c.roundRect(L + 34, y + 34, 34, 52, [17, 17, 2, 2]); c.fillStyle = '#7a4f2a'; c.fill(); }
    };
    const { leftTop: left, rightTop: right, cone } = picks((view.sim?.cfg.seed || 0) | 0);
    inside(1580, left); inside(2720, right); inside(2150, 660);
    for (const x of [1880, 2450]) {
      r(x, 1036, 270, 224, '#dca65a');
      c.fillStyle = '#a5e6f4'; c.beginPath(); c.moveTo(x + 40, MOUND); c.lineTo(x + 40, 1150); c.arc(x + 135, 1150, 95, Math.PI, 0); c.lineTo(x + 230, MOUND); c.fill();
      c.strokeStyle = '#a8753a'; c.lineWidth = 8; c.stroke();
    }
    // Bucket shaped turrets and flags.
    for (const [x, y, col] of [[1730, left, '#ff5a5a'], [2870, right, '#3f9fe8'], [2228, 560, '#ffc629']]) {
      poly(c, [[x - 46, y], [x - 34, y - 80], [x + 34, y - 80], [x + 46, y]], col, INK, 3); r(x - 40, y - 24, 80, 7, 'rgba(255,255,255,.45)');
      line(c, [[x, y - 80], [x, y - 150]], '#8a5a2c', 5);
      const f = Math.sin(t * 3 + x) * 5; poly(c, [[x + 2, y - 150], [x + 62, y - 136 + f], [x + 2, y - 118]], col, INK, 2);
    }
    // Poles, legs and handles of the beach things.
    line(c, [[655, 1230], [655, LOW]], '#f4f4f4', 9); line(c, [[655, 1214], [655, 1200]], INK, 4);
    line(c, [[778, 1272], [820, LOW]], '#c98f52', 9); line(c, [[852, 1272], [800, LOW]], '#c98f52', 9);
    ell(c, 1374, 1352, 42, 26, '#d93c3c', INK, 2.5); line(c, [[1030, 1336], [1092, 1336]], '#8a5a2c', 14); ell(c, 1022, 1336, 16, 20, null, '#8a5a2c', 7);
    r(1105, 1382, 240, 82, 'rgba(40,160,210,.4)');
    for (const x of [1400, 3030]) line(c, [[x + (x < 2000 ? 10 : 170), x < 2000 ? left + 12 : right + 12], [x + (x < 2000 ? 180 : -10), (x < 2000 ? left : right) + 130]], '#a8753a', 10);
    // Ice cream cone tip, the bucket's rim and the palm trunk.
    poly(c, [[cone - 24, 1326], [cone + 24, 1326], [cone, LOW + 6]], '#d99a45', INK, 2);
    ell(c, 3765, 1346, 16, 40, '#2a74c0', INK, 2.5); ell(c, 3945, 1346, 16, 40, '#8fd0ff', INK, 2.5);
    line(c, [[4225, 1140], [4250, 1260], [4240, LOW]], '#a8703c', 20);
    for (let a = 0; a < 7; a++) ell(c, 4275 + Math.cos(a * 0.9 + 3) * 90, 1100 + Math.sin(a * 0.9 + 3) * 40, 80, 17, '#2f8f46', null, 0, a * 0.9 + 3);
    for (const x of [4252, 4284]) ell(c, x, 1112, 17, 17, '#7a4a2a', INK, 2);
    // A giant beach ball and a sand spade left behind.
    c.save(); c.translate(1010, 1290); for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 92, i * 1.047, (i + 1) * 1.047); c.fillStyle = ['#ff5a5a', '#fff', '#3f9fe8', '#fff', '#ffc629', '#fff'][i]; c.fill(); } ell(c, 0, 0, 92, 92, null, INK, 4); ell(c, 0, 0, 16, 16, '#fff', INK, 2); ell(c, -34, -40, 20, 12, 'rgba(255,255,255,.7)', null, 0, -0.7); c.restore();
    line(c, [[3330, 1390], [3280, 1180]], '#2f8fe0', 22); ell(c, 3276, 1164, 30, 22, null, '#2f8fe0', 12);
    // Starfish and shells on the sand.
    for (const [x, y, col] of [[260, 1420, '#ff7a3d'], [900, 1440, '#ff5d8a'], [2300, 1330, '#ff7a3d'], [3450, 1430, '#c85ad0'], [4350, 1440, '#ff7a3d']]) poly(c, Array.from({ length: 10 }, (_, i) => { const q = i * 0.628; const d = i % 2 ? 7 : 18; return [x + Math.cos(q) * d, y + Math.sin(q) * d]; }), col, INK, 1.4);
  },
  /** The wave itself, and a little swell that shows which side the next one comes from. */
  wideFront: true,
  front(c, view) {
    const W = view.sim.T.w; const s = view.sim.s; const t = view.time || 0;
    const age = s.map.wave === undefined ? 999 : s.tick - s.map.wave;
    const crest = (x, k, dir) => {
      c.save(); c.translate(x, LOW + 6); c.scale(dir * k, k);
      c.globalAlpha = 0.75; c.fillStyle = '#4fc4ea'; c.beginPath(); c.moveTo(-190, 0); c.quadraticCurveTo(-70, -12, 0, -90); c.quadraticCurveTo(52, -100, 50, -56); c.quadraticCurveTo(30, -70, 16, -50); c.quadraticCurveTo(18, -14, 64, 0); c.fill();
      c.globalAlpha = 0.95; for (const [a, b, q] of [[0, -90, 13], [22, -92, 11], [40, -80, 10], [50, -62, 8], [-18, -76, 9], [62, -6, 11], [38, -4, 9]]) ell(c, a, b + Math.sin(t * 8 + a) * 3, q, q, '#fff', null);
      c.globalAlpha = 1; c.restore();
    };
    if (age < 100) { const p = (age / 100) * 1500; const d = s.map.dir; crest(d > 0 ? p : W - p, 1.1, d); return; }
    const next = s.round % 2 ? 1 : -1;
    crest(next > 0 ? 90 + Math.sin(t * 2) * 14 : W - 90 - Math.sin(t * 2) * 14, 0.6, next);
  },
};
