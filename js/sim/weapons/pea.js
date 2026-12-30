import { steel, wood, poly, ell, line, INK } from './paint.js';

export default {
  name: 'Service Revolver', kind: 'aim', dmg: 17, shots: 3, loot: 5,
  text: 'Three straight shots, and you can aim again between them. Ignores wind.',
  fire(sim, h, { a, spend, act }) {
    const s = sim.s;
    sim.hitscan(h, a, 620, this.dmg, 9, 1.8, 'pea');
    s.shots++; s.locked = 'pea'; s.moved = true;
    if (s.shots >= this.shots) { s.locked = ''; spend(); act(); }
  },
  icon(c) {
    steel(c, -3, -8, 19, 4.6, 1, 1); steel(c, -1, -3.6, 13, 2.2, 0.6, 1); poly(c, [[14, -8], [15, -10.5], [16, -8]], '#2f3538', INK, 1); steel(c, -9, -8.5, 10, 9, 2); for (const y of [-6, -3.4, -0.9]) line(c, [[-7, y], [-1, y]], 'rgba(20,24,28,.7)', 1.1);
    poly(c, [[-12, -7], [-8, -8.5], [-8, 1], [-11, 1]], '#4c5458', INK, 1.2); poly(c, [[-13, -11], [-9, -8.6], [-12, -6]], '#737d82', INK, 1); wood(c, [[-14, -4], [-8, 0], [-10, 13], [-17, 12]]); ell(c, -4, 2.6, 3.6, 3, null, INK, 1.6); ell(c, -13, 13.6, 1.8, 1.8, null, '#8d959a', 1.1);
  },
};
