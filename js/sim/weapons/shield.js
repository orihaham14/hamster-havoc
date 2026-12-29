import { len } from '../core.js';
import { poly } from '../../draw.js';

export default {
  name: 'Shield Wall', kind: 'use', cd: 3, ring: 130,
  text: 'Halves damage to you and nearby teammates until your next turn.',
  fire(sim, h, { spend, act }) {
    for (const o of sim.alive(h.team)) if (len(o.x - h.x, o.y - h.y) < this.ring) o.shield = true;
    sim.emit('shield', { x: h.x, y: h.y, r: this.ring }); spend(); act();
  },
  icon(c) { poly(c, [[0, -13], [12, -8], [10, 6], [0, 14], [-10, 6], [-12, -8]], '#1f8fff'); poly(c, [[0, -9], [0, 10], [-7, 4], [-8, -6]], '#9fd2ff', null); },
};
