import { INK, box, poly } from '../../draw.js';

/** A car's boost. Hitting an enemy with the car is its attack. */
export default {
  name: 'Nitro', hidden: 1, kind: 'use', free: 1, button: 'Boost',
  text: 'A burst of speed. Drive into enemies to send them flying: the faster, the harder.',
  ready: (sim, h, car) => !!car && car.ammo > 0 && !car.nitro && car.fuel > 0,
  fire(sim, h, { spend }) {
    const car = sim.carOf(h); car.nitro = 75; car.face = h.face; spend(); sim.s.moved = true;
    sim.emit('fx', { x: car.x - car.face * 30, y: car.y + 4, n: 14, col: ['#ffd23f', '#ff8a2a', '#fff'], v: [1, 4], r: [3, 8], sfx: 'throw' });
  },
  icon(c) { box(c, -8, -10, 16, 24, 5, '#2f86d6', INK, 1.8); box(c, -4, -15, 8, 5, 1.5, '#c9d3da', INK, 1.4); poly(c, [[2, -6], [-5, 3], [-1, 3], [-3, 10], [5, 1], [1, 1]], '#ffd23f', INK, 1.1); },
};
