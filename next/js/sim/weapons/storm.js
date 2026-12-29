import { ell, box } from '../../draw.js';

export default {
  name: 'Pea Storm', kind: 'aim', dmg: 6, cd: 3,
  text: 'Ten fast peas in a spray.',
  fire(sim, h, { a, spend, act }) { sim.s.burst = { n: 10, a, by: h.id }; spend(); act(); },
  icon(c) { for (const y of [-6, -2, 2]) box(c, -2, y, 17, 4, 1, '#8d99a3'); box(c, -13, -7, 13, 14, 3, '#5a6872'); box(c, -10, 6, 5, 7, 1.5, '#7a4a22'); ell(c, -6, 0, 3, 3, '#7ed957'); },
};
