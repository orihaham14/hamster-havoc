// Small drawing helpers shared by weapons, gear and characters. Safe to import without a browser.
export const INK = '#2b1a14';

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
export const line = (c, pts, col, w) => poly(c, pts, null, col, w, false);

export const acorn = (c, x, y, k = 1, nut = '#c47a2c') => {
  c.save(); c.translate(x, y); c.scale(k, k);
  ell(c, 0, 2, 6, 7, nut); ell(c, -2, 1, 1.4, 3, '#eab36a', null);
  c.beginPath(); c.ellipse(0, -2, 7.4, 4.6, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#7a4a22'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  line(c, [[0, -6], [1, -10]], INK, 2); c.restore();
};
export const walnut = (c, x, y, k, col, hi) => {
  c.save(); c.translate(x, y); c.scale(k, k);
  ell(c, 0, 0, 9, 8, col); ell(c, -3, -3, 2.6, 1.8, hi, null);
  c.beginPath(); c.moveTo(0, -8); c.bezierCurveTo(4, -3, -4, 3, 0, 8); c.moveTo(-5, -4); c.quadraticCurveTo(-3, 0, -5, 4); c.moveTo(5, -4); c.quadraticCurveTo(3, 0, 5, 4);
  c.strokeStyle = INK; c.lineWidth = 1.1; c.stroke(); c.restore();
};
export const tube = (c, x, y, w, h, col, tip) => { box(c, x, y, w, h, 2, col); if (tip) box(c, x + w - 4, y - 1.5, 5, h + 3, 1.5, tip); };
