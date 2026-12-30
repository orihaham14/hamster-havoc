import { rint } from '../core.js';
import { steel, wood, brass, ell, INK } from './paint.js';

const PELLETS = 9;
const FAN = 18; // tenths of a degree between pellets

export default {
  name: 'Trench Shotgun', kind: 'aim', dmg: 6, reach: 230, loot: 5,
  text: 'Nine pellets in a cone. Deadly up close and weak from far away. Throws whoever it hits backwards.',
  fire(sim, h, { a, dx, dy, spend, act }) {
    const got = new Map();
    for (let i = 0; i < PELLETS; i++) {
      const n = i - (PELLETS - 1) / 2; const q = sim.trace(h, a + n * FAN + rint(sim.s, -6, 6) + 3600, 300);
      sim.emit('shot', { ...q.line, w: 'shotgun', still: n !== 0 });
      if (q.hit) got.set(q.hit, (got.get(q.hit) || 0) + 1); else if (q.ground && i % 3 === 1) sim.crater(q.line.x2, q.line.y2, 8);
    }
    // All at once, so each target takes one hit.
    for (const [o, n] of got) sim.strike(o, this.dmg * n, dx * 0.8 * n, dy * 0.8 * n - 0.6 - n * 0.25);
    spend(); act();
  },
  icon(c) {
    wood(c, [[-18, 0], [-9, -4], [-5, -4], [-6, 0], [-9, 3], [-18, 8]]); steel(c, -7, -5.4, 9, 6, 1); steel(c, 1, -5.4, 17, 2.8, 0.8, 1); steel(c, 1, -2.4, 13, 2.4, 0.8, 1); wood(c, [[4, -2.8], [12, -2.8], [12, 1.4], [4, 1.4]]);
    for (const x of [5, 8.4, 11.6, 14.6]) ell(c, x, -6, 0.8, 0.7, '#14181a', null); ell(c, -4.4, 2.6, 2.8, 2.2, null, INK, 1.3); for (const x of [-3, 0.4]) brass(c, x, -10.6, 2.6, 4);
  },
};
