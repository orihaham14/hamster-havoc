import { INK, ell, box, line, poly } from '../../draw.js';
import { plate, rivets, flag, scars } from './paint.js';

export default {
  name: 'Gunboat', get: 'Board boat', weapon: 'broadside',
  r: 14, half: 38, hp: 90, fuel: 420, ammo: 4, speed: 2.1, gain: 0.04, floats: 1, draft: 7, seat: 8, head: [-12, -20, 0.72],
  under(c, { aim }) { c.save(); c.translate(17, -9); c.rotate(-aim); for (const y of [-4, 1]) { box(c, 2, y - 1.4, 19, 3.4, 1, '#5a646b', INK, 1.3); box(c, 19, y - 2.2, 4, 5, 1, '#454e54', INK, 1.1); } c.restore(); },
  draw(c, { car, col, t, on }) {
    // Funnel with smoke, wheelhouse, gun shield
    box(c, -31, -22, 8, 16, 1.5, '#4a5258', INK, 1.5); box(c, -31, -19, 8, 4, 0, col ? col.main : '#b8342a', INK, 0.8);
    if (on) for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i / 4) % 1; c.globalAlpha = 0.4 * (1 - k); ell(c, -27 - k * 16, -25 - k * 22, 3 + k * 7, 3 + k * 6, '#5b554e', null); } c.globalAlpha = 1;
    plate(c, [[-21, -5], [-21, -13], [-2, -13], [1, -5]], '#b9c2c4', '#7f8a8e'); line(c, [[-20, -13], [-3, -13]], '#eef3f3', 1.4); line(c, [[-20, -13], [-20, -28], [0, -28]], '#3a332a', 1.4); box(c, -23, -30, 25, 3, 1, '#6a4a2c', INK, 1.1);
    plate(c, [[11, -5], [12, -14], [19, -15], [22, -5]], '#9aa5a9', '#667176'); rivets(c, [[14, -7], [19, -7], [15, -12]]);
    // Hull, dark red below the water line
    plate(c, [[-39, -6], [34, -6], [46, -11], [38, 5], [30, 11], [-32, 11], [-38, 4]], '#8b979c', '#4f5a60', 1.8);
    c.save(); poly(c, [[-39, -6], [34, -6], [46, -11], [38, 5], [30, 11], [-32, 11], [-38, 4]], null, null); c.clip(); c.fillStyle = '#6e2a20'; c.fillRect(-45, 5, 95, 9); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-45, 3.6, 95, 1.4); c.restore();
    poly(c, [[-39, -6], [34, -6], [46, -11], [38, 5], [30, 11], [-32, 11], [-38, 4]], null, INK, 1.8);
    for (const x of [-24, -10, 4, 18]) { ell(c, x, -1, 2.6, 2.6, '#20303a', '#d5dbdc', 1); ell(c, x - 0.8, -1.8, 0.8, 0.7, '#cfe8f5', null); }
    rivets(c, [[-34, -3], [-17, -3], [-3, -3], [11, -3], [26, -3], [34, -4]]); line(c, [[24, -7], [24, -12], [42, -14]], '#3a332a', 1.2);
    scars(c, car.hp / 90, [[-14, -8], [26, 0], [-30, 1], [8, 2]]); flag(c, -37, -6, col, t);
  },
};
