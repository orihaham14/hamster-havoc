import { len } from '../core.js';
import { steel, wood, line } from './paint.js';

export default {
  name: 'Trench Club', core: 1, kind: 'aim', dmg: 28, reach: 42, through: 1, button: 'Swing',
  text: 'A nailed club that knocks a neighbour flying.',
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
  icon(c) {
    wood(c, [[-18, -1.6], [2, -3], [14, -5], [17, -2], [17, 3], [14, 5.6], [2, 3.2], [-18, 1.8]]); for (const x of [5, 12]) steel(c, x, -5.4, 2.6, 11.2, 0.6);
    for (const [x, y, u] of [[4, -4, -4], [9.4, -5, -4.4], [15.5, -5, -4], [4, 4, 4], [9.4, 5, 4.4], [15.5, 5, 4], [17, 0, 0]]) line(c, [[x, y], [x + (u ? 0.6 : 4), y + u]], '#cfd6d9', 1.7);
    for (const x of [-16, -13.5, -11]) line(c, [[x, -2.2], [x + 1.4, 2.4]], '#d9c9a0', 1.4);
  },
};
