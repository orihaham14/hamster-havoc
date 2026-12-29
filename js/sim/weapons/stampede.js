import { len } from '../core.js';
import { INK, ell, box, poly, line } from '../../draw.js';

const RUNNERS = 12;
const SPEED = 2.8;
const R = 7;

// Not sim.blow: here `after` is the number of rounds before unlock.
function boom(sim, p) { p.gone = true; sim.explode(p.x, p.y, sim.weapon(p.w).r, sim.weapon(p.w).dmg, p.by); }

const runner = (c, step) => {
  for (const [x, s] of [[-5, step], [4, -step]]) ell(c, x + s * 3, 8, 3.5, 2.5, '#ff9ec6', INK, 1.2);
  ell(c, 0, 0, 10, 9, '#e8a24f', INK, 1.7); ell(c, 2, 3, 6, 5, '#fff3dc', null);
  ell(c, 5, -2, 1.6, 2, INK, null); ell(c, 9.5, 1, 1.6, 1.4, '#ff7eb6', INK, 0.8); line(c, [[2, -5.5], [8, -4]], INK, 1.4);
  c.beginPath(); c.ellipse(0, -5, 10.5, 8, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#e2392f'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
  box(c, -12, -6.5, 24, 3, 1.5, '#b92a22', INK, 1.2); box(c, -1.5, -13, 3, 7, 1, '#fff', null);
};
export default {
  name: 'Hamster Stampede', kind: 'target', flip: 1, stock: 1, after: 4, dmg: 12, r: 24, hideFuse: 1, button: 'Charge!',
  text: 'Twelve helmeted hamsters drop in just short of your spot and charge, bowling everyone but you over!',
  fire(sim, h, { dx, tx, ty, spend, act }) {
    const dir = dx >= 0 ? 1 : -1;
    const x0 = Math.max(20, Math.min(sim.T.w - 20, tx - dir * 350));
    for (let i = 0; i < RUNNERS; i++) {
      const x = x0 + dir * (i % 3) * 14;
      // Climb out of the ground, then up to the drop height without passing through a ceiling.
      let y = ty - 8;
      while (y > -200 && !sim.T.fits(x, y, R)) y -= 8;
      for (let k = 0; k < 15 && sim.T.fits(x, y - 8, R); k++) y -= 8;
      const p = sim.launch(h, 'stampede', { x, y, vx: 0, vy: 0, fuse: 420 });
      // Each one stops at a different spot, so the final pops are spread out.
      Object.assign(p, { dir, x0, wait: i * 8, run: 700 - i * 22, ground: false, stuck: 0, hit: [] });
    }
    spend(); act();
    sim.emit('fx', { x: x0, y: ty - 100, say: 'CHARGE!', n: 6, col: ['#fff'], sfx: 'turn' });
  },
  step(sim, p) {
    if (p.wait > 0) { p.wait--; return; }
    if (--p.fuse <= 0 || (p.x - p.x0) * p.dir >= p.run || p.stuck > 3) { boom(sim, p); return; }
    for (const h of sim.alive()) {
      if (h.id === p.by || p.hit.includes(h.id) || len(h.x - p.x, h.y - p.y) > R + 12) continue;
      p.hit.push(h.id);
      sim.hurt(h, 8);
      sim.push(h, p.dir * 3.2, -3.4);
      sim.emit('whack', { x: h.x, y: h.y });
    }
    if (p.ground && sim.T.fits(p.x, p.y + 2, R)) { p.ground = false; p.vy = 0; }
    if (p.ground) {
      const x = p.x;
      if (!sim.walk(p, R, p.dir * SPEED, 8)) { p.ground = false; p.vy = -4; p.stuck++; } else if ((p.x - x) * p.dir > 0 && p.age % 30 === 0) p.stuck = 0;
      return;
    }
    p.vy = Math.min(7, p.vy + sim.gravity);
    p.vx = p.dir * 2;
    const c = sim.fly(p, R, 0, 1);
    if (c && c.ny < -0.5) { p.ground = true; p.vx = p.vy = 0; }
  },
  icon(c) {
    for (const y of [-6, 1, 8]) line(c, [[-18, y], [-12, y]], INK, 2);
    c.save(); c.translate(3, 2); c.scale(1.35, 1.35); runner(c, 1); c.restore();
  },
  draw(c, p, view) {
    if (p.wait) return;
    c.translate(0, -3); c.scale(p.dir, 1);
    if (!p.ground) poly(c, [[-12, -18], [0, -28], [12, -18]], null, 'rgba(255,255,255,.8)', 2, false);
    runner(c, Math.sin(view.time * 28 + p.id * 2));
  },
};
