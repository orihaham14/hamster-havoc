import { RULES } from '../rules.js';
import { len } from '../core.js';
import { CARS } from '../vehicles/index.js';
import { steel, wood, brass, line, INK } from './paint.js';

const RANGE = 1000;
const THICK = 84; // px of ground it can go through altogether

export default {
  name: 'Anti-Tank Rifle', kind: 'aim', dmg: 36, car: 75, reach: 420, through: 1, loot: 4,
  text: 'The bullet goes through walls and through everyone in its way, a little weaker each time. Does double damage to vehicles. The kick pushes you back.',
  fire(sim, h, { dx, dy, spend, act }) {
    const s = sim.s; const x0 = h.x; const y0 = h.y - 3; let left = THICK; let d = 12; let x = x0; let y = y0; const met = new Set(); const holes = [];
    for (; d < RANGE && left > 0; d += 2) {
      x = x0 + dx * d; y = y0 + dy * d;
      if (sim.T.solid(x, y)) { left -= 2; if (left % 10 === 4) holes.push([x, y]); }
      const car = s.cars.find((c) => !c.gone && c.id !== h.in && len(c.x - x, c.y - y) < CARS[c.kind].r + 4); if (car) { met.add(car); break; }
      for (const o of s.hams) if (!o.dead && !o.in && o !== h && len(o.x - x, o.y - y) < RULES.radius + 2) met.add(o);
      for (const o of s.props) if (len(o.x - x, o.y - y) < 12) met.add(o);
    }
    sim.emit('shot', { x: x0 + dx * 18, y: y0 + dy * 18, x2: x, y2: y, w: 'atrifle' });
    for (const [a, b] of holes) sim.crater(a, b, 7);
    let force = this.dmg; // everyone it goes through takes some of it away
    for (const o of met) if (s.cars.includes(o)) sim.strike(o, this.car, 0, 0); else { sim.strike(o, Math.max(12, force), dx * 3.6, dy * 3.6 - 1.4); force -= 9; }
    spend(); act(); sim.push(h, -dx * 1.7, -0.9);
  },
  icon(c) {
    wood(c, [[-18, -2], [-9, -3], [-3, -3], [-3, 1], [-9, 3], [-18, 6]]); steel(c, -7, -5.6, 12, 5.6, 1.2); steel(c, 4, -5, 12, 3.4, 0.8, 1); steel(c, 14.6, -6.4, 3.8, 6.2, 0.8, 1); steel(c, -3, 0, 5, 7, 1, 1); brass(c, -5, -10.4, 9, 3, 1.4);
    line(c, [[-5, -4], [-7, -8]], INK, 2); for (const x of [6, 14]) { line(c, [[10, -1.6], [x, 11]], INK, 2.8); line(c, [[10, -1.6], [x, 11]], '#8d959a', 1.1); }
  },
};
