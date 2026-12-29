import { bouncer } from './lib.js';
import { INK, ell, box, line } from '../../draw.js';

export default {
  name: 'Popcorn Keg', kind: 'use', dmg: 75, r: 80, cd: 3, size: 0.85, bounce: 0.1, grip: 0.6, upright: 1, quiet: 1,
  text: 'Drop it, then run. Four seconds.',
  step: bouncer,
  fire(sim, h, { spend, act }) {
    sim.launch(h, 'keg', { x: h.x, y: h.y, vx: h.face * 0.8, vy: -1, fuse: 240 });
    spend(); act(); sim.emit('place', { x: h.x, y: h.y });
  },
  icon(c) { box(c, -9, -10, 18, 21, 4, '#ff4b55'); for (const x of [-5, 1]) box(c, x, -10, 3.5, 21, 0, '#fff', null); box(c, -9, -10, 18, 21, 4, null); for (const [x, y] of [[-6, -11], [0, -13], [6, -11]]) ell(c, x, y, 4, 3.6, '#fff3c4', INK, 1.1); line(c, [[2, -15], [6, -19]], INK, 1.6); },
};
