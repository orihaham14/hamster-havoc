import { ell, box, tube } from '../../draw.js';

export default {
  name: 'Pea Shooter', kind: 'aim', dmg: 24, shots: 2, loot: 5,
  text: 'Two straight shots. Ignores wind.',
  fire(sim, h, { a, spend, act }) {
    const s = sim.s;
    sim.hitscan(h, a, 620, this.dmg, 14, 3.2);
    s.shots++; s.locked = 'pea'; s.moved = true;
    if (s.shots >= this.shots) { s.locked = ''; spend(); act(); }
  },
  icon(c) { tube(c, -12, -4, 26, 6, '#7ed957'); box(c, -13, -5, 9, 9, 3, '#4f9c35'); for (const x of [-1, 5, 11]) ell(c, x, -1, 2.2, 2.2, '#d3ff9d', null); },
};
