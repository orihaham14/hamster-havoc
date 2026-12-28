// Every picture in the game is drawn here in code, so there are no image files.

export const TEAM = [
  { main: '#ff5d3b', dark: '#b8321a', light: '#ffb199' },
  { main: '#1f8fff', dark: '#0d549e', light: '#9fd2ff' },
];
const FUR = {
  gunner: ['#e2a04f', '#fff0d2'], medic: ['#f6e7cf', '#ffffff'], engineer: ['#c98645', '#ffe7bf'], digger: ['#8d6242', '#e9cfa9'],
  scout: ['#f0bd68', '#fff4db'], sniper: ['#8f8a86', '#e8e2da'], bomber: ['#5b4a45', '#d9c2ad'], guard: ['#b97a56', '#f4d8b9'],
};
const INK = '#2b1a14';

export function ell(c, x, y, rx, ry, fill, stroke = INK, w = 1.4, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); }
}
export function poly(c, pts, fill, stroke = INK, w = 1.4, close = true) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
}
export function box(c, x, y, w, h, r, fill, stroke = INK, lw = 1.4) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
const line = (c, pts, col, w) => poly(c, pts, null, col, w, false);

const acorn = (c, x, y, k = 1, nut = '#c47a2c') => {
  c.save(); c.translate(x, y); c.scale(k, k);
  ell(c, 0, 2, 6, 7, nut); ell(c, -2, 1, 1.4, 3, '#eab36a', null);
  c.beginPath(); c.ellipse(0, -2, 7.4, 4.6, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#7a4a22'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  line(c, [[0, -6], [1, -10]], INK, 2); c.restore();
};
const walnut = (c, x, y, k, col, hi) => {
  c.save(); c.translate(x, y); c.scale(k, k);
  ell(c, 0, 0, 9, 8, col); ell(c, -3, -3, 2.6, 1.8, hi, null);
  c.beginPath(); c.moveTo(0, -8); c.bezierCurveTo(4, -3, -4, 3, 0, 8); c.moveTo(-5, -4); c.quadraticCurveTo(-3, 0, -5, 4); c.moveTo(5, -4); c.quadraticCurveTo(3, 0, 5, 4);
  c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); c.restore();
};
const tube = (c, x, y, w, h, col, tip) => { box(c, x, y, w, h, 2, col); if (tip) box(c, x + w - 4, y - 1.5, 5, h + 3, 1.5, tip); };

/** Weapon pictures: about 32 units wide, pointing right, centred on 0,0. */
export const ICON = {
  bazooka(c) { tube(c, -14, -5, 27, 9, '#5fa845', '#ffd23f'); box(c, -5, 3, 5, 8, 1.5, '#7a4a22'); ell(c, -13, -0.5, 3, 5.5, '#3f7a2d'); },
  grenade(c) { acorn(c, 0, 1, 1.35); },
  bat(c) { poly(c, [[-13, 1], [-3, -4], [13, -6], [15, 0], [12, 6], [-3, 4]], '#ff8a2a'); line(c, [[2, -5], [4, -1]], '#c75d10', 1.4); line(c, [[8, 5], [7, 1]], '#c75d10', 1.4); line(c, [[-12, 1], [-17, -4]], '#4fa03a', 3); line(c, [[-12, 1], [-18, 2]], '#4fa03a', 3); },
  shovel(c) { line(c, [[-15, 0], [4, 0]], INK, 5); line(c, [[-15, 0], [4, 0]], '#b87a3e', 2.6); poly(c, [[3, -6], [12, -6], [17, 0], [12, 6], [3, 6]], '#c9d3da'); line(c, [[-15, -4], [-15, 4]], INK, 3); },
  pea(c) { tube(c, -12, -4, 26, 6, '#7ed957'); box(c, -13, -5, 9, 9, 3, '#4f9c35'); for (const x of [-1, 5, 11]) ell(c, x, -1, 2.2, 2.2, '#d3ff9d', null); },
  ball(c) { ell(c, 0, 0, 13, 13, 'rgba(150,225,255,.75)'); ell(c, 0, 0, 7, 13, null, 'rgba(43,26,20,.5)', 1); line(c, [[-13, 0], [13, 0]], 'rgba(43,26,20,.5)', 1); ell(c, 2, 3, 4.5, 4, '#ff4f4f'); line(c, [[2, -1], [4, -5]], INK, 1.5); ell(c, -5, -6, 3, 2, '#fff', null); },
  walnut(c) { walnut(c, -6, 4, 0.75, '#b9803f', '#e8bd80'); walnut(c, 7, 4, 0.75, '#b9803f', '#e8bd80'); walnut(c, 0, -5, 0.9, '#cf9450', '#f0cd97'); },
  rain(c) { ell(c, -5, -7, 7, 5, '#fff'); ell(c, 5, -7, 8, 6, '#fff'); box(c, -10, -8, 20, 5, 2.5, '#fff', null); acorn(c, -7, 6, 0.55); acorn(c, 1, 10, 0.55); acorn(c, 9, 5, 0.55); },
  trap(c) { box(c, -14, 3, 28, 6, 2, '#c58b4c'); line(c, [[-10, 3], [-10, -5], [2, -5], [2, 3]], '#8d99a3', 2.4); poly(c, [[5, 3], [13, 3], [9, -5]], '#ffd23f'); ell(c, 9.5, 0.5, 1, 1, '#c99a12', null); },
  plank(c) { c.save(); c.rotate(-0.25); box(c, -16, -4, 32, 8, 1.5, '#d49a56'); line(c, [[-11, -1], [6, -1]], '#a56d31', 1); line(c, [[-3, 2], [12, 2]], '#a56d31', 1); ell(c, -13, 0, 1, 1, INK, null); ell(c, 13, 0, 1, 1, INK, null); c.restore(); },
  tube(c) { box(c, -14, -7, 28, 14, 6, '#ffd23f'); ell(c, 11, 0, 4, 7, '#5a3b22'); ell(c, -4, -3, 7, 1.6, '#fff3b0', null); line(c, [[-6, -7], [-6, 7]], 'rgba(43,26,20,.4)', 1.4); },
  medkit(c) { box(c, -12, -8, 24, 17, 4, '#fff'); box(c, -2.5, -5, 5, 11, 1, '#ff4b55', null); box(c, -5.5, -2, 11, 5, 1, '#ff4b55', null); line(c, [[-5, -8], [-5, -12], [5, -12], [5, -8]], INK, 2); },
  golden(c) { c.save(); c.globalAlpha *= 0.5; for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); line(c, [[0, 12], [0, 16]], '#ffd23f', 2.6); } c.restore(); walnut(c, 0, 0, 1.25, '#ffc629', '#fff6bf'); },
  storm(c) { for (const y of [-6, -2, 2]) box(c, -2, y, 17, 4, 1, '#8d99a3'); box(c, -13, -7, 13, 14, 3, '#5a6872'); box(c, -10, 6, 5, 7, 1.5, '#7a4a22'); ell(c, -6, 0, 3, 3, '#7ed957'); },
  heal(c) { for (const [x, y, r] of [[-7, 2, 7], [7, 2, 7], [0, -4, 8]]) ell(c, x, y, r, r, '#bff5cf'); box(c, -8, 0, 16, 8, 3, '#bff5cf', null); box(c, -2, -7, 4, 12, 1, '#17a65b', null); box(c, -6, -3, 12, 4, 1, '#17a65b', null); },
  sentry(c) { line(c, [[-8, 13], [0, 3], [8, 13]], INK, 4); line(c, [[-8, 13], [0, 3], [8, 13]], '#8d99a3', 1.8); box(c, -9, -8, 17, 12, 4, '#ffb42e'); tube(c, 6, -5, 10, 5, '#5a6872'); ell(c, -2, -2, 2.6, 2.6, '#ff4b55'); },
  drill(c) { box(c, -14, -7, 13, 14, 3, '#ffb42e'); poly(c, [[-1, -8], [16, 0], [-1, 8]], '#c9d3da'); line(c, [[3, -6], [2, 6]], '#7f8d97', 1.6); line(c, [[8, -3.5], [7, 4]], '#7f8d97', 1.6); },
  rope(c) { c.beginPath(); c.moveTo(-14, 11); c.bezierCurveTo(-4, 13, -9, -3, 2, -2); c.bezierCurveTo(10, -1, 6, -9, 12, -11); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#5fa845'; c.lineWidth = 2.6; c.stroke(); ell(c, -4, 2, 5, 2.4, '#8fdc62', INK, 1.1, -0.7); ell(c, 8, -1, 5, 2.4, '#8fdc62', INK, 1.1, 0.6); },
  rifle(c) { tube(c, -4, -3, 21, 4, '#5a6872'); poly(c, [[-16, -2], [-3, -4], [-1, 3], [-15, 8]], '#9a5f30'); box(c, -3, -9, 11, 4, 2, '#39444c'); },
  keg(c) { box(c, -9, -10, 18, 21, 4, '#ff4b55'); for (const x of [-5, 1]) box(c, x, -10, 3.5, 21, 0, '#fff', null); box(c, -9, -10, 18, 21, 4, null); for (const [x, y] of [[-6, -11], [0, -13], [6, -11]]) ell(c, x, y, 4, 3.6, '#fff3c4', INK, 1.1); line(c, [[2, -15], [6, -19]], INK, 1.6); },
  shield(c) { poly(c, [[0, -13], [12, -8], [10, 6], [0, 14], [-10, 6], [-12, -8]], '#1f8fff'); poly(c, [[0, -9], [0, 10], [-7, 4], [-8, -6]], '#9fd2ff', null); },
  heart(c) { c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-18, -2, -9, -14, 0, -5); c.bezierCurveTo(9, -14, 18, -2, 0, 10); c.fillStyle = '#ff4b55'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); },
};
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

/** A hamster with its feet 11 units below 0,0, facing right. */
export function drawHamster(c, o) {
  const { role, team, face = 1, t = 0, walk = 0, items = 0, hurt = false, weapon, aim = 0, air = false, blink = false, scale = 1 } = o;
  const [fur, belly] = FUR[role]; const col = TEAM[team];
  const bob = walk ? Math.abs(Math.sin(t * 14)) * 1.6 : Math.sin(t * 2.6 + (o.k || 0)) * 0.5;
  c.save(); c.scale(face * scale, scale);
  const st = walk ? Math.sin(t * 14) * 4 : air ? 3 : 0;
  ell(c, -5 + st, 10, 4.4, 2.6, '#f2a48f'); ell(c, 5 - st, 10, 4.4, 2.6, '#f2a48f');
  c.translate(0, -bob);
  ell(c, 0, 0.5, 12.5, 10.5, fur); ell(c, 2, 2.6, 8, 7, belly, null);
  for (const x of [-8, 8]) { ell(c, x, -17, 4.4, 4.6, fur); ell(c, x, -16.6, 2.2, 2.4, '#f2a48f', null); }
  ell(c, 0, -8.5, 13, 10.5, fur);
  c.beginPath(); c.ellipse(2, -5.4, 9.5, 6.6, 0, 0, 7); c.fillStyle = belly; c.fill();
  // The cheeks show how many items it carries.
  const q = 3.4 + items * 1.35;
  ell(c, -7.5, -4.6, q, q * 0.88, fur); ell(c, 10, -4.6, q, q * 0.88, fur);
  ell(c, -8, -4, q * 0.5, q * 0.36, '#ff9d8a', null); ell(c, 10.6, -4, q * 0.5, q * 0.36, '#ff9d8a', null);
  if (hurt || blink) { for (const x of [-3, 6.6]) line(c, hurt ? [[x - 2, -12], [x + 1.6, -10], [x - 2, -8]] : [[x - 2, -10], [x + 2, -10]], INK, 1.7); } else for (const x of [-3, 6.6]) { ell(c, x, -10, 2.5, 3.1, '#1c100c', null); ell(c, x + 0.9, -11.2, 0.95, 1.1, '#fff', null); }
  ell(c, 2.4, -6.6, 1.7, 1.2, '#f0757c', null);
  box(c, 1, -4.4, 2.8, 2.8, 0.6, '#fff', INK, 0.7);
  poly(c, [[-11.5, 0.5], [12, 0.5], [9, 4], [2, 5], [-8, 4]], col.main, INK, 1.2); poly(c, [[-10, 1], [-17, 5 + Math.sin(t * 5) * 1.5], [-13, -1]], col.main, INK, 1.2);
  HAT[role](c);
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
  sand: { sky: ['#19b5d8', '#c8f7f0'], far: ['#68d3cf', '#45bcc0'], soil: ['#eec277', '#d9a355'], top: '#ffe5a6', top2: '#dba65a', water: '#1486c9', sun: '#fffbe0', shape: 'clouds' },
  cage: { sky: ['#cfe3d2', '#f4f6df'], far: ['#b4cfbd', '#9dbdaa'], soil: ['#d9a867', '#bf8b4c'], top: '#f8dc9d', top2: '#d3a35a', water: '#5aa9c9', sun: null, shape: 'bars' },
  forest: { sky: ['#1f5a5c', '#a7dba0'], far: ['#2f7a63', '#22604f'], soil: ['#6d4a33', '#553725'], top: '#e8584f', top2: '#a8332f', water: '#2a7f8f', sun: '#f3ffd0', shape: 'hills' },
  candy: { sky: ['#ff8fc0', '#ffe6d1'], far: ['#ffadc9', '#ff94b8'], soil: ['#d99a5b', '#c07f42'], top: '#ff7eb6', top2: '#d64f90', water: '#6b3a24', sun: '#ffffff', shape: 'clouds' },
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Paints a terrain mask. `k` shrinks it, for map thumbnails. */
export function paintTerrain(T, theme, k = 1) {
  const th = THEMES[theme]; const W = Math.floor(T.w / k); const H = Math.floor(T.h / k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); const img = c.createImageData(W, H); const d = img.data;
  const a = rgb(th.soil[0]); const b = rgb(th.soil[1]); const g = rgb(th.top); const g2 = rgb(th.top2);
  const depth = new Int16Array(W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * k * T.w + x * k;
    if (!T.mask[p]) { depth[x] = 0; continue; }
    const z = depth[x]++ * k; const i = (y * W + x) * 4;
    const h = (Math.imul((x >> 2) * 374761 + (y >> 2) * 668265, 1274126177) >>> 24) / 255;
    const blot = Math.sin(x * k * 0.021 + Math.sin(y * k * 0.03) * 2) + Math.sin(y * k * 0.043 + x * k * 0.008);
    const edge = 9 + Math.sin(x * k * 0.35) * 2.6 + Math.sin(x * k * 0.12) * 3;
    let col = z < edge ? g : z < edge + 4 ? g2 : blot > 0.55 ? b : a;
    let m = z < edge ? 1 - z * 0.012 : 1 - (y * k / T.h) * 0.24 + (h - 0.5) * 0.07;
    const side = !T.mask[p + 3 * k] || !T.mask[p - 3 * k] || !T.mask[p + 4 * k * T.w];
    if (side && z >= 3) m *= 0.62;
    d[i] = col[0] * m; d[i + 1] = col[1] * m; d[i + 2] = col[2] * m; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return cv;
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
