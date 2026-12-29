import { len } from '../core.js';
import { poly, line } from '../../draw.js';

export default {
  name: 'Carrot Bat', core: 1, kind: 'aim', dmg: 25, reach: 42, through: 1, button: 'Swing',
  text: 'Knocks a neighbour flying.',
  fire(sim, h, { dx, dy, act }) {
    for (const o of sim.alive()) {
      const ox = o.x - h.x; const oy = o.y - h.y; const d = len(ox, oy);
      if (o === h || d > 44 || (d > 1 && (ox * dx + oy * dy) / d < 0.35)) continue;
      sim.hurt(o, this.dmg, h);
      sim.push(o, dx * 7.5, dy * 7.5 - 2.2);
      sim.emit('whack', { x: o.x, y: o.y });
    }
    for (const o of sim.s.props) if (len(o.x - h.x, o.y - h.y) < 44) { o.vx = dx * 7; o.vy = dy * 7 - 2; o.ground = false; }
    sim.emit('swing', { id: h.id }); act();
  },
  icon(c) { poly(c, [[-13, 1], [-3, -4], [13, -6], [15, 0], [12, 6], [-3, 4]], '#ff8a2a'); line(c, [[2, -5], [4, -1]], '#c75d10', 1.4); line(c, [[8, 5], [7, 1]], '#c75d10', 1.4); line(c, [[-12, 1], [-17, -4]], '#4fa03a', 3); line(c, [[-12, 1], [-18, 2]], '#4fa03a', 3); },
};
