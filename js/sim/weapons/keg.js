import { bouncer } from './lib.js';
import { wood, box, line, INK } from './paint.js';

export default {
  name: 'TNT Crate', kind: 'use', dmg: 75, r: 80, cd: 3, size: 0.85, bounce: 0.1, grip: 0.6, upright: 1, quiet: 1,
  text: 'Drop it, then run. Four seconds to a huge blast that brings down buildings.',
  step: bouncer,
  fire(sim, h, { spend, act }) {
    sim.launch(h, 'keg', { x: h.x, y: h.y, vx: h.face * 0.8, vy: -1, fuse: 240 });
    spend(); act(); sim.emit('place', { x: h.x, y: h.y });
  },
  icon(c) {
    wood(c, [[-12, -7], [12, -7], [12, 12], [-12, 12]]); for (const x of [-12, 8.6]) wood(c, [[x, -8], [x + 3.4, -8], [x + 3.4, 13], [x, 13]]); for (const y of [-1, 6]) line(c, [[-8, y], [8, y]], 'rgba(40,20,8,.6)', 1);
    box(c, -7, -1.5, 14, 8, 0.6, '#e8dcb8', INK, 1); c.fillStyle = '#a3241c'; c.font = '900 7px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TNT', 0, 2.8);
    for (const x of [-6, -1.6, 2.8]) box(c, x, -14, 4, 8, 1, '#c5392c', INK, 1.1); line(c, [[1, -14], [3, -17], [6, -19]], INK, 1.6);
  },
};
