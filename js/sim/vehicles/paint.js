// Shared painting for vehicles: worn steel, rivets, mud and wheels.
import { INK, ell, poly, line } from '../../draw.js';

/** A plate with a lit top edge and a dirty lower half. */
export function plate(c, pts, col, dark, w = 1.6) {
  const ys = pts.map((p) => p[1]); const g = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, col); g.addColorStop(1, dark); poly(c, pts, g, INK, w);
  // Scratches, rain streaks, dust and a lit upper rim, all inside the plate.
  const xs = pts.map((p) => p[0]); const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys); if (x1 - x0 < 9) return;
  c.save(); c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.clip(); const n = Math.min(14, Math.round((x1 - x0) / 3)); const u = (i, k) => (((i * 37 + k * 17 + Math.round(x1 * 3 + y1)) % 101) + 101) % 101 / 101;
  for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * u(i, 1); const y = y0 + (y1 - y0) * u(i, 5); line(c, [[x, y0 + 1], [x + 0.2, y0 + 2 + (y1 - y0) * u(i, 3) * 0.7]], 'rgba(26,18,10,.2)', 0.7); if (i % 2) { const l = 1.5 + 3 * u(i, 7); line(c, [[x, y], [x + l, y - l * 0.4]], 'rgba(235,228,200,.45)', 0.4); line(c, [[x, y + 0.45], [x + l, y - l * 0.4 + 0.45]], 'rgba(20,14,8,.4)', 0.35); } }
  const d = c.createLinearGradient(0, y0 + (y1 - y0) * 0.5, 0, y1); d.addColorStop(0, 'rgba(120,96,64,0)'); d.addColorStop(1, 'rgba(120,96,64,.42)'); c.fillStyle = d; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y + w * 0.9)); c.closePath(); c.strokeStyle = 'rgba(255,250,220,.22)'; c.lineWidth = 0.6; c.stroke(); c.restore();
}
export const rivets = (c, list, col = 'rgba(20,16,10,.55)') => { for (const [x, y] of list) { ell(c, x, y, 0.95, 0.95, col, null); ell(c, x - 0.3, y - 0.4, 0.4, 0.4, 'rgba(255,255,255,.5)', null); } };
export function wheel(c, x, y, r, turn, rim = '#8a7a55') {
  ell(c, x, y, r, r, '#2a2622', INK, 1.4); ell(c, x, y, r * 0.62, r * 0.62, rim, '#1c1712', 1);
  for (let i = 0; i < 5; i++) { const a = turn + i * 1.257; line(c, [[x, y], [x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58]], '#4a4030', 1.1); }
  ell(c, x, y, r * 0.2, r * 0.2, '#d8cda8', '#1c1712', 0.7);
}
/** Splashes of dried mud along the bottom. */
export function mud(c, x0, x1, y, seed) { c.globalAlpha = 0.6; for (let i = 0; i < 9; i++) { const u = ((i * 37 + seed * 13) % 100) / 100; ell(c, x0 + (x1 - x0) * u, y - ((i * 53) % 7), 2.2 + (i % 3), 1.2 + (i % 2), '#5b4530', null); } c.globalAlpha = 1; }
/** A small flag in the colour of the team that drives it. */
export function flag(c, x, y, col, t) { line(c, [[x, y], [x, y - 17]], '#3a332a', 1.6); if (col) poly(c, [[x, y - 17], [x - 12, y - 15 + Math.sin(t * 6) * 1.6], [x - 11, y - 10 + Math.sin(t * 6 + 1) * 1.6], [x, y - 9]], col.main, INK, 1.1); }
/** Holes and soot once it has lost much of its health. */
export function scars(c, k, list) { if (k > 0.66) return; const n = k > 0.33 ? Math.ceil(list.length / 2) : list.length; for (const [x, y] of list.slice(0, n)) { ell(c, x, y, 4.4, 3.6, 'rgba(25,18,12,.45)', null); ell(c, x, y, 1.7, 1.5, '#120d09', '#8d8878', 0.7); } }
