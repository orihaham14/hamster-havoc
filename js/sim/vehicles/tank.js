import { INK, ell, box, line } from '../../draw.js';
import { plate, rivets, mud, flag, scars } from './paint.js';

export default {
  name: 'Tank', get: 'Drive tank', weapon: 'cannon',
  r: 17, half: 31, hp: 110, fuel: 420, ammo: 4, speed: 1.35, gain: 0.05, seat: 7, crush: 1, head: [-3, -23, 0.72],
  /** The gun barrel, behind everything else. */
  under(c, { aim }) {
    c.save(); c.translate(3, -12); c.rotate(-aim);
    box(c, 6, -3.2, 27, 6.4, 1.5, '#59603f', INK, 1.5); box(c, 8, -2.2, 23, 1.6, 0.6, 'rgba(255,255,255,.25)', null); box(c, 31, -4.4, 7, 8.8, 1.5, '#474d33', INK, 1.5); c.restore();
  },
  draw(c, { car, col, t }) {
    // Turret with an open hatch, where the driver looks out.
    plate(c, [[-17, -8], [-15, -19], [-9, -22], [9, -22], [15, -17], [16, -8]], '#8b9160', '#5c6340');
    line(c, [[-12, -20.4], [8, -20.4]], 'rgba(255,255,255,.35)', 1.2); box(c, 7, -17, 7, 3, 1, '#1d1a14', '#3b4029', 1); rivets(c, [[-13, -11], [-7, -11], [-1, -11], [5, -11], [11, -11]]);
    if (col) box(c, -13, -17, 11, 4, 1, col.main, INK, 0.9);
    // Hull
    plate(c, [[-30, -7], [24, -7], [33, 1], [30, 7], [-32, 7]], '#7d8357', '#4d5236'); rivets(c, [[-26, -4], [-18, -4], [-10, -4], [-2, -4], [6, -4], [14, -4], [22, -4]]);
    box(c, -31, -11, 9, 5, 1.2, '#6a4a2c', INK, 1.1); line(c, [[-28, -9], [-25, -9]], '#a88452', 1);
    // Tracks
    const s = car.x * 0.9;
    c.beginPath(); c.moveTo(-28, 1); c.lineTo(27, 0); c.quadraticCurveTo(37, 4, 31, 11); c.quadraticCurveTo(28, 17, 21, 17); c.lineTo(-22, 17); c.quadraticCurveTo(-35, 15, -33, 6); c.quadraticCurveTo(-32, 1, -28, 1); c.closePath();
    c.fillStyle = '#2d2923'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    c.save(); c.clip(); for (let i = -7; i < 8; i++) { const x = i * 5 - (((s * car.face) % 5) + 5) % 5; box(c, x + 1, 13.4, 3.4, 4, 0.5, '#6d665a', null); } for (let i = -7; i < 8; i++) { const x = i * 5 + (((s * car.face) % 5) + 5) % 5; box(c, x + 1, 0, 3.4, 3, 0.5, '#565046', null); } c.restore();
    for (const [x, y, r] of [[-25, 8, 5], [-13, 10.5, 4.2], [-2, 10.5, 4.2], [9, 10.5, 4.2], [22, 7.5, 5.4]]) { ell(c, x, y, r, r, '#6f7450', INK, 1.2); const a = (s / r) * car.face; line(c, [[x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7], [x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7]], '#3b3f29', 1.2); ell(c, x, y, r * 0.3, r * 0.3, '#c2bb93', null); }
    mud(c, -30, 30, 15, car.id); scars(c, car.hp / 110, [[-20, -1], [12, -14], [18, 0], [-6, -15], [2, -1]]); flag(c, -26, -7, col, t);
  },
};
