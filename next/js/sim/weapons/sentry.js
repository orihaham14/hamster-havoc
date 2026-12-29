import { INK, ell, box, line, tube } from '../../draw.js';

export default {
  name: 'Sentry', kind: 'use', cd: 4,
  text: 'Builds a turret that shoots the nearest enemy after each of your turns.',
  fire(sim, h, { spend, act }) { sim.addProp('sentry', h.x, h.y - 2, h.team); spend(); act(); sim.emit('build', { x: h.x, y: h.y }); },
  icon(c) { line(c, [[-8, 13], [0, 3], [8, 13]], INK, 4); line(c, [[-8, 13], [0, 3], [8, 13]], '#8d99a3', 1.8); box(c, -9, -8, 17, 12, 4, '#ffb42e'); tube(c, 6, -5, 10, 5, '#5a6872'); ell(c, -2, -2, 2.6, 2.6, '#ff4b55'); },
};
