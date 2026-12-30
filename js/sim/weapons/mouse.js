import { steel, brass, stencil, box, ell, line, INK } from './paint.js';

const R = 6;
const SPEED = 2.4;

const crawler = (c, turn) => {
  steel(c, -13, -9, 24, 9, 2, 2); steel(c, -8, -13, 12, 5, 1.5, 2); brass(c, 11, -7, 4, 5); stencil(c, -9, -4.6, 7);
  box(c, -16, -1, 32, 10, 5, '#26221d', INK, 1.6); for (let i = 0; i < 7; i++) { const x = -13 + ((i * 4.4 + turn) % 29 + 29) % 29; box(c, x - 1, 7, 2.2, 2.6, 0.4, '#7a7266', null); box(c, -x - 1, -1.4, 2.2, 2, 0.4, '#5d564b', null); }
  for (const x of [-10, -3.4, 3.4, 10]) { ell(c, x, 4, 3.1, 3.1, '#6e7450', INK, 1); ell(c, x, 4, 0.9, 0.9, '#c2bb93', null); }
  line(c, [[-9, -13], [-12, -20]], INK, 1.2); ell(c, -12, -20, 1.4, 1.4, '#e2392f', INK, 0.8);
};
export default {
  name: 'Crawler Mine', kind: 'aim', loot: 5, dmg: 48, r: 48, reach: 90, button: 'Release', trigger: 'Boom!',
  text: 'A tiny tracked bomb that drives along the ground and climbs low walls. Tap Boom when it gets there.',
  fire(sim, h, { dx, spend, act }) {
    const x = h.x + (dx >= 0 ? 14 : -14);
    const clear = sim.T.fits(x, h.y - 2, R);
    const p = sim.launch(h, 'mouse', { x: clear ? x : h.x, y: h.y - 2, vx: 0, vy: 0, fuse: 360 });
    Object.assign(p, { ground: false, dir: dx >= 0 ? 1 : -1 });
    spend(); act(); sim.pilot(p);
    sim.emit('place', { x: h.x, y: h.y });
  },
  step(sim, p) {
    if (--p.fuse <= 0 || sim.near(p, R)) { sim.blow(p); return; }
    if (p.fuse % 20 === 0) sim.emit('tick', { x: p.x, y: p.y });
    if (p.ground && sim.T.fits(p.x, p.y + 2, R)) { p.ground = false; p.vy = 0; }
    if (p.ground) {
      if (!sim.walk(p, R, p.dir * SPEED, 6)) { p.ground = false; p.vy = -3.8; sim.emit('jump', { x: p.x, y: p.y }); }
      return;
    }
    p.vy = Math.min(7, p.vy + sim.gravity);
    p.vx = p.dir * 1.8;
    const c = sim.fly(p, R, 0, 1);
    if (c && c.ny < -0.5) { p.ground = true; p.vx = p.vy = 0; }
  },
  icon(c) { c.save(); c.translate(0, 3); crawler(c, 0); c.restore(); },
  draw(c, p) { c.translate(0, -5); c.scale(p.dir * 0.85, 0.85); crawler(c, p.x * p.dir); },
};
