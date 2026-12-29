import { len } from '../core.js';
import { RULES } from '../rules.js';
import { INK, ell, box, line } from '../../draw.js';

/** Drags a loose thing towards x,y by up to v px, hopping over small bumps. */
export function drag(sim, o, x, y, v, r = 8) {
  const dx = x - o.x; const dy = y - o.y; const d = len(dx, dy);
  if (d < 1) return;
  const nx = o.x + (dx / d) * v; const ny = o.y + (dy / d) * v;
  if (sim.T.fits(nx, ny, r)) { o.x = nx; o.y = ny; } else if (sim.T.fits(nx, o.y - 6, r)) { o.x = nx; o.y -= 6; } else if (sim.T.fits(o.x, o.y - 3, r)) o.y -= 3;
  o.vx = o.vy = 0; o.ground = false; o.chute = false;
}
const PULLED = ['barrel', 'trap', 'sentry', 'fakecrate'];

const horseshoe = (c) => {
  const u = (w, col) => { c.beginPath(); c.moveTo(-9, -10); c.lineTo(-9, 1); c.arc(0, 1, 9, Math.PI, 0, true); c.lineTo(9, -10); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.stroke(); };
  u(10, INK); u(7, '#e2392f');
  for (const x of [-14, 4]) box(c, x, -16, 10, 7, 1, '#dfe8ee');
};

export default {
  name: 'Magnet', kind: 'use', loot: 3, ring: 420, hideFuse: 1,
  text: 'Pulls crates, barrels and traps to you, and yanks nearby enemies closer.',
  fire(sim, h, { spend, act }) {
    sim.launch(h, 'magnet', { x: h.x, y: h.y, vx: 0, vy: 0, fuse: 90 });
    for (const o of sim.alive(1 - h.team)) {
      const d = len(o.x - h.x, o.y - h.y);
      if (d < 260 && d > 30) sim.push(o, ((h.x - o.x) / d) * Math.min(3.2, d / 40), -3);
    }
    spend(); act();
    sim.emit('fx', { x: h.x, y: h.y, n: 16, col: ['#ff4b55', '#fff', '#9be8ff'], v: [2, 5], say: 'Zzzing!', sfx: 'shield' });
  },
  step(sim, p) {
    const h = sim.s.hams[p.by];
    if (h.dead || --p.fuse <= 0) { p.gone = true; return; }
    p.x = h.x; p.y = h.y;
    for (const q of sim.s.crates) if (len(q.x - h.x, q.y - h.y) < 420) drag(sim, q, h.x, h.y - RULES.radius, 5);
    for (const o of sim.s.props) { const d = len(o.x - h.x, o.y - h.y); if (PULLED.includes(o.kind) && d < 420 && d > 62) drag(sim, o, h.x, h.y - 4, 4); }
  },
  icon(c) { horseshoe(c); line(c, [[-16, -2], [-13, 0]], '#ffd23f', 2); line(c, [[16, -2], [13, 0]], '#ffd23f', 2); },
  draw(c, p, view) {
    for (let i = 0; i < 4; i++) { const k = 1 - ((view.time * 1.6 + i / 4) % 1); c.globalAlpha = 0.85 * (1 - k * 0.6); ell(c, 0, 0, 20 + k * 280, 20 + k * 280, null, i % 2 ? '#ff4b55' : '#7ccdf5', 5); }
    c.globalAlpha = 1; c.translate(0, -34 + Math.sin(view.time * 20) * 1.5); horseshoe(c);
  },
};
