import { poly, box, tube } from '../../draw.js';

export default {
  name: 'Long Rifle', kind: 'aim', dmg: 45, cd: 3, reach: 460,
  text: 'One precise shot. Ignores wind.',
  fire(sim, h, { a, spend, act }) { sim.hitscan(h, a, 1900, this.dmg, 9, 3.4); spend(); act(); },
  icon(c) { tube(c, -4, -3, 21, 4, '#5a6872'); poly(c, [[-16, -2], [-3, -4], [-1, 3], [-15, 8]], '#9a5f30'); box(c, -3, -9, 11, 4, 2, '#39444c'); },
};
