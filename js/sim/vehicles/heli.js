import { INK, ell, box, line, poly } from '../../draw.js';
import { plate, rivets, flag, scars } from './paint.js';

export default {
  name: 'Helicopter', get: 'Fly', weapon: 'minigun',
  r: 17, half: 28, hp: 65, fuel: 440, ammo: 3, speed: 2.7, gain: 0.07, flies: 1, seat: 0, head: [6, 2, 0.74],
  under(c, { aim }) {
    c.save(); c.translate(6, 9); c.rotate(-aim); for (const y of [-2.4, 0.4]) box(c, 4, y - 1, 21, 2.6, 0.8, '#4f585e', INK, 1.1); c.restore();
    ell(c, 7, -1, 15, 13, '#3d4830', INK, 1.4);
  },
  draw(c, { car, col, t }) {
    const up = !car.ground; const a = up ? t * 38 : car.id;
    // Tail
    plate(c, [[-6, -8], [-37, -7], [-40, -15], [-45, -15], [-43, -2], [-6, 5]], '#7f8a5a', '#525b3a'); if (col) poly(c, [[-22, -7.4], [-16, -7.6], [-16, 0.6], [-22, -0.6]], col.main, INK, 0.9);
    ell(c, -42, -9, up ? 7 : 1.4, 7, up ? 'rgba(210,215,205,.35)' : '#2a2622', up ? 'rgba(40,35,30,.4)' : INK, 1); line(c, [[-42 - Math.cos(a) * 7, -9 - Math.sin(a) * 7], [-42 + Math.cos(a) * 7, -9 + Math.sin(a) * 7]], '#2a2622', 1.5);
    // Cabin: the glass nose shows the driver
    c.beginPath(); c.moveTo(-14, -9); c.quadraticCurveTo(-8, -15, 2, -15); c.lineTo(3, -1); c.lineTo(21, 3); c.quadraticCurveTo(20, 12, 8, 13); c.lineTo(-6, 12); c.quadraticCurveTo(-15, 8, -14, -9); c.closePath();
    const g = c.createLinearGradient(0, -15, 0, 13); g.addColorStop(0, '#939e69'); g.addColorStop(1, '#4e5737'); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.7; c.stroke();
    // Seams, exhaust soot, rain streaks and scratches.
    line(c, [[-13, 3], [18, 4.6]], 'rgba(25,28,14,.45)', 0.6); line(c, [[-4, -12.6], [-5, 11.5]], 'rgba(25,28,14,.4)', 0.6); ell(c, -9, -4, 3.4, 2, 'rgba(22,16,10,.3)', null); for (const [x, y, l] of [[-10, 4, 5], [-1, -11, 6], [1, 5, 5], [8, 6, 4], [13, 6, 3]]) line(c, [[x, y], [x + 0.3, y + l]], 'rgba(26,18,10,.22)', 0.8); for (const [x, y] of [[-8, 8], [-2, -6], [6, 9], [12, 8]]) { line(c, [[x, y], [x + 3, y - 1.2]], 'rgba(235,228,200,.5)', 0.4); } rivets(c, [[-12, 5], [-8, 5.2], [0, 5.5], [5, 5.7], [10, 6], [15, 6.2]]);
    c.beginPath(); c.moveTo(3, -15); c.quadraticCurveTo(20, -14, 21, 3); c.lineTo(3, -1); c.closePath(); c.fillStyle = 'rgba(170,220,240,.26)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); line(c, [[12, -13], [13.4, 1.2]], '#3a412a', 1.3); line(c, [[6, -11], [9, -5]], 'rgba(255,255,255,.75)', 1.8);
    rivets(c, [[-10, -6], [-10, 0], [-9, 6], [-3, 9], [4, 9], [-2, -11]]); box(c, -8, -4, 8, 8, 1, '#6d7850', '#2f3520', 1);
    // Skids and rotor
    line(c, [[-6, 12], [-8, 17]], INK, 2.4); line(c, [[8, 12], [10, 17]], INK, 2.4); line(c, [[-16, 17], [17, 17], [21, 14]], INK, 3.4); line(c, [[-16, 17], [17, 17], [21, 14]], '#8d99a3', 1.5);
    box(c, -3, -21, 5, 7, 1, '#4a5258', INK, 1.3);
    if (up) { ell(c, 0, -22, 42, 3.4, 'rgba(225,228,215,.3)', 'rgba(40,35,30,.35)', 1); }
    const w = 42 * (up ? Math.cos(a) : 0.96); line(c, [[-w, -22], [w, -22]], INK, 3); line(c, [[-w, -22.4], [w, -22.4]], '#78725f', 1.3); ell(c, 0, -22, 3, 2.4, '#3a332a', INK, 1);
    scars(c, car.hp / 65, [[-9, 3], [-27, -3], [2, 6], [-6, -10]]); if (col) flag(c, -40, -15, col, t);
  },
};
