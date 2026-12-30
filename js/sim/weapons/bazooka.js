import { shell } from './lib.js';
import { steel, wood, bomb, stencil, box, INK } from './paint.js';

export default {
  name: 'Rocket Launcher', core: 1, kind: 'throw', dmg: 44, r: 50, direct: 10, speed: 14, wind: 1,
  text: 'Digs a big hole and hits 10 harder if the rocket strikes someone directly. Bends with the wind.',
  step: shell,
  icon(c) {
    steel(c, -17, -5, 33, 7.5, 2, 2); steel(c, 13, -6.4, 4, 10.4, 1, 1); steel(c, -18, -6, 4, 9.6, 1.5, 1); wood(c, [[-7, 2], [2, 2], [2, 5], [-6, 5]]);
    wood(c, [[-4, 4], [0, 4], [-1, 12], [-5, 12]]); steel(c, 4, 2, 3, 6, 1, 1); box(c, -1, -9.5, 8, 4, 1, '#3a4043', INK, 1.1); stencil(c, -11, -1.4, 8);
  },
  draw(c, p, view) {
    c.rotate(Math.atan2(p.vy, p.vx)); c.scale(0.8, 0.8); bomb(c);
    if (Math.random() < 0.7) view.puff(1, p.x, p.y, { v: [0, 0.4], r: [2, 5], t: [16, 34], col: ['rgba(255,255,255,.7)'], grow: 0.1 });
  },
};
