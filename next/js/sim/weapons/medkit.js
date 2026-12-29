import { INK, box, line } from '../../draw.js';

export default {
  name: 'Snack Pack', kind: 'use', loot: 4,
  text: 'Heals this hamster by 40.',
  fire(sim, h, { spend, act }) { sim.healHam(h, 40); spend(); act(); },
  icon(c) { box(c, -12, -8, 24, 17, 4, '#fff'); box(c, -2.5, -5, 5, 11, 1, '#ff4b55', null); box(c, -5.5, -2, 11, 5, 1, '#ff4b55', null); line(c, [[-5, -8], [-5, -12], [5, -12], [5, -8]], INK, 2); },
};
