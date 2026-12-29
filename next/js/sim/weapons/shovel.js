import { INK, poly, line } from '../../draw.js';

export default {
  name: 'Shovel', core: 1, kind: 'aim', free: 1, reach: 42, through: 1, button: 'Dig',
  text: 'Digs toward your aim. Does not use your action.',
  ready: (sim, h) => sim.s.digs > 0 && h.ground,
  fire(sim, h, { dx, dy }) {
    sim.s.moved = true; sim.s.digs--;
    sim.crater(h.x + dx * 13, h.y - 2 + dy * 13, 17);
    sim.emit('dig', { x: h.x + dx * 18, y: h.y + dy * 18 });
  },
  icon(c) { line(c, [[-15, 0], [4, 0]], INK, 5); line(c, [[-15, 0], [4, 0]], '#b87a3e', 2.6); poly(c, [[3, -6], [12, -6], [17, 0], [12, 6], [3, 6]], '#c9d3da'); line(c, [[-15, -4], [-15, 4]], INK, 3); },
};
