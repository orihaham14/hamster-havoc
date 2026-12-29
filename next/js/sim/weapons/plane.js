import { dsin, dcos, clamp, len } from '../core.js';
import { INK, poly, line } from '../../draw.js';

const SPEED = 4;
const TURN = 34; // tenths of a degree per tick

export default {
  name: 'Paper Plane', kind: 'aim', dmg: 42, r: 42, loot: 6, reach: 120, hideFuse: 1, button: 'Throw', trigger: 'Pop!',
  text: 'You fly it. Drag to steer, and tap Pop to set it off early. Seven seconds of flight.',
  fire(sim, h, { a, dx, dy, spend, act }) {
    const p = sim.launch(h, 'plane', { x: h.x + dx * 12, y: h.y - 3 + dy * 12, vx: dx * SPEED, vy: dy * SPEED, fuse: 420 });
    p.a = a;
    spend(); act(); sim.pilot(p);
    sim.emit('throw', { w: 'plane', x: h.x, y: h.y });
  },
  step(sim, p) {
    const s = sim.s;
    if (s.pilot === p.id) {
      let turn = -s.inp.m * TURN;
      if (s.steer >= 0) turn = clamp(((s.steer - p.a + 5400) % 3600) - 1800, -TURN, TURN);
      p.a = (p.a + turn + 3600) % 3600;
    }
    p.vx = dcos(p.a) * SPEED; p.vy = -dsin(p.a) * SPEED;
    for (let i = 0; i < 2; i++) {
      p.x += p.vx / 2; p.y = Math.max(-280, p.y + p.vy / 2);
      if (sim.T.solid(p.x, p.y) || sim.near(p, 4) || s.props.some((o) => len(o.x - p.x, o.y - p.y) < 13)) { sim.blow(p); return; }
    }
    if (--p.fuse <= 0) sim.blow(p);
  },
  icon(c) {
    poly(c, [[-15, -7], [16, 0], [-12, 8], [-7, 1]], '#fff'); poly(c, [[-7, 1], [16, 0], [-9, 13]], '#d5e3ee'); line(c, [[-15, -7], [-7, 1]], INK, 1.2);
    line(c, [[-4, -3.4], [3, -1.8]], '#ff5d3b', 1.8);
  },
  draw(c, p, view) {
    c.rotate(-(p.a * Math.PI) / 1800); if (p.vx < 0) c.scale(1, -1); c.scale(1.05, 1.05); this.icon(c);
    if (view.time * 30 % 3 < 1) view.puff(1, p.x, p.y, { v: [0, 0.2], r: [1.5, 3], t: [18, 30], col: ['rgba(255,255,255,.75)'] });
  },
};
