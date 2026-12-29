import { INK, box, ell, line } from '../../draw.js';

const COL = ['#ffc629', '#7ed957', '#ff7eb6', '#6fc0ff'];
/** One end of a pipe. Ends with the same `pair` are joined. Bolted in place, so digging never moves it. */
export default {
  label: 'Ride pipe',
  use(sim, g, h) {
    const o = sim.s.gear.find((q) => q.kind === 'pipe' && q.pair === g.pair && q.id !== g.id);
    if (!o || !sim.T.fits(o.x, o.y - 2, 11)) { sim.emit('nope', {}); return false; }
    sim.emit('tube', { x: h.x, y: h.y, x2: o.x, y2: o.y - 2 });
    h.x = o.x; h.y = o.y - 2; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
    return true;
  },
  draw(c, g, view) {
    const col = COL[g.pair % COL.length];
    ell(c, 0, -4, 21, 21, col, INK, 2.4); ell(c, 0, -4, 14.5, 14.5, '#2b1a14', INK, 1.5);
    c.save(); c.translate(0, -4); c.rotate(view.time * 1.6); for (let i = 0; i < 3; i++) { c.rotate(2.094); line(c, [[3, 0], [9, 4], [12, 1]], col, 2.2); } c.restore();
    box(c, -23, 9, 46, 6, 2, col, INK, 1.8);
  },
};
