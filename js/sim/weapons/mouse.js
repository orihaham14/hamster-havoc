import { INK, ell, poly, line, box } from '../../draw.js';

const R = 6;
const SPEED = 2.4;

const toy = (c, wind) => {
  c.beginPath(); c.moveTo(-11, 3); c.bezierCurveTo(-22, 6, -13, -6, -20, -6); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
  ell(c, -1, 1, 13, 8, '#b9c4d2', INK, 1.8);
  poly(c, [[7, -5], [18, 4], [8, 8]], '#b9c4d2', INK, 1.6); ell(c, 18, 4, 2.4, 2.4, '#ff7eb6', INK, 1);
  ell(c, 5, -7, 5, 5.5, '#b9c4d2', INK, 1.6); ell(c, 5, -7, 2.4, 2.8, '#ff9ec6', null);
  ell(c, 11, -1, 1.7, 2, INK, null);
  box(c, -6, -13, 2.6, 7, 1, '#ffd23f', INK, 1); ell(c, -4.7, -14, 6 * Math.abs(wind) + 1, 3.4, '#ffd23f', INK, 1.4);
  for (const x of [-7, 6]) { ell(c, x, 9, 4, 4, '#ff4b55', INK, 1.4); ell(c, x, 9, 1.2, 1.2, '#fff', null); }
};
export default {
  name: 'Wind-up Mouse', kind: 'aim', loot: 5, dmg: 48, r: 48, reach: 90, button: 'Release', trigger: 'Boom!',
  text: 'A toy mouse that scurries along the ground and hops low walls. Tap Boom when it gets there.',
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
  icon(c) { toy(c, 1); },
  draw(c, p, view) { c.translate(0, -5); c.scale(p.dir, 1); toy(c, Math.cos(view.time * 14)); },
};
