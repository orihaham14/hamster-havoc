import { dsin, dcos } from '../core.js';
import { steel, ell, line, box, poly, INK } from './paint.js';

const SPEED = 10.5;
const DRAG = 0.95;

export default {
  name: 'Flamethrower', kind: 'aim', dmg: 3, reach: 165, loot: 4, every: 3, hideFuse: 1, muzzle: 22, button: 'Burn',
  text: 'A jet of fire that reaches a short way, burns everyone in it and leaves the ground alight for two turns. Never aim it at a wall right in front of you.',
  fire(sim, h, { a, spend, act }) { sim.s.burst = { n: 16, a, by: h.id, w: 'flamer' }; spend(); act(); sim.emit('jet', { x: h.x, y: h.y }); },
  /** One of the sixteen puffs of burning oil. */
  spray(sim, h, b, calm) {
    const a = b.a + (calm ? 0 : Math.round(dsin(b.n * 700) * 45)); const dx = dcos(a); const dy = -dsin(a); const x = h.x + dx * 18; const y = h.y - 3 + dy * 18; const open = !sim.T.solid(x, y);
    const p = sim.launch(h, 'flamer', { x: open ? x : h.x, y: open ? y : h.y - 3, vx: dx * SPEED, vy: dy * SPEED, fuse: 24 }); p.seed = b.n % 4 === 1 ? 1 : 0;
  },
  step(sim, p) {
    p.vx *= DRAG; p.vy = p.vy * DRAG + 0.03;
    if (p.age % 5 === 0) sim.scorch(p.x, p.y);
    for (let i = 0; i < 4; i++) {
      const x = p.x + p.vx / 4; const y = p.y + p.vy / 4;
      if (sim.T.solid(x, y)) { p.fuse = 0; break; }
      p.x = x; p.y = y; const o = sim.near(p, 7);
      if (o) { p.gone = true; sim.strike(o, this.dmg, 0, 0); if (p.seed) sim.flame(p.x, p.y, 0, -1, 2); return; }
    }
    if (--p.fuse <= 0) { p.gone = true; if (p.seed) sim.flame(p.x, p.y, p.vx * 0.3, -0.5, 2); }
  },
  icon(c) {
    for (const y of [3, 9]) { steel(c, -17, y, 13, 5.4, 2.6, 2); } box(c, -13, 2, 3, 13, 0.6, '#5b3a22', INK, 0.9);
    c.beginPath(); c.moveTo(-5, 7); c.quadraticCurveTo(2, 14, -3, -1); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = '#8a4a2c'; c.lineWidth = 1.7; c.stroke();
    steel(c, -8, -5.6, 18, 4.4, 1.4, 1); steel(c, 9, -6.6, 4, 6.4, 1); line(c, [[-4, -1.4], [-6, 3]], INK, 2.6); poly(c, [[13, -6], [18, -8.6], [16.6, -3.6], [18.4, -1], [13, -1]], '#ff8a2a', '#c23a12', 1); ell(c, 14.6, -3.4, 1.4, 1.4, '#ffe27a', null);
  },
  draw(c, p) { const k = 1 - p.fuse / 24; const r = 5 + k * 13; ell(c, 0, 0, r, r * 0.8, `rgba(255,${Math.round(200 - k * 110)},50,${0.85 - k * 0.45})`, null); ell(c, 0, 0, r * 0.45, r * 0.4, 'rgba(255,240,170,.8)', null); },
};
