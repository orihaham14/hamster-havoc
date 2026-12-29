import { len } from '../core.js';
import { ICE } from '../terrain.js';
import { shell } from './lib.js';
import { INK, ell, box, line } from '../../draw.js';

export default {
  name: 'Ice Spray', kind: 'throw', dmg: 10, r: 90, speed: 12, loot: 4, size: 0.8,
  text: 'Bursts into slippery ice, puts out fires and sends hamsters sliding.',
  step: shell,
  hit(sim, p) {
    sim.coat(p.x, p.y, this.r, ICE);
    for (const f of sim.s.flames) if (len(f.x - p.x, f.y - p.y) < this.r + 10) f.gone = true;
    for (const h of sim.alive()) {
      if (len(h.x - p.x, h.y - p.y) > 70) continue;
      sim.hurt(h, this.dmg);
      sim.push(h, (h.x === p.x ? p.dir : h.x > p.x ? 1 : -1) * 3.6, -1.8);
    }
    sim.emit('fx', { x: p.x, y: p.y, n: 30, col: ['#fff', '#bfeaff', '#7ccdf5'], v: [1.5, 4.5], up: 1, r: [3, 8], say: 'Brrr!', sfx: 'ignite' });
  },
  icon(c) {
    box(c, -7, -6, 14, 21, 4, '#58bdf0'); box(c, -5, -11, 10, 6, 2, '#dfe8ee'); box(c, -3, -15, 6, 4, 1.5, '#ff4b55'); line(c, [[3, -13], [9, -15]], INK, 1.6);
    box(c, -7, -1, 14, 11, 0, '#fff', INK, 1);
    for (const [a, b] of [[0, 4], [3.5, 2], [3.5, -2]]) line(c, [[-a, 4.5 - b], [a, 4.5 + b]], '#1f8fff', 1.5);
    for (const [x, y] of [[13, -16], [14, -11], [10, -19]]) ell(c, x, y, 1.6, 1.6, '#fff', INK, 0.8);
  },
};
