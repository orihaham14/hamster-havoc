import { rnd } from '../core.js';
import { shell } from './lib.js';
import { box, poly, line, INK } from './paint.js';

export default {
  name: 'Fire Bottle', kind: 'throw', dmg: 18, r: 22, speed: 12, loot: 6, size: 0.8,
  text: 'Leaves a fire for two more turns. Burns planks, sets off barrels, and makes popcorn explode.',
  step: shell,
  done(sim, p) {
    const s = sim.s;
    for (let i = 0; i < 10; i++) sim.flame(p.x, p.y - 8, (i - 4.5) * 0.62 + rnd(s) * 0.4 - 0.2, -2.4 - rnd(s) * 1.6, 3);
    sim.emit('ignite', { x: p.x, y: p.y });
  },
  icon(c) {
    const g = c.createLinearGradient(-7, 0, 7, 0); g.addColorStop(0, '#4f7a3c'); g.addColorStop(0.35, '#9cc572'); g.addColorStop(1, '#2f4f26'); box(c, -6.5, -4, 13, 17, 3, g, INK, 1.5); box(c, -5.2, 3, 10.4, 9, 2, 'rgba(214,132,40,.75)', null); box(c, -2.6, -11, 5.2, 8, 1, g, INK, 1.3);
    poly(c, [[-3, -10], [3, -10], [4.5, -4], [1, -6], [-2, -3]], '#e3d6b4', INK, 1); poly(c, [[-3.4, -11], [0, -18], [3.4, -11]], '#ff8a2a', '#c23a12', 1.1); poly(c, [[-1.6, -11], [0.2, -15], [1.8, -11]], '#ffe27a', null); line(c, [[-4, -1], [-4, 9]], 'rgba(255,255,255,.55)', 1.2);
  },
};
