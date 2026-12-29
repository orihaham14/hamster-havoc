import { rnd, rint } from '../core.js';
import { noise1 } from './lib.js';
import { INK, box, ell, poly, line } from '../../draw.js';

// Cell colours, from the theme's `mats`.
const CYAN = 4; const PINK = 5; const LIME = 6; const WOOD = 7; const STEEL = 8; const GOLD = 9; const SLATE = 10; const BRICK = 11;
const GLOW = ['#4fe3ff', '#ff6fc8', '#8dff6a'];
/** Rooms as [middle, floor, width, height]. */
const ROOMS = [
  [600, 520, 800, 250], [2300, 520, 1000, 300], [3900, 520, 900, 250],
  [260, 1050, 380, 210], [1300, 1050, 900, 300], [3100, 1050, 1000, 320], [4340, 1050, 420, 230],
  [600, 1560, 900, 300], [2300, 1560, 1400, 360], [4000, 1560, 900, 300],
];
/** Flat tunnels as [from, to, floor]. */
const HALLS = [[1000, 1800, 520], [2800, 3450, 520], [450, 850, 1050], [1750, 2600, 1050], [3550, 4130, 1050], [1050, 1600, 1560], [3000, 3550, 1560]];
/** Sloping shafts from an upper floor down to a lower one, as [x0, y0, x1, y1]. */
const SHAFTS = [
  [1050, 150, 640, 520], [1500, 150, 1950, 520], [3150, 150, 3650, 520],
  [420, 520, 1000, 1050], [2100, 520, 1650, 1050], [2600, 520, 3000, 1050], [4050, 520, 3480, 1050],
  [1150, 1050, 650, 1560], [1350, 1050, 1800, 1560], [3250, 1050, 2820, 1560], [3400, 1050, 3900, 1560],
];
const CRYSTALS = [[760, 520, 0], [2500, 520, 1], [3820, 520, 2], [930, 1050, 2], [2830, 1050, 0], [250, 1560, 1], [2920, 1560, 2], [4150, 1560, 0]];
const LIFTS = [{ x: 2350, top: 508, bottom: 1038 }, { x: 4300, top: 1038, bottom: 1548 }];
const LAMPS = [[320, 400], [900, 400], [1300, 462], [2000, 330], [2650, 330], [3150, 462], [3700, 380], [4200, 380], [650, 992], [1300, 850], [2200, 992], [3100, 830], [3850, 992], [600, 1360], [1300, 1502], [2300, 1330], [3300, 1502], [4000, 1360]];

function path(T, x0, y0, x1, y1, v, thick = 12) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + thick / 2, thick / 2, v);
}
/** A crystal spike growing from x,y; `up` is 1 from a floor and -1 from a ceiling. */
function spike(T, x, y, w, h, up, v) {
  for (let i = 0; i < h; i++) { const half = Math.max(1, Math.round((w / 2) * (i < h * 0.6 ? 1 : (h - i) / (h * 0.4)))); T.rect(x - half, up > 0 ? y - i - 1 : y + i, half * 2, 1, v); }
}

/** A platform on a rope that goes between two floors. */
const minelift = {
  label: 'Ride lift',
  box: (g) => ({ x: g.x - 43, y: g.y + 12, w: 86, h: 14 }),
  busy: (g) => !!g.go,
  use(sim, g) {
    if (g.go) return false;
    const at = LIFTS[g.n];
    g.to = g.y > (at.top + at.bottom) / 2 ? at.top : at.bottom;
    g.go = true; g.rev = false;
    sim.emit('tick', { x: g.x, y: g.y });
    return true;
  },
  step(sim, g) {
    if (!g.go) return;
    const at = LIFTS[g.n];
    const dy = Math.max(-2.5, Math.min(2.5, g.to - g.y));
    const near = sim.alive().filter((h) => Math.abs(h.x - g.x) < 50);
    const riding = (h) => Math.abs(h.y + 11 - (g.y + 12)) < 4;
    const top = g.y + dy + 12;
    // Like a lift door: anything in the way sends it back, and a second time stops it.
    const blocked = near.some((h) => (riding(h) ? dy < 0 && !sim.T.fits(h.x, h.y + dy - 1, 8) : h.y + 10 > top && h.y - 10 < top + 14));
    if (blocked) {
      if (g.rev) { g.go = false; return; }
      g.rev = true; g.to = g.to === at.top ? at.bottom : at.top;
      return;
    }
    sim.shift(g, 0, dy);
    if (g.y === g.to) { g.go = false; sim.emit('tick', { x: g.x, y: g.y }); }
  },
  draw(c, g) {
    const at = LIFTS[g.n]; const up = at.top - g.y - 60;
    for (const x of [-36, 36]) line(c, [[x, 12], [x, up]], '#8d99a3', 3);
    ell(c, 0, up, 14, 14, '#ffc629', INK, 2); ell(c, 0, up, 4, 4, INK, null);
    line(c, [[-36, up], [36, up]], '#6b4428', 8);
    box(c, -43, 12, 86, 14, 3, '#a8653a', INK, 2.2);
    for (let i = -30; i <= 30; i += 20) line(c, [[i, 14], [i, 24]], '#6b4428', 2);
    for (const x of [-36, 36]) ell(c, x, 14, 4, 4, '#ffc629', INK, 1.4);
    poly(c, [[-7, 24], [7, 24], [0, 31]], g.go ? '#ff4b55' : '#3ddc84', INK, 1.4);
  },
};
/** The bell at the far end of a lift's shaft brings the platform over. */
const liftbell = {
  label: 'Call lift',
  use(sim, g) {
    const l = sim.s.gear.find((q) => q.kind === 'minelift' && q.n === g.n);
    if (!l || l.go || Math.abs(l.y - g.y) < 4) { sim.emit('nope', {}); return false; }
    l.to = g.y; l.go = true; l.rev = false;
    sim.emit('beep', { x: g.x, y: g.y });
    return true;
  },
  draw(c) {
    line(c, [[0, 11], [0, -14]], '#6b4428', 5);
    poly(c, [[-9, -10], [-6, -22], [0, -25], [6, -22], [9, -10]], '#ffc629', INK, 1.8); ell(c, 0, -9, 3, 3, '#c47a2c', INK, 1);
  },
};
/** A hamster that ends its turn beside the crystals gets a little health back. */
const crystal = {
  step(sim, g) { if (!sim.T.solid(g.x, g.y + 15)) g.gone = true; },
  between(sim, g) {
    const h = sim.active;
    if (!h || h.dead || Math.abs(h.x - g.x) > 40 || Math.abs(h.y - g.y) > 26 || h.hp >= h.max || h.hp <= 0) return false;
    sim.healHam(h, 8);
    sim.emit('fx', { x: g.x, y: g.y - 8, n: 14, col: [GLOW[g.c], '#ffffff'], up: 1.5 });
    return true;
  },
  draw(c, g, view) {
    const col = GLOW[g.c]; const k = 0.75 + Math.sin((view?.time || 0) * 2.4 + g.x) * 0.25;
    c.globalAlpha = 0.16 * k; ell(c, 0, -4, 44, 38, col, null); c.globalAlpha = 0.28 * k; ell(c, 0, -2, 27, 24, col, null); c.globalAlpha = 1;
    c.translate(0, 11); c.scale(1.2, 1.2); c.translate(0, -11);
    for (const [x, w, h, a] of [[-15, 9, 22, -0.35], [13, 10, 26, 0.3], [-3, 12, 36, -0.06], [22, 7, 14, 0.6], [-23, 7, 12, -0.6]]) {
      c.save(); c.translate(x, 11); c.rotate(a);
      poly(c, [[-w / 2, 0], [-w / 2, -h * 0.7], [0, -h], [w / 2, -h * 0.7], [w / 2, 0]], col, INK, 1.6); line(c, [[-w / 6, -2], [-w / 6, -h * 0.68]], '#ffffff', 1.6); c.restore();
    }
    c.fillStyle = '#fff'; c.font = '14px sans-serif'; c.textAlign = 'center'; c.fillText('+', 0, -32 - k * 4);
  },
};

export default {
  name: 'Crystal Mine', theme: 'caves', w: 4600, h: 1800, big: 1, waterStep: 90,
  text: 'End your turn by the crystals to heal. Ride the lifts, and mind the dark lake.',
  colors: {
    sky: ['#0b0a24', '#2c2150'], far: ['#1d1740', '#15102e'], soil: ['#55467a', '#473a68'], top: '#c9b3e8', top2: '#7b649f', water: '#16a3b0', sun: null, shape: 'peaks',
    mats: {
      4: ['#2fbfe6', '#d4fbff', (x, y) => ((x + y) % 16 < 4 ? 1.25 : (x - y + 4096) % 22 < 4 ? 0.8 : 1)],
      5: ['#e54fae', '#ffd6f0', (x, y) => ((x + y) % 16 < 4 ? 1.22 : (x - y + 4096) % 22 < 4 ? 0.8 : 1)],
      6: ['#57cf4b', '#e0ffc8', (x, y) => ((x + y) % 16 < 4 ? 1.22 : (x - y + 4096) % 22 < 4 ? 0.8 : 1)],
      7: ['#a86a39', '#dfa462', (x, y) => (x % 24 < 3 || y % 17 < 2 ? 0.8 : 1)],
      8: ['#8894a8', '#dbe4f0', 24],
      9: ['#f2b01d', '#ffee8a', (x, y) => ((x * 3 + y * 5) % 23 < 5 ? 1.3 : 1)],
      10: ['#2f2a4c', '#6a5c92', (x, y) => ((x + y * 2) % 40 < 6 ? 1.15 : 1)],
      11: ['#a4506a', '#d9849a', (x, y) => (y % 16 < 3 || (x + (((y / 16) | 0) % 2) * 17) % 34 < 3 ? 0.78 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b0a24'); g.addColorStop(1, '#3a2a62'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + (i % 7) / 10})`; c.fillRect((i * 733) % w, (i * 389) % (h * 0.7), 1 + (i % 3), 1 + (i % 3)); }
        ell(c, w * 0.78, h * 0.18, 46, 46, '#fff4c8', null); ell(c, w * 0.8, h * 0.15, 38, 38, '#1a1438', null);
        return;
      }
      c.fillStyle = n === 1 ? '#2b2056' : '#1d1640'; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (0.34 + n * 0.14) + Math.abs(((x / w) * (4 + n * 2) + n * 0.3) % 1 - 0.5) * 210 - 50);
      c.lineTo(w, h); c.fill();
    },
  },
  gear: [
    ...LIFTS.map((l, n) => ({ kind: 'minelift', x: l.x, y: l.top, to: l.top, go: false, rev: false, n })),
    ...LIFTS.map((l, n) => ({ kind: 'liftbell', x: l.x + 72, y: l.top, n })),
    ...LIFTS.map((l, n) => ({ kind: 'liftbell', x: l.x - 72, y: l.bottom, n })),
    ...CRYSTALS.map(([x, y, col]) => ({ kind: 'crystal', x, y: y - 12, c: col })),
  ],
  parts: { minelift, liftbell, crystal },
  make(T, o) {
    const n = noise1(o, 70);
    T.rect(0, 150, T.w, T.h - 150, 1);

    for (const [cx, floor, w, h] of ROOMS) {
      for (let i = -w / 2; i < w / 2; i++) {
        const k = 1 - (4 * i * i) / (w * w);
        const top = floor - h * (0.55 + 0.45 * Math.sqrt(k)) + n(cx + i + floor) * 30;
        T.rect(cx + i, top, 1, floor - top, 0);
      }
      // Crystals and stone teeth hang from the roof.
      for (let i = 0; i < w / 130; i++) {
        const x = cx - w * 0.38 + i * 130 + rint(o, -30, 30);
        let y = floor - h * 1.1; while (y < floor && T.solid(x, y)) y++;
        const v = rnd(o) < 0.55 ? CYAN + rint(o, 0, 2) : 1;
        spike(T, x, y - 4, rint(o, 14, 24), rint(o, 30, 58), -1, v); spike(T, x + 14, y - 4, 10, rint(o, 14, 28), -1, v);
      }
    }
    for (const [a, b, floor] of HALLS) T.rect(a, floor - 74, b - a, 74, 0);
    // The dark lake, with a broken rail bridge over it.
    T.rect(1950, 1560, 700, T.h - 1560, 0);
    for (const x of [1950, 2200, 2450]) T.rect(x, 1560, 200, 14, WOOD);
    for (const x of [2035, 2565]) for (let y = 1574; y < T.h; y++) T.rect(x - (y - 1574) * 0.12, y, 30 + (y - 1574) * 0.24, 1, SLATE);

    // Shafts: a dug slope, with a plank way whose foot hangs so the floor stays open.
    for (const [x0, y0, x1, y1] of SHAFTS) {
      const steps = Math.ceil((y1 - y0) / 2);
      for (let i = 0; i <= steps; i++) T.circle(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps - 38, 38, 0);
    }
    for (const [x0, y0, x1, y1] of SHAFTS) {
      const d = x1 > x0 ? 1 : -1;
      path(T, x0, y0, x1, y1 - 44, WOOD);
      T.rect(d > 0 ? x1 : x1 - 34, y1 - 44, 34, 12, WOOD);
    }

    // Lift shafts.
    for (const l of LIFTS) {
      T.rect(l.x - 44, l.top + 12, 88, l.bottom - l.top, 0);
      for (const x of [l.x - 72, l.x + 72]) { T.rect(x - 24, l.top - 50, 48, 62, 0); T.rect(x - 24, l.bottom - 50, 48, 62, 0); }
    }

    // Surface: two sheds and the winding tower.
    for (const x of [2100, 4200]) {
      T.rect(x, 62, 220, 12, WOOD); T.rect(x + 6, 74, 12, 26, BRICK); T.rect(x + 202, 74, 12, 26, BRICK);
    }
    for (let i = 0; i < 6; i++) { const x = 200 + i * 780 + rint(o, 0, 80); T.circle(x, 156, rint(o, 18, 28), SLATE); }

    // Ore seams and buried crystals.
    for (let i = 0; i < 55; i++) {
      const x = rint(o, 40, T.w - 40); const y = rint(o, 230, 1740); const v = rnd(o) < 0.35 ? GOLD : CYAN + rint(o, 0, 2);
      if (T.at(x, y) !== 1 || T.at(x, y - 22) !== 1 || T.at(x, y + 22) !== 1) continue;
      for (let k = 0; k < 4; k++) T.circle(x + rint(o, -10, 10), y + rint(o, -8, 8), rint(o, 6, 10), v);
    }

    // Carts and crates left lying about.
    for (const [x, floor] of [[1400, 520], [3050, 520], [2000, 1050], [700, 1050], [1230, 1560], [3200, 1560]]) {
      if (rnd(o) < 0.25) continue;
      const px = x + rint(o, -50, 50);
      T.rect(px, floor - 30, 54, 24, STEEL); T.rect(px + 8, floor - 30, 38, 16, 0); T.circle(px + 12, floor - 6, 7, SLATE); T.circle(px + 42, floor - 6, 7, SLATE);
    }
    // Room to stand at every crystal.
    for (const [x, y] of CRYSTALS) { T.rect(x - 32, y - 40, 64, 40, 0); T.rect(x - 32, y, 64, 12, SLATE); }
  },
  back(c, view) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const glow = (x, y, rad, col) => {
      const g = c.createRadialGradient(x, y, 4, x, y, rad); g.addColorStop(0, `${col}66`); g.addColorStop(0.5, `${col}22`); g.addColorStop(1, `${col}00`);
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };
    r(0, 152, 4600, 1648, '#161029');
    for (const [cx, floor, w, h] of ROOMS) {
      ell(c, cx, floor - h * 0.25, w * 0.46, h * 0.72, '#231a40', null);
      for (let i = -2; i <= 2; i++) { const x = cx + i * w * 0.17; poly(c, [[x - 30, floor], [x - 8, floor - h * (0.5 + ((i + 5) % 3) * 0.14)], [x + 14, floor - h * 0.36], [x + 34, floor]], '#2e2352', null); }
    }
    // Pit props and lamps.
    for (const [a, b, floor] of HALLS) {
      r(a, floor - 74, b - a, 74, '#221839');
      for (let x = a + 40; x < b; x += 130) { r(x, floor - 74, 12, 74, '#5e3d28'); r(x + 78, floor - 74, 12, 74, '#5e3d28'); r(x - 8, floor - 74, 106, 11, '#7a5232'); }
      for (let x = a; x < b; x += 24) r(x, floor - 4, 10, 4, '#5e3d28');
      r(a, floor - 7, b - a, 3, '#8894a8');
    }
    for (const x of [1950, 2150, 2400, 2640]) r(x - 4, 1568, 10, 190, '#4a3040');
    r(1950, 1690, 700, 68, 'rgba(79,227,255,.14)');
    for (const l of LIFTS) { r(l.x - 44, l.top + 12, 88, l.bottom - l.top, '#120c22'); for (let y = l.top + 40; y < l.bottom; y += 60) line(c, [[l.x - 44, y], [l.x + 44, y + 40]], '#3a2c4c', 6); }
    const t = view?.time || 0;
    for (const [i, [x, y]] of LAMPS.entries()) {
      glow(x, y, 120 + Math.sin(t * 3 + i) * 6, '#ffc75a');
      line(c, [[x, y - 30], [x, y - 8]], '#4a3040', 3); box(c, x - 7, y - 9, 14, 18, 4, '#ffd978', INK, 2); r(x - 9, y - 12, 18, 5, '#4a3040');
    }
    for (const [i, [cx, floor, w, h]] of ROOMS.entries()) {
      glow(cx - w * 0.3, floor - h * 0.5, 170, GLOW[i % 3]); glow(cx + w * 0.28, floor - h * 0.3, 140, GLOW[(i + 1) % 3]);
    }
    // The winding tower and sheds on the surface.
    c.strokeStyle = '#6b4428';
    for (const [a, b] of [[2270, 2350], [2430, 2350]]) line(c, [[a, 152], [b, 8]], '#6b4428', 12);
    line(c, [[2294, 108], [2406, 108]], '#6b4428', 8); ell(c, 2350, 24, 30, 30, null, '#8894a8', 7); ell(c, 2350, 24, 7, 7, '#ffc629', INK, 2);
    for (const x of [2100, 4200]) { r(x + 16, 74, 188, 78, '#5b3348'); box(c, x + 90, 92, 36, 34, 3, '#ffd978', INK, 3); }
    for (const [x, y, s] of [[180, 152, 1], [330, 152, 0.7], [1700, 152, 0.9], [2900, 152, 1.1], [3050, 152, 0.7], [4500, 152, 0.9]]) {
      for (let i = 0; i < 3; i++) poly(c, [[x - (40 - i * 9) * s, y - i * 28 * s], [x, y - (52 + i * 28) * s], [x + (40 - i * 9) * s, y - i * 28 * s]], '#1f4a4c', null);
    }
  },
};
