import { INK, ell, line } from '../../draw.js';

export default {
  name: 'Hamster Ball', kind: 'aim', dmg: 50, r: 50, loot: 4, size: 0.72, hideFuse: 1,
  text: 'Rolls along the ground and down tunnels, then bursts.',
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
  icon(c) { ell(c, 0, 0, 13, 13, 'rgba(150,225,255,.75)'); ell(c, 0, 0, 7, 13, null, 'rgba(43,26,20,.5)', 1); line(c, [[-13, 0], [13, 0]], 'rgba(43,26,20,.5)', 1); ell(c, 2, 3, 4.5, 4, '#ff4f4f'); line(c, [[2, -1], [4, -5]], INK, 1.5); ell(c, -5, -6, 3, 2, '#fff', null); },
};
