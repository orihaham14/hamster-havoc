// Shared painting for guns and bombs: worn steel, oiled wood, brass. Units as in every icon: about -18 to 18, muzzle towards +x.
import { INK, ell, poly, box, line } from '../../draw.js';

const fade = (c, y0, y1, a, b, d) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(0.35, b); g.addColorStop(1, d); return g; };
/** A steel bar or barrel lying along x. */
export function steel(c, x, y, w, h, r = 1, tone = 0) {
  const [a, b, d] = [['#b9c2c6', '#737d82', '#2f3538'], ['#8d959a', '#4c5458', '#1f2426'], ['#a3a878', '#6e7450', '#3a3f29']][tone];
  box(c, x, y, w, h, r, fade(c, y, y + h, a, b, d), INK, 1.3); if (w > 4 && h > 2) line(c, [[x + 1.5, y + h * 0.28], [x + w - 1.5, y + h * 0.28]], 'rgba(255,255,255,.45)', 0.6);
}
export function wood(c, pts) {
  const ys = pts.map((p) => p[1]); const y0 = Math.min(...ys); const y1 = Math.max(...ys); poly(c, pts, fade(c, y0, y1, '#c98d55', '#93592e', '#5b3319'), INK, 1.3);
  const xs = pts.map((p) => p[0]); const x0 = Math.min(...xs); const x1 = Math.max(...xs); c.save(); c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.clip();
  for (let i = 1; i < 4; i++) { const y = y0 + ((y1 - y0) * i) / 4; line(c, [[x0, y], [(x0 + x1) / 2, y + 0.8], [x1, y - 0.3]], 'rgba(50,24,10,.4)', 0.5); } c.restore();
}
export const brass = (c, x, y, w, h, r = 0.8) => box(c, x, y, w, h, r, fade(c, y, y + h, '#ffe39a', '#c9982f', '#7a5514'), INK, 1);
/** A finned bomb with its nose at +x, 26 long. */
export function bomb(c, col = 2, band = '#d8b13a') {
  const [a, b, d] = [['#b9c2c6', '#737d82', '#2f3538'], ['#8d959a', '#4c5458', '#1f2426'], ['#a3a878', '#6e7450', '#3a3f29']][col];
  for (const s of [-1, 1]) poly(c, [[-13, s * 6.5], [-7, s * 5.5], [-3, 0], [-13, 0]], b, INK, 1.2);
  c.beginPath(); c.moveTo(-9, -2); c.quadraticCurveTo(-2, -6.4, 5, -5); c.quadraticCurveTo(11, -3.6, 13, 0); c.quadraticCurveTo(11, 3.6, 5, 5); c.quadraticCurveTo(-2, 6.4, -9, 2); c.closePath();
  c.fillStyle = fade(c, -6, 6, a, b, d); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  poly(c, [[3, -5.2], [5.4, -4.9], [5.4, 4.9], [3, 5.2]], band, null); line(c, [[-5, -2.6], [2, -3.6]], 'rgba(255,255,255,.5)', 0.8); line(c, [[-13, 0], [-7, 0]], INK, 1);
}
/** A mark in a team-neutral stencil colour. */
export const stencil = (c, x, y, w) => line(c, [[x, y], [x + w, y]], 'rgba(240,232,205,.75)', 1);
export { INK, ell, poly, box, line };
