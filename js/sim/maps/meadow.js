import { rnd, rint, len } from '../core.js';
import { noise1, ground, ramp as smooth } from './lib.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Cell colours, from `colors.mats`.
const WOOD_P = 4; const BARK = 5; const LEAF = 6; const CLAY = 7; const RED = 8; const WHITE = 9; const WICKER = 10; const TIN = 11; const STONE = 12; const ORANGE = 13; const STEM = 14; const YELLOW = 15; const DIRT = 16; const ROOF = 17; const SKIN = 18; const BOARD = 19;

/** The lawn's shape: [x, height of the grass]. */
const LAWN = [[0, 1250], [700, 1250], [860, 1205], [1000, 1215], [1110, 1250], [1950, 1250], [2050, 1262], [2250, 1250], [2650, 1250], [3060, 1250], [3200, 1190], [3360, 1190], [3470, 1250], [4600, 1250]];
function lawn(x) {
  let i = 0;
  while (i < LAWN.length - 2 && x > LAWN[i + 1][0]) i++;
  const [a, y] = LAWN[i]; const [b, z] = LAWN[i + 1];
  return y + (z - y) * smooth(x, a, b);
}
/** Mole tunnels: the middle line of each, ending in the open air. */
const TUNNELS = [
  [[690, 1225], [850, 1358], [1100, 1368], [1350, 1345], [1600, 1368], [1800, 1358], [1975, 1225]],
  [[2090, 1235], [2240, 1362], [2550, 1348], [2850, 1368], [3100, 1345], [3350, 1365], [3500, 1345], [3625, 1228]],
  [[2550, 1348], [2660, 1290], [2660, 1262]],
];

function stroke(T, x0, y0, x1, y1, r, v) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / (n || 1), y0 + ((y1 - y0) * i) / (n || 1), r, v);
}
/** A walkway whose top runs from one point to the other. */
const link = (T, x0, y0, x1, y1, v) => stroke(T, x0, y0 + 6, x1, y1 + 6, 6, v);
/** A ramp from the floor at y0 up to the floor at y1. Its foot hangs just above the lower floor, to hop on from either side. */
function climb(T, x0, y0, x1, y1, v) {
  const y = y0 - 38;
  link(T, x0, y, x1, y1, v);
  T.rect(x1 > x0 ? x0 - 34 : x0, y, 34, 12, v);
}
/** A toadstool, a pebble or a daisy: small cover scattered on the lawn. */
function bits(T, o, x0, x1) {
  for (let x = x0 + rint(o, 0, 60); x < x1; x += rint(o, 110, 190)) {
    const y = Math.round(lawn(x)) + 2; const k = rnd(o);
    if (k < 0.3) { const r = rint(o, 16, 26); for (let i = -r; i <= r; i++) { const h = Math.floor(Math.sqrt(r * r - i * i) * 0.8); T.rect(x + i, y - h, 1, h, STONE); } } else if (k < 0.55) {
      const r = rint(o, 17, 24); T.rect(x - 6, y - 18, 12, 18, WHITE);
      for (let i = -r; i <= r; i++) { const h = Math.floor(Math.sqrt(r * r - i * i) * 0.6); T.rect(x + i, y - 18 - h, 1, h + 2, RED); }
      T.circle(x - 7, y - 24, 3, WHITE); T.circle(x + 8, y - 22, 3, WHITE);
    }
  }
}
function pumpkin(T, x, y, r) {
  T.circle(x, y - r, r, ORANGE); T.circle(x, y - r, r - 16, 0);
  T.rect(x - r, y - 48, 2 * r, 48, 0); T.rect(x - r + 14, y - 4, 2 * r - 28, 8, ORANGE);
  T.rect(x - 6, y - 2 * r - 16, 12, 18, STEM);
}

/** A molehill. Two with the same `pair` are joined under the ground. */
const molehill = {
  label: 'Dig through',
  use(sim, g, h) {
    const o = sim.s.gear.find((q) => q.kind === 'molehill' && q.pair === g.pair && q.id !== g.id);
    if (!o || !sim.T.fits(o.x, o.y - 2, 11)) { sim.emit('nope', {}); return false; }
    sim.emit('tube', { x: h.x, y: h.y, x2: o.x, y2: o.y - 2 });
    h.x = o.x; h.y = o.y - 2; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
    return true;
  },
  draw(c) {
    c.beginPath(); c.moveTo(-28, 13); c.bezierCurveTo(-20, -2, -10, 2, 0, 3); c.bezierCurveTo(10, 2, 20, -2, 28, 13); c.closePath();
    c.fillStyle = '#8a5a34'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    ell(c, 0, 7, 11, 4.5, '#2b1a14');
    for (const [x, y] of [[-17, 8], [-12, 4], [15, 7], [20, 10]]) ell(c, x, y, 2.4, 2, '#b07a48', null);
  },
};
/** A lawn sprinkler. After every round it blows nearby hamsters away and puts out fire. */
const sprinkler = {
  step(sim, g) {
    if (!sim.T.solid(g.x - 10, g.y + 13) && !sim.T.solid(g.x + 10, g.y + 13)) { g.gone = true; sim.emit('tick', { x: g.x, y: g.y }); }
  },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    g.at = sim.s.tick;
    let any = false;
    for (const f of sim.s.flames) if (len(f.x - g.x, f.y - g.y) < 260) { f.gone = true; any = true; }
    for (const h of sim.alive()) {
      if (Math.abs(h.x - g.x) > 170 || h.y > g.y + 30 || h.y < g.y - 160) continue;
      sim.push(h, h.x < g.x ? -2.6 : 2.6, -3.4); h.soft = true; any = true;
    }
    sim.emit('fx', { x: g.x, y: g.y - 30, n: 30, col: ['#d8f3ff', '#7fd4ff', '#ffffff'], v: [2, 5], up: 2.5, g: 0.18, sfx: 'splash', say: 'Pssht!' });
    return any;
  },
  draw(c, g, view) {
    const t = view.time; const on = g.at !== undefined && view.sim.s.tick - g.at < 70;
    const n = on ? 9 : 3;
    for (const d of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const k = (t * (on ? 2.4 : 0.8) + i / n) % 1; const far = on ? 170 : 34;
        ell(c, d * k * far, -14 - Math.sin(k * 3.14) * (on ? 90 : 20), on ? 4 : 2.2, on ? 4 : 2.2, 'rgba(190,235,255,.85)', null);
      }
    }
    box(c, -18, 3, 36, 9, 4, '#2fa84f', INK, 2); box(c, -4, -9, 8, 13, 2, '#ffc629', INK, 1.6); ell(c, 0, -11, 9, 5, '#ff5d3b', INK, 1.6);
  },
};

export default {
  name: 'Secret Garden', theme: 'meadow', w: 4600, h: 1500, big: 1, waterStep: 60,
  text: 'The sprinkler goes off after every round. Molehills dig you across the lawn.',
  parts: { molehill, sprinkler },
  gear: [
    { kind: 'sprinkler', x: 2150, y: 1249 },
    { kind: 'molehill', x: 1050, y: 1204, pair: 0 }, { kind: 'molehill', x: 3450, y: 1234, pair: 0 },
    { kind: 'molehill', x: 1450, y: 1362, pair: 1 }, { kind: 'molehill', x: 180, y: 869, pair: 1 },
    { kind: 'molehill', x: 2850, y: 1385, pair: 2 }, { kind: 'molehill', x: 4550, y: 1239, pair: 2 },
  ],
  colors: {
    sky: ['#58b9f2', '#d5f3ff'], far: ['#9bd6a4', '#72bd80'], soil: ['#a86c3b', '#8f572c'], top: '#7fd43f', top2: '#3f9a26', water: '#2b9fe0', sun: '#fff3b0', shape: 'hills',
    mats: {
      4: ['#c88a4b', '#f0c084', (x, y) => (y % 14 < 2 || (x + Math.floor(y / 14) * 37) % 90 < 2 ? 0.8 : 1)],
      5: ['#80502f', '#b07c4e', (x, y) => ((x + Math.sin(y * 0.06) * 6 + 800) % 19 < 4 ? 0.8 : 1)],
      6: ['#4fae3a', '#a2e66a', (x, y) => ((x + y) % 26 < 3 || (x - y + 4000) % 31 < 3 ? 1.14 : 1)],
      7: ['#d8703d', '#f7a671', (x, y) => (y % 44 < 6 ? 1.12 : (x * 7 + y * 11) % 89 < 4 ? 0.88 : 1)],
      8: ['#e8453f', '#ff9990', (x, y) => ((x + y) % 40 < 4 ? 1.08 : 1)],
      9: ['#f4efe2', '#ffffff', (x, y) => ((Math.floor(x / 22) + Math.floor(y / 22)) % 2 ? 0.94 : 1)],
      10: ['#c99848', '#ecc57a', (x, y) => ((Math.floor(x / 12) + Math.floor(y / 9)) % 2 ? 0.8 : 1.04)],
      11: ['#4fb0ac', '#b6ede6', (x) => (x % 64 < 7 ? 1.2 : 1)],
      12: ['#9aa3a8', '#d5dbde', (x, y) => ((x * 13 + y * 7) % 61 < 6 ? 0.86 : 1)],
      13: ['#f58a1f', '#ffc061', (x) => (x % 34 < 4 ? 0.85 : 1)],
      14: ['#5d9a33', '#96cf5a'],
      15: ['#ffcf2e', '#fff09a', (x, y) => ((x * 5 + y * 3) % 47 < 5 ? 0.88 : 1)],
      16: ['#7a4a2a', '#9c6a40', (x, y) => ((x * 11 + y * 17) % 71 < 7 ? 1.2 : 1)],
      17: ['#b5443a', '#e8776a', (x, y) => (y % 13 < 2 || (x + (Math.floor(y / 13) % 2) * 12) % 24 < 2 ? 0.76 : 1)],
      18: ['#f4bd92', '#ffdcbe'],
      19: ['#8c9f62', '#c8d89a', (x) => (x % 34 < 3 ? 0.76 : 1)],
    },
    paint(c, n, w, h) {
      const r = (x, y, a, b, col) => { c.fillStyle = col; c.fillRect(x * w, y * h, a * w, b * h); };
      const blob = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x * w, y * h, q * h, 0, 7); c.fill(); };
      if (n === 0) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#46a9ee'); g.addColorStop(1, '#e2f7ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        blob(0.82, 0.18, 0.13, 'rgba(255,243,176,.45)'); blob(0.82, 0.18, 0.08, '#fff3b0');
        for (const [x, y] of [[0.12, 0.2], [0.4, 0.11], [0.63, 0.27]]) for (const [a, b, q] of [[0, 0, 0.06], [0.035, -0.03, 0.075], [0.075, 0.004, 0.055]]) blob(x + a, y + b, q, '#fff');
      } else if (n === 1) {
        r(0.1, 0.34, 0.24, 0.66, '#f3d9b8'); r(0.27, 0.24, 0.035, 0.14, '#b98272');
        c.fillStyle = '#cf6f5c'; c.beginPath(); c.moveTo(0.07 * w, 0.36 * h); c.lineTo(0.22 * w, 0.18 * h); c.lineTo(0.37 * w, 0.36 * h); c.fill();
        for (const x of [0.135, 0.205, 0.275]) { r(x, 0.42, 0.04, 0.09, '#9fd6ef'); r(x + 0.019, 0.42, 0.003, 0.09, '#fff'); }
        for (const [x, y, q] of [[0.55, 0.5, 0.13], [0.61, 0.46, 0.1], [0.9, 0.48, 0.16], [0.97, 0.55, 0.1], [0.02, 0.55, 0.12]]) { r(x - 0.008, y, 0.016, 0.5, '#a58a66'); blob(x, y, q, '#8fca86'); }
        r(0, 0.66, 1, 0.34, '#9bd6a4');
      } else for (let i = 0; i < 22; i++) blob(i / 21, 0.82 + ((i * 7) % 5) * 0.012, 0.09 + ((i * 13) % 4) * 0.012, i % 2 ? '#72bd80' : '#66b274');
    },
  },
  make(T, o) {
    const a = noise1(o, 60);
    ground(T, (x) => lawn(x) + a(x) * (x > 2450 && x < 2650 ? 0 : 5) - 2);

    // The treehouse: trunk, two rooms and a roof deck.
    T.rect(330, 892, 110, 370, BARK); T.rect(330, 1188, 110, 62, 0);
    stroke(T, 336, 1244, 290, 1262, 9, BARK); stroke(T, 434, 1244, 486, 1262, 9, BARK);
    for (const y of [480, 680, 880]) T.rect(80, y, 644, 16, WOOD_P);
    for (const x of [140, 650]) { T.rect(x, 496, 14, 384, BOARD); T.rect(x, 620, 14, 60, 0); T.rect(x, 812, 14, 68, 0); T.rect(x, 536, 14, 34, 0); }
    climb(T, 960, 1215, 724, 880, WOOD_P);
    T.rect(330, 680, 100, 16, 0); climb(T, 540, 880, 334, 680, WOOD_P);
    T.rect(380, 480, 100, 16, 0); climb(T, 260, 680, 476, 480, WOOD_P);
    for (const x of [86, 706]) { T.rect(x, 442, 10, 38, BOARD); }
    // Room things.
    T.rect(200, 848, 60, 32, RED); T.rect(560, 652, 56, 28, TIN); T.circle(590, 862, rint(o, 14, 20), YELLOW);
    // A branch up to a leafy lookout.
    link(T, 700, 482, 890, 340, BARK);
    T.rect(878, 340, 210, 16, LEAF); T.circle(1070, 356, 24, LEAF); T.circle(930, 358, 16, LEAF);

    // An upturned flowerpot to hide in, and leaves leading up two giant flowers.
    for (let y = 1140; y < 1252; y++) { const k = 70 + Math.floor((y - 1140) * 0.22); T.rect(1210 - k, y, 2 * k, 1, CLAY); }
    T.rect(1158, 1158, 104, 94, 0); T.rect(1100, 1192, 70, 58, 0); T.rect(1250, 1192, 70, 58, 0); T.rect(1108, 1232, 204, 18, CLAY); T.rect(1108, 1206, 204, 26, 0); T.rect(1108, 1232, 204, 18, 0);
    climb(T, 1010, 1217, 1144, 1140, LEAF);
    const top1 = 940 + rint(o, -20, 20);
    link(T, 1262, 1140, 1372, top1, LEAF);
    T.rect(1366, top1, 150, 18, YELLOW); T.circle(1516, top1 + 9, 9, YELLOW);
    link(T, 1470, top1, 1352, 760, LEAF);
    T.rect(1210, 760, 148, 18, RED); T.circle(1210, 769, 9, RED);

    // Picnic: blanket, basket, watermelon.
    for (let x = 1500; x < 2030; x++) { const y = Math.round(lawn(x)); T.rect(x, y - 3, 1, 14, Math.floor(x / 30) % 2 ? RED : WHITE); }
    T.rect(1590, 1094, 270, 16, WICKER); T.rect(1590, 1110, 18, 140, WICKER); T.rect(1842, 1110, 18, 140, WICKER);
    T.rect(1590, 1190, 18, 58, 0); T.rect(1842, 1190, 18, 58, 0); T.rect(1590, 1124, 18, 30, 0);
    climb(T, 1500, 1247, 1594, 1094, WICKER);
    link(T, 1848, 1094, 1936, 978, WICKER); T.rect(1930, 978, 70, 14, WICKER);
    if (rnd(o) < 0.6) { T.circle(1660, 1224, 24, RED); T.rect(1658, 1192, 5, 12, STEM); }
    for (let i = 0; i < 80; i++) T.rect(1730 + i, 1250 - Math.floor(i * 0.55) - 8, 1, Math.floor(i * 0.55) + 8, i > 70 ? LEAF : RED);

    // The watering can: hollow, with a spout to walk up.
    T.rect(2320, 1110, 170, 18, TIN); T.rect(2320, 1128, 18, 122, TIN); T.rect(2472, 1128, 18, 122, TIN);
    T.rect(2320, 1190, 18, 58, 0); T.rect(2472, 1190, 18, 58, 0); T.rect(2338, 1236, 134, 14, TIN); T.rect(2338, 1232, 134, 4, 0); T.rect(2320, 1236, 170, 14, 0);
    link(T, 2326, 1112, 2196, 1000, TIN); T.rect(2140, 1000, 66, 16, TIN); T.circle(2140, 1008, 16, TIN); T.rect(2118, 978, 40, 22, 0);
    climb(T, 2610, 1250, 2486, 1110, TIN);

    // Vegetable patch: a raised bed, carrots and a tall trellis.
    T.rect(2700, 1204, 420, 46, WOOD_P); T.rect(2712, 1204, 396, 14, BARK);
    link(T, 2656, 1250, 2702, 1204, WOOD_P); link(T, 3164, 1250, 3118, 1204, WOOD_P);
    for (const x of [2740, 2860, 2945]) if (rnd(o) < 0.75) { const h = rint(o, 22, 34); for (let i = -10; i <= 10; i++) T.rect(x + i, 1204 - h + Math.abs(i), 1, h - Math.abs(i), ORANGE); T.rect(x - 3, 1204 - h - 14, 6, 14, LEAF); }
    T.rect(2740, 1044, 232, 14, WOOD_P); T.rect(2752, 884, 210, 14, WOOD_P);
    climb(T, 3086, 1204, 2968, 1044, STEM);
    T.rect(2842, 884, 96, 14, 0); climb(T, 2790, 1044, 2938, 884, STEM);
    T.circle(2775, 870, 15, RED); T.circle(2940, 1030, 14, RED);
    pumpkin(T, 2580, 1250, rint(o, 56, 62));

    // The gnome, standing on his hillock with a lantern shelf in his hand.
    T.circle(3280, 1090, 58, TIN); T.rect(3222, 1090, 116, 56, TIN); T.rect(3226, 1108, 108, 12, BARK); T.rect(3268, 1106, 24, 16, YELLOW);
    T.rect(3214, 1146, 34, 44, BARK); T.rect(3312, 1146, 34, 44, BARK); T.rect(3214, 1146, 132, 44, 0);
    T.circle(3280, 1008, 42, SKIN);
    for (let y = 1022; y < 1090; y++) { const k = Math.floor((1090 - y) * 0.6); T.rect(3280 - k, y, 2 * k, 1, WHITE); }
    for (let y = 850; y < 984; y++) { const k = Math.floor((y - 850) * 0.33); T.rect(3280 - k + Math.floor((984 - y) / 8), y, 2 * k + 2, 1, RED); }
    T.circle(3264, 1000, 4, BARK); T.circle(3296, 1000, 4, BARK); T.circle(3280, 1014, 9, SKIN);
    T.rect(3324, 1040, 128, 16, TIN); T.circle(3452, 1048, 10, SKIN);
    climb(T, 3548, 1250, 3458, 1040, WOOD_P);

    // The garden shed: two shelves, an attic and a roof to stand on.
    T.rect(3620, 696, 22, 554, BOARD); T.rect(4458, 696, 22, 554, BOARD);
    for (const x of [3620, 4458]) { T.rect(x, 1178, 22, 72, 0); T.rect(x, 990, 22, 70, 0); T.rect(x, 804, 22, 66, 0); }
    for (const y of [1060, 870, 720]) T.rect(3642, y, 816, 16, WOOD_P);
    stroke(T, 3594, 696, 4050, 548, 8, ROOF); stroke(T, 4050, 548, 4506, 696, 8, ROOF);
    T.rect(3740, 1060, 96, 16, 0); climb(T, 3950, 1250, 3744, 1060, WOOD_P);
    T.rect(4150, 870, 96, 16, 0); climb(T, 4350, 1060, 4154, 870, WOOD_P);
    T.rect(3920, 720, 96, 16, 0); climb(T, 3780, 870, 4012, 720, WOOD_P);
    for (let x = 4064; x < 4200; x++) T.rect(x, 520, 1, Math.round(548 + (x - 4050) * 0.325 + 10) - 520, 0);
    climb(T, 4232, 720, 4066, 544, WOOD_P);
    // Pots, tins and seed bags.
    for (const [x0, x1, y] of [[4020, 4420, 1250], [3880, 4040, 1060], [3655, 3700, 870], [4270, 4420, 870]]) {
      for (let x = x0 + rint(o, 0, 40); x < x1 - 30; x += rint(o, 90, 160)) {
        const k = rnd(o); const h = rint(o, 24, 44);
        if (k < 0.35) { for (let j = 0; j < h; j++) { const q = 22 - Math.floor(j / 5); T.rect(x + 22 - q, y - h + j, 2 * q, 1, CLAY); } T.rect(x - 2, y - h - 6, 48, 8, CLAY); } else if (k < 0.6) { T.rect(x, y - h, 34, h, RED); T.rect(x + 3, y - h - 7, 28, 7, STONE); } else if (k < 0.8) { T.rect(x, y - h, 40, h, WICKER); T.circle(x + 20, y - h, 14, WICKER); }
      }
    }

    bits(T, o, 30, 270); bits(T, o, 500, 660); bits(T, o, 2030, 2060); bits(T, o, 4490, 4520);

    // The mole tunnels, then room to stand at every molehill.
    for (const [r, v] of [[45, DIRT], [28, 0]]) {
      for (const path of TUNNELS) {
        for (let i = 1; i < path.length; i++) {
          const [[a, b], [p, q]] = [path[i - 1], path[i]];
          // The dirt lining stays under the grass, so that no mound of it blocks the way in.
          if (v) stroke(T, a, Math.max(b, lawn(a) + 52), p, Math.max(q, lawn(p) + 52), r, v); else stroke(T, a, b, p, q, r, v);
        }
      }
    }
    for (const g of this.gear) { T.rect(g.x - 30, g.y - 34, 60, 45, 0); T.rect(g.x - 30, g.y + 11, 60, 8, g.y > 1300 ? DIRT : g.y > 1000 ? 1 : WOOD_P); }
  },
  back(c) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const dot = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
    // The neighbours' picket fence.
    r(0, 1040, 4600, 22, '#d9c8a4'); r(0, 1170, 4600, 22, '#d9c8a4');
    for (let x = 16; x < 4600; x += 74) { poly(c, [[x, 1260], [x, 985], [x + 22, 955], [x + 44, 985], [x + 44, 1260]], '#f1e5c6', '#c2ab80', 3); }
    // Soil seen inside tunnels and holes.
    c.beginPath(); c.moveTo(0, 1500);
    for (let x = 0; x <= 4600; x += 20) c.lineTo(x, lawn(x) + 14);
    c.lineTo(4600, 1500); c.closePath(); c.fillStyle = '#5b3822'; c.fill();
    for (let i = 0; i < 120; i++) dot((i * 397) % 4600, 1290 + ((i * 53) % 150), 3 + (i % 4), '#74492c');
    // The big tree, its crown and a tyre swing.
    r(318, 250, 134, 1000, '#94663f'); line(c, [[380, 560], [760, 430], [940, 340]], '#94663f', 46);
    for (const [x, y, q] of [[200, 330, 190], [420, 230, 220], [660, 310, 170], [90, 480, 100], [1000, 290, 110], [860, 250, 90]]) dot(x, y, q, '#5cab49');
    for (const [x, y, q] of [[250, 270, 110], [470, 180, 120], [690, 280, 80], [1030, 260, 60]]) dot(x, y, q, '#6fc054');
    line(c, [[1040, 350], [1040, 560]], '#8a6a44', 5); ell(c, 1040, 590, 30, 32, null, '#39444c', 14);
    // Treehouse rooms.
    r(146, 496, 510, 384, '#f6d49a'); for (let x = 176; x < 650; x += 46) r(x, 496, 5, 384, '#edc47f');
    for (const [x, y] of [[230, 590], [520, 760]]) { box(c, x - 34, y - 30, 68, 58, 6, '#a9e2fb', '#a8713e', 8); line(c, [[x, y - 28], [x, y + 26]], '#a8713e', 5); }
    box(c, 480, 540, 70, 50, 4, '#fff6dc', '#a8713e', 5); dot(515, 565, 15, '#ff8a6a');
    // Sunflower stems and heads.
    for (const [x, y] of [[1440, 960], [1280, 778]]) {
      line(c, [[x, 1262], [x - 14, (y + 1262) / 2], [x, y]], '#4f8c2e', 14);
      ell(c, x - 38, y + 130, 36, 14, '#5da536', null, 0, 0.5); ell(c, x + 34, y + 200, 36, 14, '#5da536', null, 0, -0.5);
      for (let i = 0; i < 14; i++) ell(c, x + Math.cos(i * 0.449) * 62, y + 4 + Math.sin(i * 0.449) * 62, 26, 11, '#ffd93d', '#e6a81c', 2, i * 0.449);
      dot(x, y + 4, 44, '#9a5a28'); dot(x - 8, y - 4, 26, '#b06c32');
    }
    // Basket, its handle, and the can's handle.
    r(1608, 1110, 234, 140, '#8e6530'); for (let x = 1620; x < 1840; x += 28) r(x, 1110, 6, 140, '#a87b3c');
    c.strokeStyle = '#c99848'; c.lineWidth = 16; c.beginPath(); c.arc(1725, 1096, 108, Math.PI, 0); c.stroke();
    r(2338, 1128, 134, 122, '#357f80'); c.strokeStyle = '#4fb0ac'; c.lineWidth = 18; c.beginPath(); c.arc(2470, 1112, 82, Math.PI * 1.15, Math.PI * 1.95); c.stroke();
    // Hose from the shed tap to the sprinkler.
    c.strokeStyle = '#2fa84f'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(2150, 1247); c.bezierCurveTo(2400, 1330, 2500, 1140, 2900, 1246); c.bezierCurveTo(3300, 1300, 3400, 1150, 3630, 1160); c.stroke();
    // Trellis poles and vines.
    for (const x of [2746, 2856, 2958]) { r(x, 780, 9, 424, '#c9a062'); }
    for (let i = 0; i < 26; i++) ell(c, 2750 + ((i * 89) % 215), 810 + ((i * 151) % 370), 17, 9, '#63a93c', '#4b8a2b', 1.5, i);
    for (let i = 0; i < 6; i++) dot(2765 + ((i * 131) % 190), 930 + ((i * 97) % 220), 11, '#e8453f');
    // Inside the shed.
    r(3642, 720, 816, 530, '#c49a68'); for (let x = 3690; x < 4458; x += 58) r(x, 720, 4, 530, '#ac8354');
    poly(c, [[3612, 724], [3612, 696], [4050, 554], [4488, 696], [4488, 724]], '#8a6342', null);
    for (const [x, y] of [[4200, 960], [3700, 1140], [4350, 1150]]) { box(c, x - 40, y - 34, 80, 62, 4, '#bfe8fb', '#7d5a38', 8); line(c, [[x, y - 32], [x, y + 26]], '#7d5a38', 5); }
    // Rake, spade and a coil of rope on the wall.
    line(c, [[3700, 750], [3700, 850]], '#e0b070', 8); line(c, [[3672, 850], [3728, 850]], '#8d99a3', 10);
    line(c, [[3900, 900], [3900, 1000]], '#e0b070', 8); poly(c, [[3882, 1000], [3918, 1000], [3910, 1040], [3890, 1040]], '#8d99a3', '#5d6a74', 3);
    ell(c, 4330, 780, 34, 34, null, '#d9b15c', 12);
    // Daisies and grass tufts.
    for (let i = 0; i < 70; i++) {
      const x = 40 + ((i * 577) % 4520); const y = lawn(x); const q = 14 + (i % 4) * 7;
      line(c, [[x - 7, y + 3], [x - 10, y - q]], '#57a832', 3); line(c, [[x, y + 3], [x + 2, y - q - 8]], '#67bb3c', 3); line(c, [[x + 7, y + 3], [x + 12, y - q]], '#57a832', 3);
      if (i % 3 === 0) { for (let k = 0; k < 6; k++) dot(x + 2 + Math.cos(k * 1.047) * 8, y - q - 10 + Math.sin(k * 1.047) * 8, 5, i % 2 ? '#fff' : '#ff9ec4'); dot(x + 2, y - q - 10, 5, '#ffc629'); }
    }
  },
};
