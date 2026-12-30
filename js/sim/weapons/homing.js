import { dsin, dcos, len } from '../core.js';
import { bomb, ell, poly, INK } from './paint.js';

const SPEED = 5;

export default {
  name: 'Homing Rocket', kind: 'target', loot: 4, dmg: 40, r: 42, hideFuse: 1, button: 'Launch',
  text: 'Tap a spot and the rocket climbs, turns around and dives for it. Walls can stop it.',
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
  icon(c) { c.save(); c.rotate(-0.6); c.scale(1.15, 1.15); bomb(c, 0, '#c5392c'); ell(c, 10.6, 0, 2, 2.4, '#ff5d3b', INK, 0.9); c.restore(); },
  draw(c, p, view) {
    c.rotate(Math.atan2(p.vy, p.vx)); poly(c, [[-13, -3], [-21 - Math.sin(view.time * 60) * 4, 0], [-13, 3]], '#ffd23f', '#ff5d3b', 1.4); bomb(c, 0, '#c5392c'); ell(c, 10.6, 0, 2, 2.4, '#ff5d3b', INK, 0.9);
  },
};
