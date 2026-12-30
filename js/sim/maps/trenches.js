import { rnd, rint } from '../core.js';
import { HONEY } from '../terrain.js';
import { plan, raise } from '../buildings.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// The Western Front in the rain. Two concrete forts on their hills, two lines of trenches each, a tunnel under it all,
// and a flooded mine crater in the middle. Everything is built twice, mirrored, so it is fair.
const W = 7800; const H = 1520; const MID = W / 2;
const HILL = 1000; const G = 1170; const TRENCH = 1245; const CELLAR = 1180; const ROOF = 1300; const DEEP = 1370; const RIM = 3350;
// Cell colours, from `colors.mats` below. Forts have a slightly different concrete for each team.
const BAG = 4; const TIMBER = 5; const STEEL = 6; const FORT = [7, 8]; const TOOTH = 9; const MUD = HONEY;
/** Rear wall, end of the floor and top of the front slope of each trench, in the left half. */
const LINES = [[1945, 2048], [2440, 2560]]; const RISE = 100; // no steeper, or vehicles cannot climb out
const WIRES = [2938];

/** The slope of the ground in the left half, without anything dug into it. */
const level = (x) => {
  if (x < 1650) return HILL;
  if (x < 1950) { const t = (x - 1650) / 300; return HILL + (G - HILL) * (t * 0.5 + t * t * (1.5 - t)); }
  if (x < RIM - 70) return G;
  if (x < RIM) { const t = (x - RIM + 70) / 70; return G - 14 * t * t * (3 - 2 * t); }
  return G - 14 + (x - RIM) * 0.85;
};

/** Draws one half of the map; side 1 is the mirror image. */
function half(T, side) {
  const X = (x) => (side ? W - x : x);
  const rect = (x, y, w, h, v) => T.rect(side ? W - x - w : x, y, w, h, v);
  const ramp = (x0, y0, x1, y1, v, thick = 12) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) T.circle(X(x0 + ((x1 - x0) * i) / n), y0 + ((y1 - y0) * i) / n, thick / 2, v); };
  return {
    rect, ramp,
    /** A ramp whose foot hangs just above the floor y0, so hamsters can walk under it and hop on. */
    stairs: (x0, y0, x1, y1) => { ramp(x0, y0 - 38, x1, y1, TIMBER); rect(x1 > x0 ? x0 - 30 : x0, y0 - 44, 30, 11, TIMBER); },
    /** A heap of sandbags with sides smooth enough to walk and drive over. */
    bags: (x, y, wide, high) => { for (let i = -wide / 2; i <= wide / 2; i++) { const t = 1 - Math.abs(i) / (wide / 2); const h = Math.round(high * t * t * (3 - 2 * t)); rect(x + i, y - h, 1, h + 4, BAG); } },
    /** A concrete tooth. Its sides are too steep for wheels and tracks, but a hamster hops over it. */
    tooth: (x) => { for (let j = 0; j < 46; j++) { const w = 12 + Math.round(j * 0.45) * 2; rect(x - w / 2, G - 36 + j, w, 1, TOOTH); } },
    /** Three crossed steel beams. */
    hedgehog: (x) => { for (const a of [520, 1280, 0]) T.beam(X(x), G - 16, a ? 62 : 44, 8, side ? 1800 - a : a, STEEL); },
  };
}

/** Barbed wire: slows whoever wades through it, and is gone once a vehicle rolls over it or the ground under it is blown away. */
const wire = {
  step(sim, g) {
    const s = sim.s;
    if (!sim.T.solid(g.x - 24, g.y + 18) || !sim.T.solid(g.x + 24, g.y + 18) || s.cars.some((c) => Math.abs(c.x - g.x) < g.half + 6 && Math.abs(c.y - g.y) < 24)) { g.gone = true; sim.emit('fx', { x: g.x, y: g.y, n: 10, col: ['#6b5a50', '#a89888'], say: 'SNAP!', sfx: 'whack' }); return; }
    const h = sim.active;
    if (h && !h.dead && !h.in && h.ground && s.inp.m && !s.pilot && (s.phase === 'play' || s.phase === 'retreat') && Math.abs(h.x - g.x) < g.half && Math.abs(h.y - g.y) < 24) sim.walk(h, 11, -s.inp.m * 0.75, 5);
  },
  draw(c, g) {
    for (let x = -g.half; x <= g.half; x += g.half / 2) { line(c, [[x, 14], [x + 3, -24]], '#3b2c20', 4.5); line(c, [[x - 0.6, 12], [x + 2.4, -22]], '#8a6c4c', 1.6); }
    for (const [col, w, d] of [['#1d1815', 1.8, 0], ['#a08c7c', 0.7, -0.7]]) {
      c.strokeStyle = col; c.lineWidth = w;
      for (const [y, r] of [[-1, 11], [-15, 8]]) { c.beginPath(); for (let t = 0; t < g.half * 1.25; t += 0.3) c.lineTo(-g.half + t * 1.6 + Math.cos(t) * r * 0.8, y + d + Math.sin(t) * r); c.stroke(); }
    }
    for (let i = 0; i < g.half / 4; i++) { const x = -g.half + 4 + i * 8; const y = -20 + ((i * 17) % 28); line(c, [[x - 2.5, y - 2.5], [x + 2.5, y + 2.5]], '#1d1815', 1.1); line(c, [[x + 2.5, y - 2.5], [x - 2.5, y + 2.5]], '#1d1815', 1.1); }
  },
};

// The keep, the gun house by the gate, and a farm that stood in the way. All of them can be shot to pieces.
const lots = [{ kind: 'bunker', f: [3, 2], x: 220, y: HILL }, { kind: 'bunker', f: [2, 1], x: 1080, y: HILL }, { kind: 'flats', f: [2], x: 3075, y: G }];
const thick = { bunker: 22, flats: 14 };
const specs = [...lots, ...lots.map((l) => ({ ...l, f: [...l.f].reverse(), flip: true, x: W - l.x - l.f.length * 166 - thick[l.kind] }))];
const plans = specs.map(plan);
const both = (list) => list.flatMap((g) => [g, { ...g, x: W - g.x }]);

export default {
  name: 'No Man\'s Land', theme: 'trenches', w: W, h: H, big: 1, waterStep: 70, throw: 1.35, barrels: 8, traps: 6,
  text: 'Two forts, two lines of trenches each, and mud between. Tanks cannot pass the barriers until you blow a gap, and a tunnel runs under it all.',
  sides: [[220, 2650], [W - 2650, W - 220]], specs, plans,
  colors: {
    sky: ['#59646a', '#cdbf9f'], far: ['#7d7a68', '#5f5a49'], soil: ['#64503a', '#523f2d'], top: '#77693f', top2: '#4c3e28', water: '#5b5a45', sun: '#fff0c8', shape: 'hills',
    mats: {
      [BAG]: ['#a8916a', '#cdb88c', (x, y) => { const j = Math.floor(y / 8); return y % 8 < 1 || (x + (j % 2) * 11) % 22 < 2 ? 0.62 : 0.9 + ((y % 8) < 4 ? 0.12 : 0); }],
      [TIMBER]: ['#80603f', '#a98357', (x, y) => (y % 7 < 1 ? 0.7 : (x + Math.floor(y / 7) * 37) % 74 < 2 ? 0.6 : 1)],
      [STEEL]: ['#8a6c58', '#c4a48c', (x, y) => ((x * 5 + y * 11) % 47 < 5 ? 0.72 : 1)],
      [FORT[0]]: ['#a2917f', '#cbbba6', (x, y) => (y % 26 < 2 ? 0.78 : (x * 7 + y * 13) % 83 < 4 ? 0.8 : 1)],
      [FORT[1]]: ['#8a96a0', '#b6c2ca', (x, y) => (y % 26 < 2 ? 0.78 : (x * 7 + y * 13) % 83 < 4 ? 0.8 : 1)],
      [TOOTH]: ['#a5a196', '#d2cec0', (x, y) => ((x * 7 + y * 13) % 61 < 4 ? 0.78 : 1)],
      [MUD]: ['#4a3724', '#7a6144', (x, y) => ((x * 3 + y * 7) % 41 < 5 ? 1.18 : 1)],
    },
  },
  parts: { wire },
  gear: both(WIRES.map((x) => ({ kind: 'wire', x, y: G - 13, half: 50 }))),
  // Tanks wait in no man's land, in front of their own barriers. Cars and helicopters stay inside the lines.
  vehicles: both([{ kind: 'tank', x: 3027, y: G - 18 }, { kind: 'car', x: 1614, y: HILL - 15 }, { kind: 'heli', x: 970, y: HILL - 18 }]),
  make(T, o) {
    for (let x = 0; x < W; x++) { const y = Math.round(level(Math.min(x, W - 1 - x))); T.rect(x, y, 1, H - y, 1); }
    // Seeded choices, the same for both sides.
    const a = rint(o, -25, 25); const b = rint(o, -40, 40); const swap = rnd(o) < 0.5; const more = rnd(o) < 0.6;
    for (let side = 0; side < 2; side++) {
      const S = half(T, side); const fort = FORT[side];
      // The tunnel, from the fort's cellar to the wall of the crater, with a ledge at its mouth.
      S.rect(988, ROOF, 2632, DEEP - ROOF, 0); S.rect(988, ROOF - 10, 2512, 10, TIMBER); S.rect(988, DEEP, 2682, 10, TIMBER);
      for (const x of [1560 + a, 2560 + b, 3140 - a]) { S.rect(x, DEEP, 110, 9, MUD); S.rect(x, DEEP + 9, 110, 10, 1); }
      S.rect(2060 + b, DEEP - 28, 40, 28, TIMBER); S.rect(2860 - b, DEEP - 26, 54, 26, BAG);
      // The cellar under the courtyard, with stairs both ways.
      S.rect(630, 1070, 590, 10, fort); S.rect(620, 1080, 600, CELLAR - 1080, 0); S.rect(620, CELLAR, 600, 12, fort);
      S.rect(722, HILL, 142, 80, 0); S.stairs(690, CELLAR, 860, HILL + 6);
      S.rect(988, CELLAR, 210, ROOF - CELLAR, 0); S.rect(1190, ROOF - 18, 40, 18, 0); S.stairs(1185, DEEP, 988, CELLAR + 6);
      S.rect(650, CELLAR - 30, 34, 30, TIMBER);

      // Trenches: a steep back wall with a board to climb out, and a slope towards the enemy. Dugouts lead down to the tunnel.
      for (const [p, q] of LINES) {
        const e = q + RISE; const d = p - 228;
        S.rect(p, G - 6, q - p, TRENCH - G + 6, 0); for (let i = 0; i <= RISE; i++) { const y = TRENCH - Math.round((i * (TRENCH - G)) / RISE); S.rect(q + i, G - 6, 1, y - G + 6, 0); }
        S.rect(d, G + 22, 228, TRENCH - G - 22, 0); S.rect(d - 6, G + 12, 234, 10, TIMBER);
        S.rect(d, TRENCH, q - d, 7, TIMBER);
        S.rect(d + 4, TRENCH, 122, ROOF - TRENCH, 0); S.rect(d - 36, ROOF - 18, 42, 18, 0); S.stairs(d - 4, DEEP, d + 122, TRENCH + 6);
        S.stairs(p + 46, TRENCH, p - 2, G + 5);
        S.bags(e + 32, G, 72, 17);
      }
      // A lookout between the lines.
      S.stairs(2270, G, 2346, G - 104); S.rect(2342, G - 110, 94, 11, TIMBER); S.bags(2410, G - 110, 44, 18);

      // The barriers.
      for (const [i, x] of [2758, 2812, 2866].entries()) if ((i === 1) === swap) S.tooth(x); else S.hedgehog(x);
      // The fort's front: a wall with a gate, a walk along the top from the gun house, and an armoured cupola.
      S.rect(1500, HILL - 106, 66, 106, fort); S.rect(1500, HILL - 62, 66, 62, 0); S.rect(1430, HILL - 106, 72, 11, TIMBER);
      S.rect(1500, HILL, 66, 14, fort); S.rect(1546, HILL - 126, 20, 20, fort);
      for (let i = -24; i <= 24; i++) { const h = Math.round(Math.sqrt(576 - i * i) * 0.7); S.rect(1520 + i, HILL - 108 - h, 1, h + 2, STEEL); }
      // Cover on the hill and behind it.
      S.bags(110, HILL, 90, 24); if (more) S.bags(650, HILL, 50, 14);

      // Shell holes in no man's land, deep in mud.
      for (const [x, w] of [[3272, 60]]) for (let i = 0; i < w; i++) { const d = Math.round(9 * Math.sin((Math.PI * i) / w)); S.rect(x + i, G - 2, 1, d + 2, 0); }
      // The footbridge over the crater sags a little.
      for (let x = RIM - 14; x <= MID; x++) { const u = (x - RIM) / (MID - RIM); const y = G - 14 + Math.round(18 * u * (2 - u)); S.rect(x, y - (x < RIM + 60 ? 40 : 0), 1, 40, 0); S.rect(x, y, 1, 12, TIMBER); }
      S.bags(MID - 70, G + 3, 60, 18);
    }
    plans.forEach((P, k) => raise(T, P, specs[k]));
  },
  back(c, view) {
    const t = view.time || 0; const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // The far wall of the crater.
    c.fillStyle = '#4b3a29'; c.beginPath(); c.moveTo(RIM - 40, H); c.lineTo(RIM - 40, G - 10); for (let x = RIM; x <= W - RIM; x += 40) c.lineTo(x, G + 2 + Math.sin(x * 0.02) * 6); c.lineTo(W - RIM + 40, G - 10); c.lineTo(W - RIM + 40, H); c.fill();
    for (let i = 0; i < 46; i++) { const x = RIM + 60 + ((i * 977) % (W - 2 * RIM - 120)); const y = 1290 + ((i * 131) % 190); ell(c, x, y, 26 + (i % 5) * 9, 5 + (i % 3) * 2, i % 2 ? '#3a2c1f' : '#5f4b36', null); }
    for (let side = 0; side < 2; side++) {
      const flag = side ? ['#2f7fd0', '#9fd2ff'] : ['#d8512f', '#ffb199'];
      c.save(); if (side) { c.translate(W, 0); c.scale(-1, 1); }
      // Underground: cellar, shafts, tunnel and dugouts, propped with timber.
      r(620, 1080, 600, 100, '#3b342d'); r(722, HILL, 142, 80, '#332c25'); r(988, CELLAR, 210, ROOF - CELLAR, '#2c251e'); r(988, ROOF, 2632, DEEP - ROOF, '#2b2119'); r(1190, ROOF - 18, 40, 18, '#2b2119');
      for (let x = 1230; x < 3580; x += 118) { r(x, ROOF, 11, DEEP - ROOF, '#5e4630'); r(x + 2, ROOF, 2, DEEP - ROOF, '#84664a'); if ((x / 118 | 0) % 2) { line(c, [[x + 64, ROOF], [x + 64, ROOF + 10]], INK, 1.5); ell(c, x + 64, ROOF + 14, 4, 5, '#ffd57a', INK, 1); } }
      for (let i = 0; i < 5; i++) { box(c, 892 + (i % 3) * 31, 1152 - (i > 2 ? 27 : 0), 28, 27, 2, '#6f5638'); r(896 + (i % 3) * 31, 1162 - (i > 2 ? 27 : 0), 20, 3, '#c9a866'); }
      for (const [p, q] of LINES) {
        const d = p - 228; r(d, G + 22, 228, ROOF - G - 22, '#2f251c'); r(d, TRENCH + 7, 228, ROOF - TRENCH - 7, '#261d15'); r(d - 36, ROOF - 18, 42, 18, '#261d15');
        // Bunk, kettle and lamp in the dugout.
        for (const y of [G + 42, G + 62]) { r(d + 138, y, 62, 5, '#7a5c3c'); r(d + 142, y - 6, 50, 6, '#7d7a5c'); r(d + 142, y - 9, 12, 5, '#c9bfa2'); } r(d + 136, G + 30, 4, 45, '#5e4630'); r(d + 198, G + 30, 4, 45, '#5e4630');
        line(c, [[d + 122, G + 22], [d + 122, G + 30]], INK, 1.5); box(c, d + 117, G + 30, 10, 13, 3, '#ffd57a');
        // Boards along the back wall of the trench, a ladder, and signs.
        c.fillStyle = '#4d3b29'; c.beginPath(); c.moveTo(p, G + 2); c.lineTo(q + RISE, G + 2); c.lineTo(q, TRENCH); c.lineTo(p, TRENCH); c.fill();
        c.save(); c.clip(); for (let y = G + 4; y < TRENCH; y += 12) { r(p, y, 260, 10, y % 24 < 12 ? '#6e543a' : '#614830'); r(p, y, 260, 1.5, '#8d7050'); } for (let x = p + 14; x < q + RISE; x += 44) r(x, G, 7, TRENCH - G, '#4a3523'); c.restore();
        for (const x of [q - 26, q - 8]) line(c, [[x, TRENCH], [x + 3, G - 12]], '#9a7850', 4); for (let y = G; y < TRENCH - 4; y += 13) line(c, [[q - 26, y + 3], [q - 6, y + 3]], '#9a7850', 3);
        if (p > LINES[0][0]) continue;
        line(c, [[p - 26, G], [p - 26, G - 40]], '#5e4630', 5); poly(c, [[p - 60, G - 46], [p - 4, G - 46], [p + 8, G - 37], [p - 4, G - 28], [p - 60, G - 28]], '#a98357', INK, 2);
        c.save(); c.translate(p - 30, G - 32.5); if (side) c.scale(-1, 1); c.fillStyle = INK; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('FRONT', 0, 0); c.restore();
      }
      // Legs of the lookout.
      for (const x of [2342, 2426]) { r(x - 4, G - 100, 8, 100, '#5e4630'); r(x - 4, G - 100, 2, 100, '#8d7050'); } line(c, [[2342, G - 10], [2426, G - 90]], '#5e4630', 5); line(c, [[2426, G - 10], [2342, G - 90]], '#5e4630', 5);
      // Howitzers on the hill, with their shells.
      for (const x of [660, 1665]) {
        c.save(); c.translate(x, HILL); line(c, [[-46, -3], [-4, -24]], '#4d4436', 9); poly(c, [[-12, -36], [72, -84], [77, -75], [-4, -22]], '#5d6350', INK, 2.4); poly(c, [[-18, -40], [14, -56], [20, -45], [-10, -26]], '#6e7560', INK, 2.2); poly(c, [[6, -66], [15, -66], [20, -14], [8, -14]], '#59604c', INK, 2.2);
        ell(c, 0, -21, 21, 21, '#5a432d', INK, 3); ell(c, 0, -21, 15, 15, '#3a2c20', null); for (let i = 0; i < 6; i++) line(c, [[0, -21], [Math.cos(i * 1.047) * 18, -21 + Math.sin(i * 1.047) * 18]], '#7a5c3c', 3); ell(c, 0, -21, 5, 5, '#8a8676'); c.restore();
      }
      // The gate: a dark passage, its steel doors standing open, and the fort's shield above.
      r(1412, HILL - 95, 88, 95, '#4a443b'); r(1500, HILL - 62, 66, 62, '#2a2621'); for (const x of [1484, 1568]) { box(c, x, HILL - 60, 15, 60, 1, '#6b5a4c', INK, 2); for (let y = HILL - 52; y < HILL; y += 15) ell(c, x + 7.5, y, 1.8, 1.8, '#b09a86', null); }
      for (let y = HILL - 84; y < HILL; y += 28) r(1430, y, 54, 2, '#39342d'); r(1444, HILL - 70, 26, 8, '#1c1815');
      // The flag of the fort, on the keep.
      line(c, [[300, HILL - 318], [300, HILL - 460]], '#cbbba6', 6); const f = Math.sin(t * 3) * 6;
      poly(c, [[303, HILL - 458], [350, HILL - 448 + f], [398, HILL - 452 - f], [392, HILL - 428 - f], [400, HILL - 406 - f], [350, HILL - 402 + f], [303, HILL - 412]], flag[0], INK, 2); ell(c, 345, HILL - 428 + f * 0.6, 11, 9, flag[1], null); for (const x of [337, 345, 353]) ell(c, x, HILL - 440 + f * 0.6, 3.4, 4.4, flag[1], null);
      // An observation balloon on its cable.
      const y = 520 + Math.sin(t * 0.5 + side) * 8; line(c, [[2160, G], [2190, y + 150]], '#3a342c', 2); for (const x of [2130, 2190, 2250]) line(c, [[x, y + 40], [2190, y + 116]], '#3a342c', 1.6);
      poly(c, [[2040, y - 26], [1990, y - 62], [2004, y - 4], [1986, y + 44], [2050, y + 24]], '#847c62', INK, 2.4); ell(c, 2170, y, 142, 56, '#9b9274', INK, 3); ell(c, 2180, y - 20, 116, 26, 'rgba(255,248,214,.22)', null); for (const x of [2100, 2170, 2240]) { c.strokeStyle = 'rgba(40,34,24,.45)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 12, 54 - Math.abs(x - 2170) * 0.12, 0, 0, 7); c.stroke(); }
      ell(c, 2170, y + 4, 22, 20, flag[0], INK, 2); box(c, 2174, y + 114, 34, 28, 4, '#8a6a44');
      // A biplane that did not make it home.
      c.save(); c.translate(3322, G - 4); c.rotate(0.62); const ink = '#4a4234';
      poly(c, [[2, -11], [-118, -5], [-150, -30], [-160, -28], [-155, 4], [2, 11]], '#857b5a', ink, 1.8); poly(c, [[0, -13], [18, -10], [20, 9], [0, 12]], '#5b5348', ink, 1.8); for (let i = 1; i < 6; i++) line(c, [[-i * 19, -9 + i * 0.8], [-i * 19, 10 - i]], '#6c6348', 1.2);
      box(c, -52, -47, 11, 88, 4, '#988d66', ink, 1.8); box(c, -24, -43, 10, 80, 4, '#a69b72', ink, 1.8); for (const [m, n] of [[-36, 30], [30, -36], [-36, -36], [30, 30]]) line(c, [[-42, m], [-22, n]], ink, 1.2); ell(c, -92, -1, 8, 8, flag[0], ink, 1.4); c.restore();
      c.restore();
    }
  },
};
