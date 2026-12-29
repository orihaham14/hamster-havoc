import { rnd, rint } from '../core.js';
import { noise1 } from './lib.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { BOUNCE } from '../terrain.js';

// Cell colours, from the theme's `mats`. The clouds are BOUNCE.
const STONE = 4; const WOOD = 5; const HULL = 6; const WICKER = 7; const BOW = [8, 9, 10, 11]; const WALL = 12; const ROOF = 13;
/** The floating islands as [middle, top, half width, depth]. */
const ISLES = [[470, 1000, 370, 250], [1450, 720, 300, 200], [2400, 1180, 420, 270], [3350, 720, 300, 200], [4330, 1000, 370, 250], [750, 520, 140, 90], [4050, 520, 140, 90]];
const HIGH = 508; const LOW = 688;
const rainbowY = (x) => { const t = (x - 1740) / 1320; return 720 - 640 * t * (1 - t); };

function path(T, x0, y0, x1, y1, v, thick = 12) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + thick / 2, thick / 2, v);
}
/** Stairs from a floor up to a ledge or through a slab of thickness s. The foot hangs, so the floor stays open. */
function flight(T, x0, floor, x1, top, v, s = 0) {
  const d = x1 > x0 ? 1 : -1; const y = floor - 44;
  if (s) { const hole = Math.round(((36 + s) * Math.abs(x1 - x0)) / (y - top)) + 12; T.rect(d > 0 ? x1 - hole : x1, top, hole, s, 0); }
  path(T, x0, y, x1, top, v);
  T.rect(d > 0 ? x0 - 34 : x0, y, 34, 12, v);
}
/** A cloud with a flat top to walk and bounce on. */
function cloud(T, cx, top, w) {
  T.rect(cx - w / 2, top, w, 22, BOUNCE);
  for (let x = cx - w / 2 + 20; x <= cx + w / 2 - 20; x += 36) T.circle(x, top + 24, 22, BOUNCE);
}

/** A hot-air balloon that rises or sinks after every round, basket, passengers and all. */
const hotair = {
  box: (g) => ({ x: g.x - 48, y: g.y + 12, w: 96, h: 16 }),
  busy: (g) => !!g.go,
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    g.to = g.y > (HIGH + LOW) / 2 ? HIGH : LOW;
    g.go = true;
    sim.emit('fx', { x: g.x, y: g.y - 70, n: 10, col: ['#ffd23f', '#ff8a2a'], up: 1.5 });
    return true;
  },
  step(sim, g) {
    if (!g.go) return;
    const dy = Math.max(-1.5, Math.min(1.5, g.to - g.y));
    const top = g.y + dy + 12;
    const blocked = sim.alive().some((h) => {
      if (Math.abs(h.x - g.x) > 55) return false;
      if (Math.abs(h.y + 11 - (g.y + 12)) < 4) return dy < 0 && !sim.T.fits(h.x, h.y + dy - 1, 8);
      return h.y + 10 > top && h.y - 10 < top + 16;
    });
    if (blocked) { g.go = false; return; }
    sim.shift(g, 0, dy);
    if (g.y === g.to) g.go = false;
  },
  draw(c, g, view) {
    const sway = Math.sin((view?.time || 0) * 1.4 + g.x) * 3;
    for (const x of [-44, 44]) line(c, [[x, 14], [x * 0.55 + sway, -112]], '#6b4428', 3);
    envelope(c, sway, -185, 76, g.n ? '#7b5ce0' : '#ff6b4a', '#ffd23f');
    box(c, -9, -108, 18, 12, 3, '#8d99a3', INK, 1.6); poly(c, [[-6, -108], [0, -122 - Math.abs(sway) * 2], [6, -108]], '#ffb52e', null);
    box(c, -50, 11, 100, 20, 6, '#c98a4a', INK, 2.2);
    for (let x = -40; x <= 40; x += 16) line(c, [[x, 13], [x, 29]], '#8a5a30', 2);
    line(c, [[-48, 20], [48, 20]], '#8a5a30', 2);
    const up = g.go ? g.to < g.y : g.y > (HIGH + LOW) / 2;
    poly(c, up ? [[-7, 50], [7, 50], [0, 40]] : [[-7, 40], [7, 40], [0, 50]], '#ffffff', INK, 1.4);
  },
};
function envelope(c, x, y, r, col, stripe) {
  c.beginPath(); c.moveTo(x - r * 0.4, y + r * 1.02); c.bezierCurveTo(x - r * 1.35, y + r * 0.2, x - r * 1.1, y - r, x, y - r); c.bezierCurveTo(x + r * 1.1, y - r, x + r * 1.35, y + r * 0.2, x + r * 0.4, y + r * 1.02); c.closePath();
  c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(x - r * 0.14, y + r); c.bezierCurveTo(x - r * 0.7, y, x - r * 0.55, y - r * 0.8, x, y - r); c.bezierCurveTo(x + r * 0.55, y - r * 0.8, x + r * 0.7, y, x + r * 0.14, y + r); c.closePath();
  c.fillStyle = stripe; c.fill();
  ell(c, x - r * 0.5, y - r * 0.45, r * 0.12, r * 0.22, 'rgba(255,255,255,.55)', null, 0, 0.6);
}

export default {
  name: 'Balloon Sky', theme: 'sky', w: 4800, h: 1700, big: 1, waterStep: 80,
  text: 'Balloons rise and sink after every round. Clouds bounce you. Do not fall off!',
  colors: {
    sky: ['#3fa9f5', '#d9f4ff'], far: ['#a9d8f7', '#8cc5ee'], soil: ['#b9794a', '#9f6339'], top: '#8fe04c', top2: '#4ea335', water: '#e3f1ff', sun: '#fff6b8', shape: 'clouds',
    mats: {
      4: ['#8d8fb0', '#c2c4dd', (x, y) => (y % 28 < 3 || (x + (((y / 28) | 0) % 2) * 30) % 60 < 3 ? 0.8 : 1)],
      5: ['#cf9452', '#f7cd8c', (x) => (x % 24 < 3 ? 0.76 : 1)],
      6: ['#b8483f', '#f08a6c', (x, y) => (y % 17 < 3 ? 0.76 : x % 70 < 3 ? 0.85 : 1)],
      7: ['#c98a4a', '#eec085', (x, y) => ((((x / 8) | 0) + ((y / 8) | 0)) % 2 ? 0.86 : 1)],
      8: ['#ff5a5f', '#ff8a8d'], 9: ['#ffd23f', '#ffd23f'], 10: ['#4fd66a', '#4fd66a'], 11: ['#4aa8ff', '#4aa8ff'],
      12: ['#f6ead6', '#ffffff', (x, y) => (y % 20 < 2 || (x + (((y / 20) | 0) % 2) * 20) % 40 < 2 ? 0.87 : 1)],
      13: ['#8a5fd0', '#c4a6ff', (x, y) => ((x + (((y / 12) | 0) % 2) * 9) % 18 < 2 || y % 12 < 2 ? 0.8 : 1)],
      21: ['#f4f8ff', '#ffffff', (x, y) => (((x % 40) - 20) * ((x % 40) - 20) + ((y % 30) - 15) * ((y % 30) - 15) < 110 ? 1.04 : 0.94)],
    },
    paint(c, n, w, h) {
      const puff = (x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * 0.42, 0, 0, 7); c.ellipse(x - r * 0.45, y - r * 0.2, r * 0.45, r * 0.4, 0, 0, 7); c.ellipse(x + r * 0.3, y - r * 0.3, r * 0.5, r * 0.45, 0, 0, 7); c.fill(); };
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3fa0f0'); g.addColorStop(1, '#d9f4ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        ell(c, w * 0.2, h * 0.2, 60, 60, '#fff6b8', null); c.globalAlpha = 0.3; ell(c, w * 0.2, h * 0.2, 95, 95, '#fff6b8', null); c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 9; i++) puff((i * 331 + 60) % w, h * (0.2 + ((i * 37) % 60) / 100), 30 + ((i * 23) % 34));
        return;
      }
      for (let i = 0; i < 4; i++) {
        const x = 140 + i * 340 + n * 130; const y = h * (0.45 + n * 0.14) + ((i * 71) % 90); const r = 45 + n * 22;
        poly(c, [[x - r, y], [x + r, y], [x + r * 0.2, y + r * 1.1], [x - r * 0.3, y + r * 0.8]], n === 1 ? '#8fc2e8' : '#77aede', null);
        ell(c, x, y, r, r * 0.2, n === 1 ? '#a8dcc0' : '#8ecb98', null);
      }
      c.fillStyle = n === 1 ? 'rgba(255,255,255,.65)' : 'rgba(255,255,255,.9)';
      for (let i = 0; i < 9; i++) puff(i * 165 + n * 70, h * (0.9 + n * 0.05) + ((i * 29) % 30), 90 + ((i * 41) % 60));
    },
  },
  gear: [{ kind: 'hotair', x: 1000, y: HIGH, to: HIGH, go: false, n: 0 }, { kind: 'hotair', x: 3800, y: HIGH, to: HIGH, go: false, n: 1 }],
  parts: { hotair },
  make(T, o) {
    const n = noise1(o, 55);
    for (const [cx, top, hw, depth] of ISLES) {
      for (let i = -hw; i <= hw; i++) {
        const k = 1 - (i * i) / (hw * hw);
        const d = 18 + depth * Math.sqrt(k) * (0.55 + n(cx + i * 1.4) * 0.6);
        T.rect(cx + i, top, 1, d, 1);
        const soft = 46 + n(cx * 2 + i) * 30;
        if (d > soft) T.rect(cx + i, top + soft, 1, d - soft, STONE);
      }
    }

    // Both sides are alike: burrow, stairs, plank ways, cloud bridge and a tethered balloon.
    for (const m of [1, -1]) {
      const X = (x) => (m < 0 ? T.w - x : x);
      const R = (x, y, w, h, v) => T.rect(m < 0 ? T.w - x - w : x, y, w, h, v);
      for (let i = 0; i <= 75; i++) T.circle(X(530 - i * 2), 964 + i * 1.34, 36, 0);
      R(180, 1032, 220, 68, 0); R(60, 1048, 140, 52, 0); R(200, 1100, 200, 14, STONE);
      // Up to the little high island, and on to the middle island.
      flight(T, X(250), 1000, X(616), 520, WOOD);
      flight(T, X(640), 1000, X(1160), 720, WOOD);
      // Down to the cloud, then the long bridge to the windmill, with a way down to the low cloud.
      path(T, X(832), 1000, X(1062), 1190, WOOD);
      cloud(T, X(1170), 1190, 240);
      path(T, X(1286), 1190, X(1990), 1180, WOOD);
      cloud(T, X(1800), 1520, 300);
      R(1500, 1170, 66, 40, 0);
      flight(T, X(1800), 1520, X(1500), 1188, WOOD, 16);
      // Up to the airship.
      flight(T, X(1250), 720, X(1992), 360, WOOD);
      // A tethered balloon's basket.
      R(420, 560, 100, 14, WICKER); R(420, 546, 10, 14, WICKER);
    }

    // The rainbow.
    for (let x = 1740; x <= 3060; x++) for (let i = 0; i < 4; i++) T.rect(x, rainbowY(x) + i * 6, 1, 6, BOW[i]);

    // The airship: deck, hull, cabin and a roof deck.
    for (let x = 1990; x <= 2810; x++) { const k = 1 - ((x - 2400) / 415) * ((x - 2400) / 415); T.rect(x, 360, 1, 16 + 70 * Math.sqrt(Math.max(0, k)), HULL); }
    T.rect(1990, 360, 821, 12, WOOD);
    T.rect(2230, 250, 340, 14, ROOF); T.rect(2230, 264, 14, 96, WALL); T.rect(2556, 264, 14, 96, WALL);
    T.rect(2230, 290, 14, 70, 0); T.rect(2556, 290, 14, 70, 0);
    flight(T, 2690, 360, 2570, 250, WOOD);

    // The windmill.
    T.rect(2300, 900, 14, 280, WALL); T.rect(2506, 900, 14, 280, WALL); T.rect(2300, 900, 220, 16, ROOF); T.rect(2314, 1040, 192, 14, WOOD);
    for (const x of [2300, 2506]) { T.rect(x, 1100, 14, 80, 0); T.rect(x, 966, 14, 74, 0); }
    flight(T, 2462, 1180, 2344, 1040, WOOD, 14); flight(T, 2358, 1040, 2480, 900, WOOD, 16);
    for (const x of [2286, 2534]) T.rect(x - 14, 966 + 74, 28, 12, WOOD);

    // Boulders and toadstools for cover.
    for (const [x, y] of [[760, 1000], [1530, 720], [2120, 1180], [2700, 1180], [3280, 720], [4040, 1000]]) {
      if (rnd(o) < 0.25) continue;
      const px = x + rint(o, -30, 30);
      if (rnd(o) < 0.5) T.circle(px, y, rint(o, 20, 30), STONE);
      else { T.rect(px - 7, y - 26, 14, 26, WALL); for (let i = -26; i <= 26; i++) T.rect(px + i, y - 26 - 20 * Math.sqrt(1 - (i * i) / 700), 1, 20 * Math.sqrt(1 - (i * i) / 700), BOW[0]); }
    }
  },
  back(c, view) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const t = view?.time || 0;
    // Roots and vines under the islands.
    for (const [cx, top, hw, depth] of ISLES) {
      for (let i = 0; i < hw / 30; i++) {
        const x = cx - hw * 0.8 + i * 48; if (x > cx + hw * 0.85) break;
        const u = (x - cx) / hw; const y = top + depth * Math.sqrt(1 - u * u) * 0.5;
        const len = 60 + ((i * 53 + cx) % 90); const s = Math.sin(t + i + cx) * 5;
        c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 18, y + len * 0.4, x + 20, y + len * 0.7, x + s, y + len); c.strokeStyle = i % 3 ? '#8a5a38' : '#4ea335'; c.lineWidth = i % 3 ? 5 : 4; c.stroke();
        if (!(i % 3)) ell(c, x + s, y + len, 8, 5, '#8fe04c', null, 0, 0.5);
      }
    }
    // Insides of the burrows, airship cabin and windmill.
    for (const x of [170, 4400]) box(c, x, 1028, 230, 76, 30, '#6d4530', null);
    r(2244, 264, 312, 96, '#ffe2b0'); for (const x of [2300, 2400, 2500]) { ell(c, x, 306, 19, 19, '#8fd4f7', '#c9962f', 6); }
    r(2314, 916, 192, 264, '#d9c4a6'); r(2386, 1110, 48, 70, '#9a6a48'); ell(c, 2410, 975, 24, 24, '#8fd4f7', INK, 4);
    // Windmill blades.
    c.save(); c.translate(2410, 884); c.rotate(t * 0.5);
    for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); box(c, 26, -4, 150, 34, 4, '#fff3da', INK, 2.5); for (let x = 55; x < 170; x += 30) line(c, [[x, -2], [x, 28]], '#b89a70', 3); line(c, [[0, 0], [176, 0]], '#8a5a38', 9); }
    ell(c, 0, 0, 18, 18, '#8a5fd0', INK, 3); c.restore();
    // The airship's envelope, rigging and propeller.
    for (const x of [2060, 2260, 2540, 2740]) line(c, [[x, 362], [2400 + (x - 2400) * 0.8, 170]], '#6b4428', 4);
    ell(c, 2400, 100, 500, 100, '#ffcf4a', null);
    c.save(); c.beginPath(); c.ellipse(2400, 100, 500, 100, 0, 0, 7); c.clip(); for (let x = 1960; x < 2880; x += 180) r(x, 0, 76, 200, '#ff8a5a'); c.restore();
    ell(c, 2400, 100, 500, 100, null, INK, 4); ell(c, 2250, 55, 130, 18, 'rgba(255,255,255,.5)', null);
    poly(c, [[1930, 100], [1850, 30], [1880, 100], [1850, 170]], '#ff6b4a', INK, 3);
    ell(c, 2850, 390, 8, 40 * Math.abs(Math.sin(t * 9)) + 6, '#c9d6df', INK, 2); line(c, [[2800, 392], [2850, 390]], INK, 8);
    // Tethered balloons.
    for (const [x, col] of [[470, '#4fd66a'], [4330, '#ff7eb6']]) {
      for (const d of [-44, 44]) line(c, [[x + d, 564], [x + d * 0.5, 440]], '#6b4428', 3);
      envelope(c, x, 370, 72, col, '#ffffff'); line(c, [[x, 574], [x + 30, 960]], 'rgba(107,68,40,.6)', 3);
    }
    // Rope rails along the plank ways.
    for (const m of [1, -1]) {
      const X = (x) => (m < 0 ? 4800 - x : x);
      for (const [x0, y0, x1, y1] of [[640, 956, 1160, 720], [1286, 1190, 1990, 1180], [1250, 676, 1992, 360], [250, 956, 616, 520]]) {
        line(c, [[X(x0), y0 - 34], [X(x1), y1 - 34]], '#c9a06a', 3);
        for (let i = 0; i <= 6; i++) { const x = x0 + ((x1 - x0) * i) / 6; const y = y0 + ((y1 - y0) * i) / 6; line(c, [[X(x), y - 36], [X(x), y + 4]], '#a8794a', 3); }
      }
    }
    // Trees.
    for (const [x, y, s] of [[150, 1000, 1.2], [720, 1000, 0.8], [1350, 720, 1], [2760, 1180, 1.3], [2060, 1180, 0.8], [3480, 720, 1.1], [4150, 1000, 0.8], [4640, 1000, 1.2], [790, 520, 0.7], [4010, 520, 0.7]]) {
      r(x - 6 * s, y - 60 * s, 12 * s, 60 * s, '#8a5a38');
      for (const [dx, dy, k] of [[0, -90, 36], [-26, -66, 26], [26, -68, 28]]) ell(c, x + dx * s, y + dy * s, k * s, k * s, '#6cc94a', '#3f8c33', 3);
      ell(c, x - 10 * s, y - 100 * s, 10 * s, 7 * s, '#a5ea77', null);
    }
  },
};
