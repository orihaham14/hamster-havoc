import { dsin, dcos, len } from '../core.js';
import { INK, ell, poly, line } from '../../draw.js';

const SPEED = 5;

const hornet = (c, flap) => {
  for (const [x, a] of [[-3, -0.5], [4, 0.4]]) ell(c, x, -9 - flap, 5, 8, 'rgba(255,255,255,.85)', INK, 1.2, a);
  poly(c, [[-11, -2], [-19, 1], [-11, 4]], INK, null);
  ell(c, -3, 1, 10, 8, '#ffc629', INK, 1.8);
  for (const x of [-7, -1]) line(c, [[x, -5], [x, 7]], INK, 2.8);
  ell(c, 9, -1, 6.5, 6.5, '#ffc629', INK, 1.8); ell(c, 11, -2, 2.2, 2.6, '#fff', INK, 1); ell(c, 12, -2, 1, 1.2, INK, null);
  line(c, [[8, -6], [15, -10]], INK, 1.4);
};
export default {
  name: 'Homing Hornet', kind: 'target', loot: 4, dmg: 40, r: 42, hideFuse: 1, button: 'Buzz!',
  text: 'Tap a spot and an angry hornet buzzes up, turns around and dives for it. Walls can stop it.',
  fire(sim, h, { tx, ty, spend, act }) {
    const y = sim.T.fits(h.x, h.y - 18, 4) ? h.y - 18 : h.y - 3;
    const p = sim.launch(h, 'homing', { x: h.x, y, vx: 0, vy: -SPEED, fuse: 360 });
    Object.assign(p, { tx, ty });
    spend(); act();
    sim.emit('throw', { w: 'homing', x: h.x, y: h.y });
  },
  step(sim, p) {
    if (--p.fuse <= 0) { sim.blow(p); return; }
    const dx = p.tx - p.x; const dy = p.ty - p.y; const d = len(dx, dy);
    if (d < 9) { sim.blow(p); return; }
    if (p.age > 16) {
      // Turns a little each tick, tighter the longer it has been circling.
      const turn = 30 + Math.max(0, p.age - 120) / 4;
      const c = dcos(turn); const side = p.vx * dy - p.vy * dx < 0 ? -1 : 1; const s = dsin(turn) * side;
      if ((p.vx * dx + p.vy * dy) / (SPEED * d) > c) { p.vx = (dx / d) * SPEED; p.vy = (dy / d) * SPEED; } else [p.vx, p.vy] = [p.vx * c - p.vy * s, p.vx * s + p.vy * c];
    }
    for (let i = 0; i < 2; i++) {
      p.x += p.vx / 2; p.y += p.vy / 2;
      if (sim.T.solid(p.x, p.y) || sim.near(p, 3) || sim.s.props.some((o) => p.age > 6 && len(o.x - p.x, o.y - p.y) < 13)) { sim.blow(p); return; }
    }
    if (p.age % 14 === 0) sim.emit('tick', { x: p.x, y: p.y });
  },
  icon(c) { hornet(c, 0); },
  draw(c, p, view) {
    c.rotate(Math.atan2(p.vy, p.vx)); if (p.vx < 0) c.scale(1, -1);
    hornet(c, Math.sin(view.time * 60) * 2);
  },
};
