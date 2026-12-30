// Every picture in the game is drawn here in code, so there are no image files.

import { eachRun } from './sim/loose.js';
import { INK, ell, poly, box, line } from './draw.js';
import { WEAPONS } from './sim/weapons/index.js';
import { MAPS } from './sim/maps/index.js';
import { FOAM_GAP, FOAM, WOOD, ICE, BOUNCE, HONEY } from './sim/terrain.js';
import { isBuilt } from './sim/buildings.js';

export { ell, poly, box };
export const TEAM = [
  { main: '#ff5d3b', dark: '#b8321a', light: '#ffb199' },
  { main: '#1f8fff', dark: '#0d549e', light: '#9fd2ff' },
];
const FUR = {
  gunner: ['#e2a04f', '#fff0d2'], medic: ['#f6e7cf', '#ffffff'], engineer: ['#c98645', '#ffe7bf'], digger: ['#8d6242', '#e9cfa9'],
  scout: ['#f0bd68', '#fff4db'], sniper: ['#8f8a86', '#e8e2da'], bomber: ['#5b4a45', '#d9c2ad'], guard: ['#b97a56', '#f4d8b9'],
};
/** Pictures that are not weapons. Each weapon brings its own `icon`. */
export const ICON = {
  heart(c) { c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-18, -2, -9, -14, 0, -5); c.bezierCurveTo(9, -14, 18, -2, 0, 10); c.fillStyle = '#ff4b55'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); },
};
for (const [id, w] of Object.entries(WEAPONS)) if (w.icon) ICON[id] = w.icon;
const cache = new Map();
export function iconURL(id, px = 96) {
  if (!cache.has(id)) {
    const k = document.createElement('canvas'); k.width = k.height = px;
    const c = k.getContext('2d'); c.translate(px / 2, px / 2); c.scale(px / 37, px / 37); ICON[id](c);
    cache.set(id, k.toDataURL());
  }
  return cache.get(id);
}

const HAT = {
  gunner(c) { c.beginPath(); c.ellipse(0, -16, 12, 9, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#6d8a45'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); box(c, -13, -17.5, 26, 3.6, 1.8, '#55702f'); },
  medic(c) { box(c, -8, -26, 16, 9, 3, '#fff'); box(c, -1.2, -25, 2.4, 7, 0, '#ff4b55', null); box(c, -3.5, -22.7, 7, 2.4, 0, '#ff4b55', null); },
  engineer(c) { c.beginPath(); c.ellipse(0, -17, 10.5, 9, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#ffc629'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); box(c, -8, -18.6, 21, 3.4, 1.7, '#ffc629'); box(c, -1.8, -27, 3.6, 9, 1.5, '#ffe27a'); },
  digger(c) { c.beginPath(); c.ellipse(0, -17, 10.5, 8, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#d9762b'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); ell(c, 4, -21, 3.4, 3.4, '#fff7b0'); },
  scout(c) { box(c, -11, -18, 22, 4, 2, '#3b7d4f'); poly(c, [[-9, -18], [-14, -26], [-6, -21]], '#ff5d8a'); poly(c, [[-7, -18], [-9, -28], [-2, -20]], '#ffd23f'); },
  sniper(c) { poly(c, [[-12, -14], [-7, -26], [4, -27], [11, -19], [12, -14]], '#4b5a3a'); box(c, -15, -16, 30, 3.4, 1.7, '#3c482e'); },
  bomber(c) { box(c, -12, -17, 24, 5, 2.5, '#39444c'); ell(c, -3, -15, 4.4, 4, '#9be8ff'); ell(c, 6, -15, 4.4, 4, '#9be8ff'); },
  guard(c) { c.beginPath(); c.ellipse(0, -15, 12.5, 12, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#b8c4cc'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); poly(c, [[-2, -26], [-9, -33], [2, -31], [4, -26]], '#ff4b55'); box(c, -13, -16.5, 26, 3.6, 1.5, '#8d99a3'); },
};

/** Shades an oval like a ball: light from the upper side `sun` (-1 left, 1 right), dark at the lower far side. The outline stays. */
function ball(c, x, y, rx, ry, sun, k = 1) {
  c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(sun * 0.36, -0.46, 0.05, sun * 0.1, -0.12, 1.12);
  g.addColorStop(0, `rgba(255,248,226,${0.5 * k})`); g.addColorStop(0.32, `rgba(255,240,214,${0.12 * k})`); g.addColorStop(0.5, 'rgba(90,40,20,0)'); g.addColorStop(0.8, `rgba(86,36,22,${0.24 * k})`); g.addColorStop(1, `rgba(58,22,18,${0.58 * k})`);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.97, 0, 7); c.fill(); c.restore();
}
/** Dents, scratches, netting and mud on helmets. */
function wear(c, role) {
  if (role === 'gunner') { c.save(); c.beginPath(); c.ellipse(0, -16, 11, 8, 0, Math.PI, 0); c.clip(); c.beginPath(); for (let i = -16; i < 17; i += 3.4) { c.moveTo(i - 5, -16); c.lineTo(i + 5, -26); c.moveTo(i + 5, -16); c.lineTo(i - 5, -26); } c.strokeStyle = 'rgba(30,40,18,.45)'; c.lineWidth = 0.5; c.stroke(); ell(c, -6, -21, 1.7, 1.1, '#5c7a38', null, 0, 0.5); ell(c, 3, -23, 1.8, 1, '#8aa35a', null, 0, -0.4); ell(c, 7, -19.4, 1.5, 0.9, '#7a6a3c', null, 0, 0.7); c.restore(); }
  else { wisp(c, [[-5, -22, 0.5, 3], [2.8, -21, 0.9, 2.4], [6, -20.4, 2.2, 1.8]], 'rgba(40,24,10,.55)', 0.45); wisp(c, [[-5, -21.6, 0.5, 2.6], [3.3, -20.8, 0.9, 2]], 'rgba(255,255,255,.55)', 0.35); }
  for (const [x, y, r] of [[-8, -17.6, 0.9], [-4.6, -18.4, 0.6], [8, -18, 0.8]]) ell(c, x, y, r, r * 0.7, 'rgba(82,58,36,.75)', null);
}
const wisp = (c, pts, col, w) => { c.beginPath(); for (const [x, y, a, l] of pts) { c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.6 - Math.sin(a) * 0.4, y + Math.sin(a) * l * 0.6 + Math.cos(a) * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l); } c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
/** Short hairs inside an oval, combed away from its top. The same ones every time. */
const hairs = (rx, ry, n, seed, keep = () => true) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + seed; const r = Math.sqrt((i + 0.5) / n) * 0.84; return [Math.cos(a) * r * rx, Math.sin(a) * r * ry, 1.57 - Math.cos(a) * r * 0.95, 1.5 + ((i * 7) % 5) * 0.22]; }).filter(keep);
const FUZZ = { head: hairs(13, 10.5, 54, 0.4, ([x, y]) => y < 1 || Math.abs(x) > 8), body: hairs(12.5, 10.5, 44, 1.1, ([x]) => x < -5 || x > 9), belly: hairs(8, 7, 16, 2, ([, y]) => y > 0) };
const fuzz = (c, x, y, list, dark, light) => { c.save(); c.translate(x, y); wisp(c, list.filter((_, i) => i % 2), dark, 0.42); wisp(c, list.filter((_, i) => !(i % 2)), light, 0.42); c.restore(); };
/** The round part of a helmet: [middle y, half width, height]. */
const DOME = { gunner: [-16, 12, 9], engineer: [-17, 10.5, 9], digger: [-17, 10.5, 8], guard: [-15, 12.5, 12] };
/** A hamster with its feet 11 units below 0,0, facing right. */
export function drawHamster(c, o) {
  const { role, team, face = 1, t = 0, walk = 0, items = 0, hurt = false, weapon, aim = 0, air = false, blink = false, scale = 1 } = o; const sun = (o.sun || -1) * Math.sign(face || 1);
  const [fur, belly] = FUR[role]; const col = TEAM[team];
  const bob = walk ? Math.abs(Math.sin(t * 14)) * 1.6 : Math.sin(t * 2.6 + (o.k || 0)) * 0.5;
  c.save(); c.scale(face * scale, scale);
  const st = walk ? Math.sin(t * 14) * 4 : air ? 3 : 0;
  ell(c, -5 + st, 10, 4.4, 2.6, '#f2a48f'); ell(c, 5 - st, 10, 4.4, 2.6, '#f2a48f');
  for (const x of [-5 + st, 5 - st]) { wisp(c, [[x + 1.2, 10, 0.9, 1.7], [x + 2.7, 9.6, 0.8, 1.5]], 'rgba(90,30,24,.7)', 0.5); ell(c, x - 0.8, 9, 1.7, 0.6, 'rgba(255,225,210,.6)', null); }
  c.translate(0, -bob);
  ell(c, 0, 0.5, 12.5, 10.5, fur); ell(c, 2, 2.6, 8, 7, belly, null); fuzz(c, 0, 0.5, FUZZ.body, 'rgba(70,32,16,.34)', 'rgba(255,240,210,.42)'); fuzz(c, 2, 2.6, FUZZ.belly, 'rgba(120,80,50,.35)', 'rgba(255,255,255,.6)'); ball(c, 0, 0.5, 12.5, 10.5, sun);
  for (const x of [-8, 8]) { ell(c, x, -17, 4.4, 4.6, fur); ell(c, x, -16.6, 2.2, 2.4, '#f2a48f', null); ball(c, x, -17, 4.4, 4.6, sun, 0.8); }
  // The head throws a shadow on the body.
  c.save(); c.beginPath(); c.ellipse(0, 0.5, 12, 10, 0, 0, 7); c.clip(); ell(c, -sun * 1.5, -5.6, 13, 10.5, 'rgba(60,24,16,.34)', null); c.restore();
  ell(c, 0, -8.5, 13, 10.5, fur);
  c.beginPath(); c.ellipse(2, -5.4, 9.5, 6.6, 0, 0, 7); c.fillStyle = belly; c.fill(); fuzz(c, 0, -8.5, FUZZ.head, 'rgba(70,32,16,.34)', 'rgba(255,240,210,.42)'); ball(c, 0, -8.5, 13, 10.5, sun);
  // The cheeks show how many items it carries.
  const q = 3.4 + items * 1.35;
  ell(c, -7.5, -4.6, q, q * 0.88, fur); ell(c, 10, -4.6, q, q * 0.88, fur);
  ell(c, -8, -4, q * 0.5, q * 0.36, '#ff9d8a', null); ell(c, 10.6, -4, q * 0.5, q * 0.36, '#ff9d8a', null); ball(c, -7.5, -4.6, q, q * 0.88, sun, 0.85); ball(c, 10, -4.6, q, q * 0.88, sun, 0.85);
  if (hurt || blink) { for (const x of [-3, 6.6]) line(c, hurt ? [[x - 2, -12], [x + 1.6, -10], [x - 2, -8]] : [[x - 2, -10], [x + 2, -10]], INK, 1.7); } else for (const x of [-3, 6.6]) { ell(c, x, -10, 2.5, 3.1, '#1c100c', null); ell(c, x, -8.7, 1.7, 1.2, 'rgba(120,70,40,.75)', null); ell(c, x + 0.9, -11.2, 0.95, 1.1, '#fff', null); ell(c, x - 0.8, -8.6, 0.45, 0.45, 'rgba(255,255,255,.75)', null); }
  ell(c, 2.4, -6.6, 1.7, 1.2, '#f0757c', null); ell(c, 2 + sun * 0.4, -7, 0.6, 0.35, 'rgba(255,255,255,.85)', null); wisp(c, [[2.4, -5.6, 2.4, 1.6], [2.4, -5.6, 0.75, 1.6]], 'rgba(70,30,20,.75)', 0.5);
  box(c, 1, -4.4, 2.8, 2.8, 0.6, '#fff', INK, 0.7);
  // Whiskers, no longer than the cheeks.
  for (const [x, k] of [[-7.5, -1], [10, 1]]) { wisp(c, [-0.24, 0.16].map((a) => [x - k * 1.5, -5.4 + a * 3.4, k > 0 ? a : Math.PI - a, q + 1]), 'rgba(255,250,238,.5)', 0.34); }
  poly(c, [[-11.5, 0.5], [12, 0.5], [9, 4], [2, 5], [-8, 4]], col.main, INK, 1.2); poly(c, [[-10, 1], [-17, 5 + Math.sin(t * 5) * 1.5], [-13, -1]], col.main, INK, 1.2);
  // Folds, a hem and a knot in the scarf.
  wisp(c, [[-8, 1.6, 0.5, 4], [-2, 1.5, 0.75, 3], [3.5, 1.5, 1.9, 2.8], [8, 1.4, 2.3, 2.6]], 'rgba(20,10,20,.42)', 0.6); wisp(c, [[-10, 1.5, 0.05, 7], [-1, 1.5, 0, 6], [6, 1.5, 0, 4.4]], 'rgba(255,255,255,.5)', 0.5); ell(c, -11, 1.4, 1.7, 1.5, col.main, 'rgba(43,26,20,.8)', 0.7);
  HAT[role](c); const dome = DOME[role]; if (dome) { c.save(); c.beginPath(); c.rect(-14, -40, 28, 40 + dome[0]); c.clip(); ball(c, 0, dome[0], dome[1], dome[2], sun, 0.95); c.restore(); wear(c, role); }
  if (weapon && ICON[weapon]) {
    c.save(); c.translate(3, 3); c.rotate(-aim); ell(c, 5, 1, 3, 2.6, fur); c.translate(12, 0); c.scale(0.78, 0.78);
    if (aim > Math.PI / 2 || aim < -Math.PI / 2) c.scale(1, -1);
    ICON[weapon](c); c.restore();
  }
  c.restore();
}

// ---- worlds --------------------------------------------------------------------

export const THEMES = {
  meadow: { sky: ['#4db8f5', '#c9f0ff'], far: ['#8fd0a8', '#69b885'], soil: ['#a86a38', '#8a5229'], top: '#72cc3c', top2: '#3f9424', water: '#2b9fe0', sun: '#fff3b0', shape: 'hills' },
  snow: { sky: ['#5d8fd6', '#dcecff'], far: ['#a8c4ea', '#85a8d8'], soil: ['#7c95b8', '#64799c'], top: '#ffffff', top2: '#c4defa', water: '#2f74bd', sun: '#ffffff', shape: 'peaks' },
  desert: { sky: ['#ff9a56', '#ffe3a3'], far: ['#e88b54', '#cf6d42'], soil: ['#d97b3a', '#b65a2a'], top: '#ffcf6b', top2: '#e79a3c', water: '#2f9fb8', sun: '#fffbe0', shape: 'mesas' },
  sky: { sky: ['#6f7cf0', '#ffd0e6'], far: ['#c3b6f7', '#a394ec'], soil: ['#b07ab0', '#8d5a94'], top: '#8fe36b', top2: '#4fae52', water: '#7f8df5', sun: '#fff7d6', shape: 'clouds' },
  cheese: { sky: ['#0d1233', '#3b3479'], far: ['#4b4590', '#37327a'], soil: ['#ffcb3d', '#f0a81f'], top: '#fff0a0', top2: '#e8a21a', water: '#5b2a86', sun: '#8fd0ff', shape: 'stars' },
  cave: { sky: ['#2a1c33', '#5c3a4d'], far: ['#4d3247', '#3c2639'], soil: ['#7d5a4a', '#634338'], top: '#c39a64', top2: '#93693f', water: '#1f8a86', sun: null, shape: 'peaks' },
  lava: { sky: ['#3a1030', '#ff7a45'], far: ['#7a2740', '#571c38'], soil: ['#5c3a40', '#46292f'], top: '#a8544a', top2: '#7a3436', water: '#ff5a1f', sun: '#ffd58a', shape: 'peaks' },
  kitchen: { sky: ['#ffe9c4', '#ffd49a'], far: ['#fbc987', '#f2b56c'], soil: ['#b9713d', '#9c5a2c'], top: '#eeb374', top2: '#cf8b4a', water: '#58b7d8', sun: null, shape: 'tiles' },
  bigkitchen: { sky: ['#ffe9c4', '#ffd49a'], far: ['#fbd3a0', '#f6c489'], soil: ['#b9713d', '#9c5a2c'], top: '#eeb374', top2: '#cf8b4a', water: '#58b7d8', sun: null, shape: 'tiles',
    mats: { 4: ['#a9b8c2', '#e6eef3'], 5: ['#f3f7f9', '#ffffff'], 6: ['#7d8f9b', '#dfe8ed'], 7: ['#6f93a6', '#cfe6ef', 96], 8: ['#e8493c', '#ff9d8a'], 9: ['#6fb63c', '#b6ea7c'], 10: ['#ffc629', '#ffec9c'], 11: ['#2f86d6', '#9fd2ff'], 12: ['#cf9450', '#f2cd94'], 13: ['#a8653a', '#dc9c62'] } },
  sand: { sky: ['#19b5d8', '#c8f7f0'], far: ['#68d3cf', '#45bcc0'], soil: ['#eec277', '#d9a355'], top: '#ffe5a6', top2: '#dba65a', water: '#1486c9', sun: '#fffbe0', shape: 'clouds' },
  cage: { sky: ['#cfe3d2', '#f4f6df'], far: ['#b4cfbd', '#9dbdaa'], soil: ['#d9a867', '#bf8b4c'], top: '#f8dc9d', top2: '#d3a35a', water: '#5aa9c9', sun: null, shape: 'bars' },
  forest: { sky: ['#1f5a5c', '#a7dba0'], far: ['#2f7a63', '#22604f'], soil: ['#6d4a33', '#553725'], top: '#e8584f', top2: '#a8332f', water: '#2a7f8f', sun: '#f3ffd0', shape: 'hills' },
  candy: { sky: ['#ff8fc0', '#ffe6d1'], far: ['#ffadc9', '#ff94b8'], soil: ['#d99a5b', '#c07f42'], top: '#ff7eb6', top2: '#d64f90', water: '#6b3a24', sun: '#ffffff', shape: 'clouds' },
};
for (const [id, m] of Object.entries(MAPS)) if (m.colors) { THEMES[id] = m.colors; m.theme = id; }
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Look of the shared materials: [body, top edge, pattern]. A pattern is a tile size, or (x, y) => brightness. */
const BASE_MATS = { [WOOD]: ['#d49a56', '#eebf82'], [FOAM]: ['#fff3cf', '#ffffff'], [ICE]: ['#a9dcf5', '#f2fcff', (x, y) => ((x + y) % 46 < 5 ? 1.12 : 1)], [BOUNCE]: ['#ff6fae', '#ffd0e4', (x) => (x % 22 < 11 ? 1 : 0.88)], [HONEY]: ['#f2a81d', '#ffe07a', (x, y) => ((x * 3 + y * 5) % 37 < 4 ? 1.12 : 1)],
  // Buildings: brick, concrete, roof tiles, rubble, floor beams.
  23: ['#a4614a', '#c98d74', (x, y) => { const j = Math.floor(y / 6); const i = Math.floor((x + (j % 2) * 7) / 14); return y % 6 < 1 || (x + (j % 2) * 7) % 14 < 1 ? 1.3 : 0.84 + ((i * 37 + j * 61) % 13) / 40; }],
  24: ['#9a958a', '#c4c0b4', (x, y) => ((x * 7 + y * 13) % 83 < 4 ? 0.8 : y % 32 < 1 ? 0.84 : 1)],
  25: ['#94483a', '#c0705c', (x, y) => (y % 7 < 1 || (x + (Math.floor(y / 7) % 2) * 5) % 10 < 1 ? 0.66 : 1)],
  26: ['#8a7464', '#b09c88', (x, y) => { const i = Math.floor((x + (y >> 2)) / 7); const j = Math.floor((y + (x >> 3)) / 5); return 0.6 + ((Math.imul(i * 73 + j * 151, 40503) >>> 8) % 60) / 78; }],
  27: ['#7d5a3c', '#a98058', (x, y) => (y % 6 < 1 ? 0.72 : (x + Math.floor(y / 6) * 31) % 66 < 1 ? 0.6 : 1)],
};
/** Paints a terrain mask. `k` shrinks it, for map thumbnails and the mini-map. */
export function paintTerrain(T, theme, k = 1) {
  const W = Math.floor(T.w / k); const H = Math.floor(T.h / k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const p = painter(T, theme, k); const img = new ImageData(W, H);
  for (let y = 0; y < H; y++) p(img, 0, y, 0, y, W);
  cv.getContext('2d').putImageData(img, 0, 0);
  return cv;
}
/**
 * Returns a function that paints one row of cells into an image. Rows of one
 * strip must come top to bottom, because the grass depends on what is above.
 */
function painter(T, theme, k) {
  const th = THEMES[theme]; const W = Math.floor(T.w / k); const m0 = T.mask;
  const a = rgb(th.soil[0]); const b = rgb(th.soil[1]); const g = rgb(th.top); const g2 = rgb(th.top2);
  const mats = []; for (const [i, [c, t, grid]] of Object.entries({ ...BASE_MATS, ...th.mats })) mats[i] = [rgb(c), rgb(t), grid || 0];
  const depth = new Int16Array(W); const edges = new Float32Array(W); const wave = new Float32Array(W);
  for (let x = 0; x < W; x++) { edges[x] = 9 + Math.sin(x * k * 0.35) * 2.6 + Math.sin(x * k * 0.12) * 3; wave[x] = x * k * 0.021; }
  return (img, ix, iy, x0, y, n) => {
    const d = img.data; const row = y * k * T.w; const s1 = Math.sin(y * k * 0.03) * 2; const s2 = y * k * 0.043;
    for (let x = x0; x < Math.min(W, x0 + n); x++) {
      const p = row + x * k; const v = m0[p];
      if (!v) { depth[x] = 0; continue; }
      const z = depth[x]++ * k; const i = ((iy * img.width) + ix + x - x0) * 4;
      const side = !m0[p + 3 * k] || !m0[p - 3 * k] || !m0[p + 4 * k * T.w];
      let col; let m; const mat = mats[v];
      if (mat) {
        col = z < 5 ? mat[1] : mat[0]; m = 1; if (side && z >= 3) m = 0.7;
        if (typeof mat[2] === 'function') { if (z >= 5) m *= mat[2](x * k, y * k); } else if (mat[2] && z >= 5 && ((x * k) % mat[2] < 3 || (y * k) % mat[2] < 3)) m = 0.82;
      } else {
        const e = edges[x];
        if (z < e) { col = g; m = 1 - z * 0.012; } else {
          const h = (Math.imul((x >> 2) * 374761 + (y >> 2) * 668265, 1274126177) >>> 24) / 255;
          col = z < e + 4 ? g2 : Math.sin(wave[x] + s1) + Math.sin(s2 + x * k * 0.008) > 0.55 ? b : a;
          m = 1 - (y * k / T.h) * 0.24 + (h - 0.5) * 0.07;
        }
        if (side && z >= 3) m *= 0.62;
      }
      d[i] = col[0] * m; d[i + 1] = col[1] * m; d[i + 2] = col[2] * m; d[i + 3] = 255;
    }
  };
}
/** The painted ground, cut into tiles so that no single picture is too big for a tablet. */
export class Land {
  constructor(T, theme) {
    this.theme = theme; this.tiles = []; const S = Land.SIZE; const paint = painter(T, theme, 1);
    for (let y = 0; y < T.h; y += S) {
      const strip = [];
      for (let x = 0; x < T.w; x += S) { const cv = document.createElement('canvas'); cv.width = Math.min(S, T.w - x); cv.height = Math.min(S, T.h - y); strip.push({ x, y, cv, c: cv.getContext('2d') }); }
      for (const t of strip) { const img = new ImageData(t.cv.width, t.cv.height); for (let j = 0; j < t.cv.height; j++) paint(img, 0, j, t.x, y + j, t.cv.width); t.c.putImageData(img, 0, 0); }
      this.tiles.push(...strip);
    }
  }
  /** Runs a drawing on every tile it could touch. */
  at(x, y, r, fn) { for (const t of this.tiles) if (x + r > t.x && x - r < t.x + t.cv.width && y + r > t.y && y - r < t.y + t.cv.height) { t.c.save(); t.c.translate(-t.x, -t.y); fn(t.c); t.c.restore(); } }
  carve(x, y, r) { this.at(x, y, r + 8, (c) => carvePaint(c, this.theme, x, y, r)); }
  plank(x, y, a) { this.at(x, y, 60, (c) => plankPaint(c, x, y, a)); }
  foam(x, y, r, holes) { this.at(x, y, r + 2, (c) => foamPaint(c, x, y, r, holes)); }
  /** Recolours coated ground from the current cells. */
  coat(T, x, y, r, v) {
    const [body, top] = (THEMES[this.theme].mats || {})[v] || BASE_MATS[v] || ['#999', '#ccc'];
    this.at(x, y, r + 2, (c) => {
      for (let j = Math.max(0, y - r); j <= Math.min(T.h - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= x + r; i++) {
        if (T.mask[j * T.w + i] !== v) continue;
        let n = i; while (n <= x + r && T.mask[j * T.w + n] === v) n++;
        c.fillStyle = j < 4 || !T.mask[(j - 4) * T.w + i] ? top : body; c.fillRect(i, j, n - i, 1); i = n;
      }
    });
  }
  /** Paints a part again from the current cells; `built` limits it to the walls of buildings. */
  refresh(T, x, y, w, h, built) {
    const x0 = Math.max(0, Math.floor(x)); const y0 = Math.max(0, Math.floor(y)); const x1 = Math.min(T.w, Math.ceil(x + w)); const y1 = Math.min(T.h, Math.ceil(y + h)); if (x1 <= x0 || y1 <= y0) return;
    const paint = painter(T, this.theme, 1); const top = Math.max(0, y0 - 40); const img = new ImageData(x1 - x0, y1 - top); for (let j = top; j < y1; j++) paint(img, 0, j - top, x0, j, x1 - x0);
    if (built) for (let j = top; j < y1; j++) for (let i = x0; i < x1; i++) if (!isBuilt(T.mask[j * T.w + i])) img.data[((j - top) * (x1 - x0) + i - x0) * 4 + 3] = 0;
    const cv = document.createElement('canvas'); cv.width = x1 - x0; cv.height = y1 - top; cv.getContext('2d').putImageData(img, 0, 0);
    this.at((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2, (c) => { if (!built) c.clearRect(x0, y0, x1 - x0, y1 - y0); c.drawImage(cv, 0, y0 - top, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); });
  }
  /** The picture of a loose piece, before it is taken out of the ground. */
  piece(e) {
    const cv = document.createElement('canvas'); cv.width = e.w + 8; cv.height = e.h + 8; const c = cv.getContext('2d'); c.translate(4 - e.x, 4 - e.y);
    c.beginPath(); eachRun(e.runs, (x, y, w, h) => c.rect(x, y, w, h)); c.clip(); this.draw(c, e.x - 4, e.y - 4, e.x + e.w + 4, e.y + e.h + 4); return cv;
  }
  op(o, T) {
    if (o[0] === 'w') { this.refresh(T, o[1] - 2, o[2] - 2, o[3] + 4, o[4] + 4); return; }
    if (o[0] === 'l') { eachRun(o[1], (x, y, w, h) => this.at(x + w / 2, y + h / 2, Math.max(w, h), (c) => c.clearRect(x, y, w, h))); return; }
    if (o[0] === 'r') { this.refresh(T, o[1] - o[3] / 2 - 2, o[2] - 90, o[3] + 4, 360); return; }
    if (o[0] === 'c' && o[3] >= 30) { this.carve(o[1], o[2], o[3]); this.refresh(T, o[1] - o[3], o[2] - o[3], o[3] * 2, o[3] * 2, true); return; }
    if (o[0] === 'm') { this.coat(T, o[1], o[2], o[3], o[4]); return; } if (o[0] === 'c') this.carve(o[1], o[2], o[3]); else if (o[0] === 'f') this.foam(o[1], o[2], o[3], o[4]); else this.plank(o[1], o[2], o[3]); }
  /** Draws what the camera sees. Tiles overlap by a hair, so no seams show when zoomed. */
  draw(c, x0, y0, x1, y1) {
    for (const t of this.tiles) if (t.x < x1 && t.y < y1 && t.x + t.cv.width > x0 && t.y + t.cv.height > y0) c.drawImage(t.cv, t.x, t.y, t.cv.width + 0.6, t.cv.height + 0.6);
  }
}
Land.SIZE = 1024;
function foamPaint(c, x, y, r, holes) {
  for (const [a, b] of holes) { c.beginPath(); c.rect(x - r - 9, y - r - 9, 2 * r + 18, 2 * r + 18); c.arc(a, b, FOAM_GAP, 0, 7); c.clip('evenodd'); }
  c.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 5; i++) { const q = i * 1.26 + x; ell(c, x + Math.cos(q) * r * 0.5, y + Math.sin(q) * r * 0.5, r * 0.36, r * 0.36, i % 2 ? '#fffaf0' : '#ffeebb', '#e2bf78', 1.6); }
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fff3cf'; c.fill();
  c.beginPath(); c.arc(x, y, r + 1, 0, 7); c.fillStyle = '#c99a52'; c.fill();
}
export function carvePaint(c, theme, x, y, r) {
  c.save();
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.globalCompositeOperation = 'source-atop'; c.beginPath(); c.arc(x, y, r + 3, 0, 7); c.lineWidth = 7; c.strokeStyle = 'rgba(30,14,8,.55)'; c.stroke();
  c.restore();
}
export function plankPaint(c, x, y, ang) {
  c.save(); c.translate(x, y); c.rotate((-ang * Math.PI) / 1800);
  box(c, -48, -6, 96, 12, 2, '#d49a56', INK, 2); line(c, [[-40, -1.5], [10, -1.5]], '#a56d31', 1.2); line(c, [[-14, 2.4], [40, 2.4]], '#a56d31', 1.2);
  ell(c, -43, 0, 1.6, 1.6, INK, null); ell(c, 43, 0, 1.6, 1.6, INK, null); c.restore();
}

/** Background: a sky plus two far layers that scroll slower than the ground. */
export function paintSky(theme, w, h) {
  const th = THEMES[theme]; const layers = [];
  const mk = () => { const k = document.createElement('canvas'); k.width = w; k.height = h; return [k, k.getContext('2d')]; };
  if (th.paint) { for (let n = 0; n < 3; n++) { const [k, d] = mk(); th.paint(d, n, w, h); layers.push(k); } return layers; }
  const [s, c] = mk();
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (th.shape === 'stars') for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + (i % 7) / 10})`; c.fillRect((i * 733) % w, (i * 389) % (h * 0.8), 1 + (i % 3), 1 + (i % 3)); }
  if (th.shape === 'tiles') { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; for (let x = 0; x < w; x += 90) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 20; y < h; y += 90) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }
  if (th.sun) { const x = w * 0.74; const y = h * 0.24; const r = h * 0.3; const q = c.createRadialGradient(x, y, 10, x, y, r); q.addColorStop(0, th.sun); q.addColorStop(0.28, th.sun); q.addColorStop(0.3, `${th.sun}66`); q.addColorStop(1, `${th.sun}00`); c.fillStyle = q; c.fillRect(0, 0, w, h); }
  layers.push(s);
  th.far.forEach((col, n) => {
    const [k, d] = mk(); d.fillStyle = col; const base = h * (0.5 + n * 0.16);
    const puff = (x, y, r) => { d.beginPath(); d.ellipse(x, y, r, r * 0.42, 0, 0, 7); d.ellipse(x - r * 0.45, y - r * 0.2, r * 0.45, r * 0.4, 0, 0, 7); d.ellipse(x + r * 0.3, y - r * 0.3, r * 0.5, r * 0.45, 0, 0, 7); d.fill(); };
    if (th.shape === 'bars') { for (let x = n * 30; x < w; x += 64) d.fillRect(x, 0, 8, h); d.fillRect(0, h * (0.25 + n * 0.4), w, 12); } else if (th.shape === 'tiles') { d.beginPath(); for (let i = 0; i < 5; i++) { const x = 90 + i * (w / 4.6) + n * 70; d.roundRect(x, base - 70 - ((i * 47) % 60), 74, 400, 16); } d.fill(); d.fillRect(0, base + 40 + n * 30, w, h); } else {
      d.beginPath(); d.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) {
        const u = x / w; let y = Math.sin(u * 9 + n * 2) * 40 + Math.sin(u * 21 + n) * 16;
        if (th.shape === 'peaks') y = Math.abs(((u * (5 + n * 2) + n * 0.3) % 1) - 0.5) * 230 - 80 + Math.sin(u * 60) * 5;
        if (th.shape === 'mesas') y = Math.sin(u * 14 + n * 2) > 0.1 ? -50 - n * 14 : 34;
        d.lineTo(x, base + y);
      }
      d.lineTo(w, h); d.fill();
      if (th.shape === 'clouds' || th.shape === 'hills') { d.globalAlpha = 0.75; d.fillStyle = '#fff'; for (let i = 0; i < 5; i++) puff(((i * 331 + n * 170) % w), h * (0.12 + ((i * 37 + n * 13) % 30) / 100), 40 + ((i * 23) % 40)); }
    }
    layers.push(k);
  });
  return layers;
}
