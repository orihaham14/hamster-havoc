import { steel, wood, ell, line, INK } from './paint.js';

export default {
  name: 'Light Machine Gun', kind: 'aim', dmg: 6, cd: 3,
  text: 'Ten fast rounds in a spray.',
  fire(sim, h, { a, spend, act }) { sim.s.burst = { n: 10, a, by: h.id }; spend(); act(); },
  icon(c) {
    steel(c, 0, -5.5, 14, 6, 3, 1); for (const x of [3, 6, 9, 12]) ell(c, x, -2.5, 0.9, 1.4, '#14181a', null); steel(c, 13, -4, 5, 3, 0.6, 1); steel(c, -10, -6, 12, 8, 1.2);
    wood(c, [[-10, -5], [-18, -3], [-18, 5], [-10, 2]]); ell(c, -4, -8.6, 8, 3, '#4c5458', INK, 1.3); ell(c, -4, -9, 5, 1.4, '#8d959a', null); wood(c, [[-7, 2], [-3.5, 2], [-5, 9], [-8.5, 9]]);
    line(c, [[10, 1], [6, 12]], INK, 2.6); line(c, [[10, 1], [15, 12]], INK, 2.6); line(c, [[10, 1], [6, 12]], '#8d959a', 1.1); line(c, [[10, 1], [15, 12]], '#8d959a', 1.1);
  },
};
