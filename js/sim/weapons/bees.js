import { rnd, len } from '../core.js';
import { shell } from './lib.js';
import { INK, ell, box, line } from '../../draw.js';

const BEES = 7;
const STING = 7;

/** The closest hamster with a clear path. The thrower is left alone at first. */
function prey(sim, p) {
  let best = null; let bd = 450;
  for (const h of sim.alive()) {
    const d = len(h.x - p.x, h.y - p.y);
    if (d >= bd || (h.id === p.by && p.age < 30) || (d > 1 && sim.T.ray(p.x, p.y, (h.x - p.x) / d, (h.y - p.y) / d, d - 8) >= 0)) continue;
    best = h; bd = d;
  }
  return best;
}
export default {
  name: 'Beehive', kind: 'throw', loot: 3, rare: 5, dmg: 10, r: 22, speed: 12, hideFuse: 1,
  text: 'Smashes open and seven angry bees chase whoever is closest. Even you, so throw it far!',
  step(sim, p) {
    if (!p.bee) { shell(sim, p); return; }
    if (--p.fuse <= 0) { p.gone = true; return; }
    const h = prey(sim, p);
    if (h) {
      const d = len(h.x - p.x, h.y - p.y);
      if (d < 16) { p.gone = true; sim.emit('fx', { x: p.x, y: p.y, n: 4, col: ['#ffc629'], say: 'Ouch!', sfx: 'hurt' }); sim.hurt(h, STING); sim.push(h, p.vx * 0.25, -1.2); return; }
      p.vx += ((h.x - p.x) / d) * 0.28; p.vy += ((h.y - p.y) / d) * 0.28;
    }
    p.vx = p.vx * 0.93 + rnd(sim.s) * 0.5 - 0.25; p.vy = p.vy * 0.93 + rnd(sim.s) * 0.5 - 0.25;
    if (sim.T.solid(p.x + p.vx, p.y)) p.vx *= -1; else p.x += p.vx;
    if (sim.T.solid(p.x, p.y + p.vy)) p.vy *= -1; else p.y += p.vy;
  },
  hit(sim, p) {
    sim.explode(p.x, p.y, 22, 10, p.by);
    for (let i = 0; i < BEES; i++) {
      const b = sim.launch(sim.s.hams[p.by], 'bees', { x: p.x, y: p.y - 6, vx: (i - 3) * 0.9, vy: -2 - rnd(sim.s) * 2, fuse: 300 });
      b.bee = 1;
    }
    sim.emit('fx', { x: p.x, y: p.y, n: 10, col: ['#ffc629', '#c47a2c'], say: 'Bzzz!', sfx: 'drill' });
  },
  icon(c) {
    for (const [y, w] of [[10, 9], [4, 13], [-3, 12], [-9, 8]]) ell(c, 0, y, w, 5, '#e9a93a', INK, 1.6);
    ell(c, 0, 5, 3.6, 4, INK, null); line(c, [[0, -14], [3, -18]], '#3f9424', 2.6); box(c, 9, -13, 7, 5, 2.5, '#ffc629', INK, 1.2); line(c, [[12.5, -13], [12.5, -8]], INK, 1.4);
  },
  draw(c, p, view) {
    if (!p.bee) { c.rotate(p.age * 0.12 * p.dir); this.icon(c); return; }
    if (p.vx < 0) c.scale(-1, 1);
    ell(c, -1, -5 - Math.sin(view.time * 50 + p.id) * 2, 3, 4.5, 'rgba(255,255,255,.9)', INK, 1);
    ell(c, 0, 0, 6.5, 5, '#ffc629', INK, 1.4); line(c, [[-2, -4], [-2, 4]], INK, 2); ell(c, 3.5, -1, 1.2, 1.4, INK, null);
  },
};
