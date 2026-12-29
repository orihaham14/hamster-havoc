import { rnd } from '../core.js';
import { shell } from './lib.js';
import { INK, box, line, poly } from '../../draw.js';

export default {
  name: 'Chili Bottle', kind: 'throw', dmg: 18, r: 22, speed: 12, loot: 6, size: 0.8,
  text: 'Leaves a fire for two more turns. Burns planks, sets off barrels, and makes popcorn explode.',
  step: shell,
  after(sim, p) {
    const s = sim.s;
    for (let i = 0; i < 10; i++) sim.flame(p.x, p.y - 8, (i - 4.5) * 0.62 + rnd(s) * 0.4 - 0.2, -2.4 - rnd(s) * 1.6, 3);
    sim.emit('ignite', { x: p.x, y: p.y });
  },
  icon(c) {
    box(c, -6, -4, 12, 17, 3.5, '#ff4a2a'); box(c, -2.5, -12, 5, 9, 1, '#ff7a45'); box(c, -3.5, -15, 7, 4, 1.2, '#3f9424'); box(c, -6, 0, 12, 7, 0, '#fff3c4', INK, 1);
    poly(c, [[-3, 4.5], [0, 1.5], [3.5, 2.5], [0, 5.5]], '#ff4a2a', null); line(c, [[-3, -2], [-3, -1]], '#ffd0b0', 1.6);
  },
};
