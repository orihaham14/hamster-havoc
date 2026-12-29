import { poly, box, line } from '../../draw.js';

export default {
  name: 'Drill', kind: 'aim', cd: 2, free: 1, reach: 186, through: 1, button: 'Drill',
  text: 'Bores a long tunnel and carries you through it. Does not use your action.',
  ready: () => true,
  fire(sim, h, { dx, dy, spend }) { sim.s.drill = { n: 62, dx, dy }; sim.s.moved = true; spend(); sim.emit('drill', {}); },
  icon(c) { box(c, -14, -7, 13, 14, 3, '#ffb42e'); poly(c, [[-1, -8], [16, 0], [-1, 8]], '#c9d3da'); line(c, [[3, -6], [2, 6]], '#7f8d97', 1.6); line(c, [[8, -3.5], [7, 4]], '#7f8d97', 1.6); },
};
