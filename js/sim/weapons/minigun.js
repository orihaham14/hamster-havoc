import { INK, box, tube } from '../../draw.js';

/** Fired from a helicopter. */
export default {
  name: 'Machine Gun', hidden: 1, kind: 'aim', dmg: 5, reach: 420, muzzle: 34,
  text: 'Twelve quick shots. Keep flying while it fires.',
  fire(sim, h, { a, spend, act }) { sim.s.burst = { n: 12, a, by: h.id, w: 'minigun' }; spend(); act(); },
  icon(c) { for (const y of [-7, -2, 3]) tube(c, -2, y, 17, 4, '#6b7780'); box(c, -14, -9, 14, 18, 3, '#4d5a3c', INK, 1.8); box(c, -11, 8, 9, 7, 1.5, '#c9a23c', INK, 1.4); },
};
