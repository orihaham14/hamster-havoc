import { steel, wood, ell, line, INK } from './paint.js';

export default {
  name: 'Sniper Rifle', kind: 'aim', dmg: 42, head: 16, cd: 3, reach: 460,
  text: 'One precise shot that ignores wind. Aim high: a hit on the head hurts 16 more.',
  fire(sim, h, { a, spend, act }) { sim.hitscan(h, a, 1900, this.dmg, 9, 3.4, 'rifle'); spend(); act(); },
  icon(c) {
    wood(c, [[-18, -1], [-8, -3.6], [8, -3.6], [8, 0.4], [-6, 1], [-9, 4], [-18, 7]]); steel(c, -5, -5.6, 23, 2.8, 0.8, 1); steel(c, -8, -6, 9, 3.6, 0.8); line(c, [[-3, -4], [-1, 0.6]], INK, 2.2); ell(c, -0.8, 1, 1.4, 1.4, '#a9b2b6', INK, 0.8);
    steel(c, -8, -11.6, 13, 3.8, 1.6, 1); ell(c, 5, -9.7, 1.5, 2.4, '#9fd2ff', INK, 1); for (const x of [-6, 1]) line(c, [[x, -8], [x, -6]], INK, 1.8); ell(c, -6, 3, 2.6, 2.2, null, INK, 1.3); line(c, [[-15, 4], [-4, 6.5], [7, 0.6]], '#8a6a3c', 1.4);
  },
};
