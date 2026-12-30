// Paints what is behind the walls of buildings (wallpaper, windows, furniture), and the pieces in the air when one collapses.
// Only looks: the walls and floors themselves are ground cells, see js/sim/buildings.js.
import { eachRun } from './sim/loose.js';
import { MASONRY } from './sim/terrain.js';

const K = 2; // canvas pixels per world unit
const PAPER = { house: ['#b79f7c', '#9aa08a', '#b08d80', '#a7a08f'], flats: ['#a89a84', '#8f9a94', '#b09478'], works: ['#7f7d76', '#8a857a'], bunker: ['#6d6b62'] };
const dice = (seed) => { let a = seed >>> 0 || 1; return (lo = 0, hi = 1) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return lo + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo); }; };

function room(c, p, kind, seed) {
  const [x, y, w, h] = p.room; const r = dice(seed); const col = PAPER[kind][Math.floor(r(0, PAPER[kind].length))]; const R = (a, b, d, e, q) => { c.fillStyle = q; c.fillRect(a, b, d, e); };
  R(x - 14, y - 12, w + 28, h + 12, col);
  if (kind === 'house' || kind === 'flats') {
    for (let i = 6; i < w; i += 13) R(x + i, y, 4, h - 26, 'rgba(60,40,25,.13)');
    R(x - 14, y + h - 26, w + 28, 26, 'rgba(70,48,32,.55)'); R(x - 14, y + h - 28, w + 28, 3, 'rgba(40,26,18,.6)');
  } else for (let i = 0; i < w; i += 38) R(x + i, y, 1.5, h, 'rgba(30,28,26,.35)');
  // Plaster has come off and shows the bricks.
  for (let n = 0; n < 4; n++) {
    const a = x + r(0, w); const b = y + r(0, h); const q = r(10, 30); c.save(); c.beginPath(); for (let i = 0; i < 10; i++) { const g = i * 0.628; const l = q * r(0.5, 1.1); c.lineTo(a + Math.cos(g) * l * 1.3, b + Math.sin(g) * l); } c.closePath(); c.clip(); R(a - 50, b - 50, 100, 100, '#4c3329');
    for (let j = -8; j < 8; j++) for (let i = -5; i < 5; i++) R(a + i * 11 + (j & 1) * 5, b + j * 5.5, 10, 4.6, `rgba(${132 + r(-22, 22) | 0},${80 + r(-14, 14) | 0},62,.95)`); c.restore();
  }
  // Cracks in the plaster, ceiling joists, a loose cable and a pipe.
  c.lineCap = 'round'; for (let n = 0; n < 3; n++) { let a = x + r(0, w); let b = y + r(0, h * 0.4); c.beginPath(); c.moveTo(a, b); for (let i = 0; i < 6; i++) { a += r(-7, 7); b += r(3, 9); c.lineTo(a, b); if (r() < 0.3) { c.lineTo(a + r(-8, 8), b + r(-2, 5)); c.moveTo(a, b); } } c.strokeStyle = 'rgba(24,16,12,.55)'; c.lineWidth = 0.8; c.stroke(); }
  if (kind !== 'bunker') for (let a = x + 8; a < x + w; a += 26) { R(a, y - 2, 7, 6, '#3a2a1e'); R(a, y - 2, 7, 1.2, 'rgba(255,230,190,.16)'); }
  c.beginPath(); { const a = x + r(0.1, 0.4) * w; const b = x + r(0.6, 0.9) * w; c.moveTo(a, y - 4); c.quadraticCurveTo((a + b) / 2, y + r(14, 26), b, y - 2); c.strokeStyle = '#1b1512'; c.lineWidth = 1; c.stroke(); }
  if (kind !== 'house' && w > 50) { const a = x + r(4, 12); R(a, y - 4, 4, h + 4, '#575a55'); R(a + 0.8, y - 4, 1, h + 4, 'rgba(255,255,255,.22)'); for (let b = y + 8; b < y + h; b += 24) R(a - 1, b, 6, 3, '#3b3d39'); }
  // Damp and soot, darker near the ceiling.
  const g = c.createLinearGradient(0, y - 12, 0, y + h); g.addColorStop(0, 'rgba(18,13,10,.62)'); g.addColorStop(0.45, 'rgba(18,13,10,.26)'); g.addColorStop(1, 'rgba(18,13,10,.44)'); c.fillStyle = g; c.fillRect(x - 14, y - 12, w + 28, h + 12);
  // Windows are real holes: one sees the sky through them.
  const wx = kind === 'bunker' ? [] : r() < 0.6 ? [x + w * 0.5 - 17] : [x + w * 0.22 - 13, x + w * 0.78 - 13]; const ww = wx.length > 1 ? 26 : 34;
  for (const a of wx) {
    const b = y + 14; R(a - 4, b - 4, ww + 8, 48, '#4a3626'); c.globalCompositeOperation = 'destination-out'; R(a, b, ww, 40, '#000'); c.globalCompositeOperation = 'source-over';
    R(a + ww / 2 - 1.5, b, 3, r(14, 40), '#4a3626'); R(a, b + 18, r(ww * 0.4, ww), 2.6, '#4a3626'); R(a - 6, b + 40, ww + 12, 5, '#6d5945');
    c.fillStyle = 'rgba(205,225,230,.38)'; c.beginPath(); c.moveTo(a, b); c.lineTo(a + r(8, 16), b); c.lineTo(a + 3, b + r(8, 18)); c.lineTo(a, b + 18); c.fill();
  }
  // Plaster, bricks, paper and glass on the floor, thicker towards one side.
  for (let i = 0; i < w / 5; i++) { const a = x + w * r() * r(0.4, 1); const q = r(1, 4.2); c.save(); c.translate(a, y + h - q * 0.4 - r(0, 2)); c.rotate(r(-0.6, 0.6)); R(-q, -q * 0.5, q * 2, q, ['#8a8172', '#6f4032', '#5c554a', '#a59b86'][Math.floor(r(0, 4))]); R(-q, -q * 0.5, q * 2, 0.6, 'rgba(255,245,220,.25)'); c.restore(); }
  if (kind === 'bunker') R(x + w / 2 - 30, y + 18, 60, 9, '#14110e');
  // What people left behind.
  const f = y + h; const k = r(); const a = x + r(8, w - 62);
  if (kind === 'house' || kind === 'flats') {
    if (k < 0.3) { R(a, f - 18, 54, 9, '#8d8676'); R(a, f - 9, 4, 9, '#3a291d'); R(a + 50, f - 9, 4, 9, '#3a291d'); R(a - 2, f - 30, 5, 30, '#4d3726'); R(a + 4, f - 23, 14, 6, '#b7ae9b'); } else if (k < 0.55) { R(a, f - 24, 46, 4, '#5b4230'); R(a + 4, f - 20, 4, 20, '#4a3424'); R(a + 38, f - 20, 4, 20, '#4a3424'); R(a + 16, f - 31, 8, 7, '#8c9a8c'); } else if (k < 0.8) { R(a, f - 52, 32, 52, '#4f3a29'); R(a + 3, f - 48, 26, 13, '#2c1f16'); R(a + 3, f - 31, 26, 13, '#2c1f16'); for (let i = 0; i < 5; i++) R(a + 5 + i * 4.6, f - 46, 3.4, 11, ['#7a3f34', '#4c5f55', '#8a7646'][i % 3]); }
    if (r() < 0.6) { c.save(); c.translate(x + r(16, w - 16), y + 20); c.rotate(r(-0.2, 0.2)); R(-9, -8, 18, 15, '#4d3825'); R(-7, -6, 14, 11, '#8e8a76'); c.restore(); }
  } else if (k < 0.6) { for (const i of [0, 22]) { R(a + i, f - 22, 18, 22, '#5a5648'); R(a + i, f - 15, 18, 2, '#33302a'); } if (k < 0.3) R(a + 10, f - 38, 20, 16, '#6b5a3c'); }
  if (r() < 0.5) { const l = x + w * r(0.3, 0.7); R(l, y - 6, 1.4, 16, '#1b1512'); R(l - 5, y + 10, 11, 5, '#3c382f'); }
}

/** One canvas per building, painted again when the building loses something. */
export class Rooms {
  constructor(sim) { this.sim = sim; this.list = sim.town.plans.map((P, i) => { const [l, t, r, b] = sim.town.at[i]; return { P, l, t, w: r - l, h: b - t, spec: sim.map.specs[i], key: '' }; }); this.ops = 0; this.holes = this.list.map(() => []); }
  get(i) {
    const q = this.list[i]; const { s } = this.sim;
    for (; this.ops < s.ops.length; this.ops++) { const o = s.ops[this.ops]; if (o[0] === 'c' && o[3] > 12) this.list.forEach((b, n) => { if (o[1] + o[3] > b.l && o[1] - o[3] < b.l + b.w && o[2] + o[3] > b.t && o[2] - o[3] < b.t + b.h) this.holes[n].push(o); }); }
    const key = s.blds[i].up.join('') + this.holes[i].length; if (q.key === key) return q; q.key = key;
    if (!q.cv) { q.cv = document.createElement('canvas'); q.cv.width = Math.ceil(q.w * K); q.cv.height = Math.ceil(q.h * K); }
    const c = q.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, q.cv.width, q.cv.height); c.setTransform(K, 0, 0, K, -q.l * K, -q.t * K); const up = s.blds[i].up;
    q.P.forEach((p, k) => {
      if (!up[k]) return;
      if (p.room) room(c, p, q.spec.kind, q.spec.x + k * 97);
      if (p.slope) { const [x0, y0, x1, y1] = p.slope; const low = Math.max(y0, y1); c.fillStyle = '#3b2a1f'; c.beginPath(); c.moveTo(x0, y0 + 6); c.lineTo(x1, y1 + 6); c.lineTo(y0 < y1 ? x0 : x1, low); c.fill(); c.strokeStyle = '#5a4230'; c.lineWidth = 4; for (let u = 0.2; u < 1; u += 0.2) { const x = x0 + (x1 - x0) * u; c.beginPath(); c.moveTo(x, y0 + (y1 - y0) * u + 8); c.lineTo(x, low); c.stroke(); } }
    });
    c.globalCompositeOperation = 'destination-out'; const r = dice(q.spec.x);
    for (const [, x, y, z] of this.holes[i]) { const m = z * (z < 70 ? MASONRY : 1) * 0.86; c.beginPath(); for (let a = 0; a < 16; a++) { const l = m * r(0.78, 1.1); c.lineTo(x + Math.cos(a * 0.393) * l, y + Math.sin(a * 0.393) * l); } c.fill(); }
    c.globalCompositeOperation = 'source-over'; return q;
  }
}
/** Behind everything solid. `c` is in world units. */
export function paintRooms(c, view) {
  const h = view.w / 2 / view.zoom + 20; const { x } = view.cam;
  view.rooms.list.forEach((q, i) => { if (q.l > x + h || q.l + q.w < x - h) return; const b = view.rooms.get(i); c.drawImage(b.cv, b.l, b.t, b.w, b.h); });
}

const LOOK = { 23: ['#a4614a', '#c08a70', '#6f3f30'], 24: ['#9a958a', '#bbb6aa', '#6a665d'], 25: ['#7c4335', '#9c6352', '#4e271f'], 27: ['#7d5a3c', '#a98058', '#4e3724'] };
/** Pieces of buildings on their way down, each cracked in a few parts that turn as they fall. */
export function paintFalling(c, view) {
  const { s, town } = view.sim;
  // Loose pieces of the map keep their own picture until they hit something. In the finished look they are toned down to match the ground.
  if (!s.loose.length && view.pieces.size) view.pieces.clear();
  for (const f of s.loose) {
    const cv = view.pieces.get(f.id); const x = f.x + f.w / 2; c.save(); c.translate(x, f.y + f.h / 2 + f.d); c.rotate(Math.min(0.12, f.d * 0.0007) * (f.id % 2 ? 1 : -1));
    if (cv) { if (view.R) c.filter = 'saturate(.45) brightness(.72)'; c.drawImage(cv, -f.w / 2 - 4, -f.h / 2 - 4); } else { c.fillStyle = '#7b7064'; c.translate(-x, -f.y - f.h / 2); eachRun(f.runs, (a, b, w, h) => c.fillRect(a, b, w, h)); }
    c.restore();
  }
  for (const f of s.falls) {
    if (f.t > 0) continue;
    const p = town.plans[f.b][f.p]; const v = p.slope ? 25 : p.ramp ? 27 : p.draw[0]?.[4] || 24; const [a, b, d] = LOOK[v]; const turn = Math.min(0.5, f.vy * 0.045);
    const flat = f.w > f.h; const n = Math.max(2, Math.round(Math.max(f.w, f.h) / 38)); const thick = p.slope || p.ramp ? 12 : Math.min(f.w, f.h);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n; const x = f.x + f.w * (flat ? u : 0.5); const y = f.y + (flat ? (p.slope ? f.h * (p.slope[1] > p.slope[3] ? 1 - u : u) : f.h / 2) : f.h * u); const l = Math.max(f.w, f.h) / n + 1;
      c.save(); c.translate(x, y); c.rotate((flat ? 0 : 1.571) + turn * ((i * 7 + f.p * 3) % 5 - 2) * 0.5); c.fillStyle = d; c.fillRect(-l / 2, -thick / 2, l, thick); c.fillStyle = a; c.fillRect(-l / 2 + 1, -thick / 2 + 1, l - 2, thick - 3); c.fillStyle = b; c.fillRect(-l / 2 + 1, -thick / 2 + 1, l - 2, 2.4);
      if (v === 23) { c.fillStyle = d; for (let q = -l / 2 + 9; q < l / 2; q += 11) c.fillRect(q, -thick / 2 + 1, 1.2, thick - 2); c.fillRect(-l / 2, -0.6, l, 1.2); }
      c.restore();
    }
  }
}
