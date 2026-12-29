import { INK, ell, box, line } from '../../draw.js';

export default {
  name: 'Plank', kind: 'target', loot: 4, button: 'Build', reachRing: 190,
  text: 'Tap nearby to build a bridge or a wall.',
  fire(sim, h, { a, tx, ty, spend, act }) {
    const s = sim.s;
    const ang = Math.round(a / 450) * 450 % 1800;
    if (!sim.plankOk(tx, ty, ang)) { sim.emit('nope', {}); return; }
    const free = h.role === 'engineer' && s.planks > 0;
    sim.change(['p', tx, ty, ang]);
    sim.emit('plank', { x: tx, y: ty, ang });
    spend(); s.moved = true;
    if (!free) act();
  },
  icon(c) { c.save(); c.rotate(-0.25); box(c, -16, -4, 32, 8, 1.5, '#d49a56'); line(c, [[-11, -1], [6, -1]], '#a56d31', 1); line(c, [[-3, 2], [12, 2]], '#a56d31', 1); ell(c, -13, 0, 1, 1, INK, null); ell(c, 13, 0, 1, 1, INK, null); c.restore(); },
};
