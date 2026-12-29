import { shell } from './lib.js';
import { INK, box, ell, line } from '../../draw.js';

const kernel = (c, x, y, k) => { for (const [a, b, r] of [[-3, 1, 4], [3, 1, 4], [0, -3, 4.4]]) ell(c, x + a * k, y + b * k, r * k, r * k, '#fff6d8', INK, 1); ell(c, x, y + k, 1.8 * k, 1.8 * k, '#ffd76a', null); };
export default {
  name: 'Popcorn Foam', kind: 'throw', speed: 12, loot: 6, size: 0.8,
  text: 'Puffs up into solid ground. Build a wall or bury someone. Fire makes it explode.',
  step: shell,
  hit(sim, p) { sim.s.foams.push({ x: p.x, y: p.y, n: 0 }); sim.emit('puff', { x: p.x, y: p.y }); },
  icon(c) {
    box(c, -9, -3, 18, 15, 2, '#ff4b55'); for (const x of [-4.5, 3]) box(c, x, -3, 3, 15, 0, '#fff', null); line(c, [[-9, 12], [9, 12]], INK, 1.4);
    kernel(c, -7, -5, 0.9); kernel(c, 7, -5, 0.9); kernel(c, 0, -9, 1);
  },
};
