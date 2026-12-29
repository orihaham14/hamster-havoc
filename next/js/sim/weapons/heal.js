import { len } from '../core.js';
import { ell, box } from '../../draw.js';

export default {
  name: 'Healing Cloud', kind: 'use', cd: 3, ring: 150,
  text: 'Heals you and nearby teammates by 35.',
  fire(sim, h, { spend, act }) {
    for (const o of sim.alive(h.team)) if (len(o.x - h.x, o.y - h.y) < this.ring) sim.healHam(o, 35);
    sim.emit('cloud', { x: h.x, y: h.y, r: this.ring }); spend(); act();
  },
  icon(c) { for (const [x, y, r] of [[-7, 2, 7], [7, 2, 7], [0, -4, 8]]) ell(c, x, y, r, r, '#bff5cf'); box(c, -8, 0, 16, 8, 3, '#bff5cf', null); box(c, -2, -7, 4, 12, 1, '#17a65b', null); box(c, -6, -3, 12, 4, 1, '#17a65b', null); },
};
