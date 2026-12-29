import { clamp } from '../core.js';
import { INK, box, ell, line, poly } from '../../draw.js';

const FUEL = 300; // ticks of full thrust
const R = 11;

const bottle = (c, x, y) => {
  box(c, x - 4.5, y - 9, 9, 18, 4, '#3fc4e8', INK, 1.6); box(c, x - 4.5, y - 3, 9, 6, 0, '#ff4b55', INK, 1);
  box(c, x - 2.5, y + 9, 5, 4, 1, '#ffd23f', INK, 1.2); line(c, [[x - 2, y - 6], [x - 2, y - 5]], '#fff', 1.8);
};
export default {
  name: 'Soda Jetpack', kind: 'use', stock: 2, free: 1, button: 'Strap on',
  text: 'Shake it up and fly! Hold Up to thrust, steer left and right, and press Jump to let go.',
  ready: (sim, h) => h.ground && !sim.s.rope && !sim.s.acted,
  fire(sim, h, { spend }) {
    const s = sim.s;
    spend(); s.moved = true;
    s.ride = { w: 'jetpack', fuel: FUEL, flown: 0 };
    s.weapon = 'bazooka';
    sim.emit('fx', { x: h.x, y: h.y, n: 8, col: ['#fff', '#9be8ff'], sfx: 'build' });
  },
  ride(sim, h) {
    const s = sim.s; const ride = s.ride; const { m, v } = s.inp;
    if (m) h.face = m;
    if (h.ground) {
      if (v > 0) { h.ground = false; h.vy = -2; }
      else if (sim.T.fits(h.x, h.y + 2, R)) h.ground = false;
      else { if (m) sim.walk(h, R, m * 1.2, 5); return; }
    }
    if (!ride.flown) { ride.flown = 1; h.soft = true; }
    h.tumble = false;
    h.vy += sim.gravity;
    if (v > 0) { h.vy -= sim.gravity + 0.14; ride.fuel--; } else if (m) { h.vy -= sim.gravity * 0.7; ride.fuel -= 0.5; }
    h.vx = m ? clamp(h.vx + m * 0.12, -2.8, 2.8) : h.vx * 0.96;
    h.vy = clamp(h.vy, -2.4, 4);
    if (s.tick % 9 === 0 && (v > 0 || m)) sim.emit('fx', { x: h.x - h.face * 12, y: h.y + 12, n: 2, col: ['#fff', '#d8f6ff'], v: [0.3, 1], up: -1, sfx: 'puff' });
    const c = sim.fly(h, R, 0, 0.9);
    if (h.y < -150) { h.y = -150; h.vy = 0; }
    if (c && c.ny < -0.45 && v <= 0) { h.ground = true; h.soft = false; h.vx = h.vy = 0; s.ride = null; } else if (ride.fuel <= 0) { s.ride = null; sim.emit('nope', {}); }
  },
  icon(c) { bottle(c, -6, -2); bottle(c, 6, -2); box(c, -12, -4, 24, 4, 2, '#8d99a3', INK, 1.2); for (const x of [-6, 6]) ell(c, x, 15, 3.5, 3, '#fff', INK, 1); },
  drawRide(c, h, view) {
    const s = view.sim.s; const on = !h.ground && (s.inp.v > 0 || s.inp.m);
    if (on) for (const x of [-18, -10]) { const k = 9 + Math.sin(view.time * 40 + x) * 4; poly(c, [[x - 3, 9], [x, 12 + k * (s.inp.v > 0 ? 1.6 : 1)], [x + 3, 9]], '#fff', '#7fd6f2', 1.4); ell(c, x + Math.sin(view.time * 23 + x) * 3, 18 + k, 3, 3, '#e9fbff', null); }
    c.save(); c.scale(0.8, 0.8); bottle(c, -23, -3); bottle(c, -13, -3); c.restore();
    box(c, -12, -30, 24, 4, 2, 'rgba(43,26,20,.8)', null); box(c, -11, -29, Math.max(1, (22 * s.ride.fuel) / FUEL), 2, 1, '#3fc4e8', null);
  },
};
