import { INK, ell, box, line } from '../../draw.js';
import { plate, rivets, wheel, mud, flag, scars } from './paint.js';

export default {
  name: 'Car', get: 'Drive car', weapon: 'nitro',
  r: 14, half: 27, hp: 60, fuel: 330, ammo: 2, reload: 1, speed: 3.3, boost: 5.6, gain: 0.07, ram: 5.2, seat: 5, head: [-5, -13, 0.74],
  under(c) {
    // Far side of the cabin, and the wheel in the driver's paws.
    plate(c, [[-20, -4], [-19, -13], [-15, -14], [-14, -4]], '#6b5c3a', '#4a3f28'); line(c, [[8, -4], [4, -13]], INK, 2); ell(c, 4.5, -11.5, 1.8, 4.6, null, '#1d1712', 2, 0.35);
  },
  draw(c, { car, col, t, on }) {
    const turn = car.x / 7 * car.face;
    // Spare wheel, body, bonnet with a radiator
    wheel(c, -23, -5, 6, 0.4, '#7a6c48');
    plate(c, [[-21, -6], [2, -6], [5, -9], [22, -7], [26, -3], [26, 6], [-22, 6]], '#a08c5c', '#66573a');
    line(c, [[6, -8], [21, -6.2]], 'rgba(255,255,255,.4)', 1.2); for (const x of [10, 13, 16, 19]) line(c, [[x, -4], [x, 2]], '#4a3f28', 1.1);
    box(c, 23.5, -6, 4, 11, 1.2, '#c9a23c', INK, 1.2); line(c, [[5, -9], [9, -18]], '#3a332a', 1.8); line(c, [[6.6, -10.5], [9.6, -17]], 'rgba(200,235,250,.8)', 2);
    box(c, -9, -5, 11, 10, 1.4, col ? col.main : '#8a784c', INK, 1.2); line(c, [[-1, -1], [1, -1]], '#eee2b8', 1.2); rivets(c, [[-19, -3], [-19, 3], [-12, -3], [-12, 3], [4, 3], [21, 3]]);
    ell(c, 25, -8, 3.2, 3.2, on ? '#fff3b0' : '#d8d2bd', INK, 1.2); box(c, -24, 5, 50, 3, 1, '#3a332a', INK, 1);
    // Mudguards and wheels
    for (const x of [-15, 17]) { c.beginPath(); c.arc(x, 7, 9.6, Math.PI, 0); c.strokeStyle = INK; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = '#7d6d47'; c.lineWidth = 2.4; c.stroke(); wheel(c, x, 7, 7.2, turn); }
    mud(c, -24, 24, 7, car.id); scars(c, car.hp / 60, [[-15, 0], [14, -4], [7, 3], [-5, 2]]); flag(c, -20, -6, col, t);
  },
};
