import { steel, ell, line, stencil } from './paint.js';

export default {
  name: 'Land Mine', kind: 'use', dmg: 42, r: 46, loot: 4,
  text: 'Buried in the mud. Goes off when any hamster comes close.',
  fire(sim, h, { spend, act }) { sim.addProp('trap', h.x + h.face * 6, h.y, h.team); spend(); act(); sim.emit('place', { x: h.x, y: h.y }); },
  icon(c) {
    steel(c, -13, 1, 26, 8, 3, 2); steel(c, -8, -2.6, 16, 4.4, 1.6, 1); steel(c, -2.5, -6, 5, 4, 1); for (const [a, b] of [[-1, -10], [-4, -9], [4, -9]]) line(c, [[a * 0.4, -5.6], [a, b]], '#cfd6d9', 1.3);
    for (const x of [-10, 10]) ell(c, x, 5, 1.1, 1.1, '#23271a', null); stencil(c, -5, 5.6, 10);
  },
};
