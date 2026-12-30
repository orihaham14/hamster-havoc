import { dsin, dcos, clamp, len } from '../core.js';
import { steel, bomb, poly, line, ell, INK } from './paint.js';

const SPEED = 4;
const TURN = 34; // tenths of a degree per tick

/** A small unmanned biplane with a bomb for a body. */
const flyer = (c, spin) => {
  poly(c, [[-12, -1], [-18, -8], [-14, -8], [-7, -1]], '#c9b98c', INK, 1.2); bomb(c, 2, '#c5392c');
  for (const x of [-3, 5]) line(c, [[x, -10], [x, 6]], INK, 1.3); for (const y of [-11, 5]) { steel(c, -6, y, 14, 2.6, 1.2); line(c, [[-5, y + 0.8], [7, y + 0.8]], '#e3d6b4', 1.3); }
  ell(c, 14, 0, 1.6, 9 * Math.abs(spin) + 1, 'rgba(90,60,30,.7)', INK, 0.8); ell(c, 14, 0, 1.6, 1.8, '#a9b2b6', INK, 0.8);
};
export default {
  name: 'Flying Bomb', kind: 'aim', dmg: 42, r: 42, loot: 6, reach: 120, hideFuse: 1, button: 'Launch', trigger: 'Boom!',
  text: 'A small unmanned plane that you fly. Drag to steer, and tap Boom to set it off early. Seven seconds of flight.',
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
  icon(c) { c.save(); c.translate(0, 1); flyer(c, 0.6); c.restore(); },
  draw(c, p, view) {
    c.rotate(-(p.a * Math.PI) / 1800); if (p.vx < 0) c.scale(1, -1); c.scale(0.95, 0.95); flyer(c, Math.sin(view.time * 70));
    if (view.time * 30 % 3 < 1) view.puff(1, p.x, p.y, { v: [0, 0.2], r: [1.5, 3], t: [18, 30], col: ['rgba(255,255,255,.75)'] });
  },
};
