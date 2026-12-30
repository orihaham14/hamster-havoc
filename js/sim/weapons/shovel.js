import { steel, wood, poly, line, INK } from './paint.js';

export default {
  name: 'Trench Shovel', core: 1, kind: 'aim', free: 1, reach: 42, through: 1, button: 'Dig',
  text: 'Digs toward your aim. Does not use your action.',
  ready: (sim, h) => sim.s.digs > 0 && h.ground,
  fire(sim, h, { dx, dy }) {
    sim.s.moved = true; sim.s.digs--;
    sim.crater(h.x + dx * 13, h.y - 2 + dy * 13, 17);
    sim.emit('dig', { x: h.x + dx * 18, y: h.y + dy * 18 });
  },
  icon(c) {
    wood(c, [[-15, -1.7], [3, -1.7], [3, 1.7], [-15, 1.7]]); wood(c, [[-17.5, -5], [-14.5, -5], [-14.5, 5], [-17.5, 5]]); steel(c, 0, -2.4, 6, 4.8, 0.8, 1);
    const g = c.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#c4ccd0'); g.addColorStop(0.5, '#7d878c'); g.addColorStop(1, '#3a4246'); poly(c, [[5, -7], [12, -6.6], [18, 0], [12, 6.6], [5, 7]], g, INK, 1.5);
    line(c, [[6, 0], [14, 0]], 'rgba(20,24,28,.5)', 1.2); line(c, [[12.4, -5.4], [16.8, -0.4]], '#f2f6f7', 1); poly(c, [[14, 4], [18, 0], [15.5, -2.4], [13, 1]], 'rgba(96,66,38,.75)', null);
  },
};
