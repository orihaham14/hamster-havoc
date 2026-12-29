import { len } from '../core.js';
import { HONEY } from '../terrain.js';
import { shell } from './lib.js';
import { INK, ell, box, line, poly } from '../../draw.js';

export default {
  name: 'Honey Jar', kind: 'throw', dmg: 12, r: 70, speed: 12, loot: 4, size: 0.8, upright: 1,
  text: 'Splats sticky honey around. Hamsters in it walk slowly and cannot jump.',
  step: shell,
  hit(sim, p) {
    sim.coat(p.x, p.y, this.r, HONEY);
    for (const h of sim.alive()) if (len(h.x - p.x, h.y - p.y) < 55) sim.hurt(h, this.dmg);
    sim.emit('fx', { x: p.x, y: p.y, n: 26, col: ['#ffb81c', '#ffd75e', '#e8930c'], v: [1, 3.6], up: 2, g: 0.18, r: [3, 7], say: 'Splat!', sfx: 'splash' });
  },
  icon(c) {
    box(c, -10, -7, 20, 20, 7, '#ffb81c'); box(c, -8, -12, 16, 6, 2, '#c58b4c'); line(c, [[-6, -2], [-6, 6]], '#ffe79a', 2.4);
    box(c, -6, 0, 13, 8, 2, '#fff3c4', INK, 1); ell(c, 0.5, 4, 3, 2.2, '#ffd23f', INK, 0.9); line(c, [[0, 2.2], [0, 5.8]], INK, 1);
    poly(c, [[2, -7], [9, -7], [9, -1], [7, 1], [6, -3], [3, -4]], '#e8930c', INK, 1);
  },
};
