import { steel, brass, ell, line, INK } from './paint.js';

export default {
  name: 'Machine Gun Nest', kind: 'use', cd: 4,
  text: 'Sandbags and a gun that shoots the nearest enemy after each of your turns.',
  fire(sim, h, { spend, act }) { sim.addProp('sentry', h.x, h.y - 2, h.team); spend(); act(); sim.emit('build', { x: h.x, y: h.y }); },
  icon(c) {
    for (const [x, y] of [[-10, 12], [0, 12], [9, 12], [-5, 8], [5, 8]]) { ell(c, x, y, 6, 3, '#b59a6a', INK, 1.1); line(c, [[x - 3, y - 0.6], [x + 2.4, y - 0.8]], 'rgba(80,58,30,.6)', 0.8); }
    line(c, [[-3, 0], [-6, 8]], INK, 3); line(c, [[-1, 0], [5, 8]], INK, 3); steel(c, -2, -7, 15, 6.4, 3, 1); for (const x of [1, 4, 7, 10]) line(c, [[x, -6], [x, -1.6]], 'rgba(200,210,214,.35)', 0.8); steel(c, 12, -5, 5.4, 2.8, 0.6, 1); steel(c, -12, -8, 11, 9, 1.4); brass(c, -10, 1, 7, 4); line(c, [[-12, -4], [-16, -5]], INK, 2);
  },
};
