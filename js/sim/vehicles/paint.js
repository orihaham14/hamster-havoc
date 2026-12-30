// Shared painting for vehicles: worn steel, rivets, mud and wheels.
import { INK, ell, poly, line } from '../../draw.js';

/** A plate with a lit top edge and a dirty lower half. */
export function plate(c, pts, col, dark, w = 1.6) {
  const ys = pts.map((p) => p[1]); const g = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, col); g.addColorStop(1, dark); poly(c, pts, g, INK, w);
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
