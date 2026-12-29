import { ell, poly, box, line } from '../../draw.js';

export default {
  name: 'Mouse Trap', kind: 'use', dmg: 42, r: 46, loot: 4,
  text: 'A mine. Goes off when any hamster comes close.',
  fire(sim, h, { spend, act }) { sim.addProp('trap', h.x + h.face * 6, h.y, h.team); spend(); act(); sim.emit('place', { x: h.x, y: h.y }); },
  icon(c) { box(c, -14, 3, 28, 6, 2, '#c58b4c'); line(c, [[-10, 3], [-10, -5], [2, -5], [2, 3]], '#8d99a3', 2.4); poly(c, [[5, 3], [13, 3], [9, -5]], '#ffd23f'); ell(c, 9.5, 0.5, 1, 1, '#c99a12', null); },
};
