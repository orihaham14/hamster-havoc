import { rnd } from '../core.js';
import { bouncer } from './lib.js';
import { walnut } from '../../draw.js';

export default {
  name: 'Walnut Cluster', kind: 'throw', dmg: 24, r: 30, speed: 12, fuse: 1, loot: 4, size: 0.75,
  text: 'Splits into five smaller blasts.',
  step: bouncer,
  after(sim, p) {
    const s = sim.s;
    for (let i = 0; i < 5; i++) s.shotsFlying.push({ id: s.id++, w: 'bit', x: p.x, y: p.y - 6, vx: (i - 2) * 1.5 + rnd(s) * 0.6 - 0.3, vy: -4.2 - rnd(s) * 1.4, fuse: 0, by: p.by, age: 0, dir: 1 });
  },
  icon(c) { walnut(c, -6, 4, 0.75, '#b9803f', '#e8bd80'); walnut(c, 7, 4, 0.75, '#b9803f', '#e8bd80'); walnut(c, 0, -5, 0.9, '#cf9450', '#f0cd97'); },
};
