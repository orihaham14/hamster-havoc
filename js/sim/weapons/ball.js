import { steel, ell, INK } from './paint.js';

export default {
  name: 'Rolling Mine', kind: 'aim', dmg: 50, r: 50, loot: 4, size: 0.72, hideFuse: 1,
  text: 'A naval mine that rolls along the ground and down tunnels until it touches someone.',
  fire(sim, h, { dx, dy, spend, act }) {
    sim.launch(h, 'ball', { x: h.x, y: h.y, vx: dx * 3, vy: dy * 3, fuse: 420 });
    spend(); act();
    sim.emit('throw', { w: 'ball', x: h.x, y: h.y });
  },
  step(sim, p) {
    p.fuse--;
    if (p.fuse <= 0 || sim.near(p, 9)) { sim.blow(p); return; }
    if (p.ground) {
      if (!sim.walk(p, 9, p.dir * 2.6, 8)) p.stuck = (p.stuck || 0) + 1;
      if (p.stuck > 40) sim.blow(p);
    } else { p.vy += sim.gravity; const c = sim.fly(p, 9, 0.2, 0.95); if (c && c.ny < -0.3) { p.ground = true; p.vx = p.vy = 0; } }
  },
  icon(c) {
    for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * Math.PI) / 4); steel(c, 10, -1.6, 5.4, 3.2, 1); c.restore(); }
    const g = c.createRadialGradient(-4, -4, 1, 0, 0, 13); g.addColorStop(0, '#9aa3a7'); g.addColorStop(0.5, '#4c5458'); g.addColorStop(1, '#1f2426'); ell(c, 0, 0, 12, 12, g, INK, 1.7);
    ell(c, 0, 0, 12, 3.4, null, 'rgba(10,14,16,.7)', 1.2); for (const [x, y] of [[-6, 6], [6, 6], [6, -6], [0, 8]]) ell(c, x, y, 1, 1, '#a9b2b6', null); ell(c, 5, -1, 2.6, 2.6, '#a3241c', INK, 0.9);
  },
};
