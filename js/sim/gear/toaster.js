import { INK, box, ell, poly } from '../../draw.js';

/** Throws a hamster across the map. A chosen launch lands softly; the one it does by itself after each round does not. */
export default {
  label: 'Launch',
  step(sim, g) {
    if (g.y > sim.s.water) { g.gone = true; sim.emit('splash', { x: g.x }); return; }
    if (sim.T.fits(g.x, g.y + 1, 10)) g.y += 2;
  },
  use(sim, g, h) {
    h.vx = g.dir * 7; h.vy = -10; h.ground = false; h.tumble = false; h.soft = true; h.face = g.dir;
    sim.emit('toast', { x: g.x, y: g.y });
    return true;
  },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    const on = sim.alive().filter((h) => h.ground && Math.abs(h.x - g.x) < 20 && Math.abs(h.y - g.y) < 16);
    for (const h of on) sim.push(h, g.dir * 6, -8.5);
    if (on.length) sim.emit('toast', { x: g.x, y: g.y });
    return on.length > 0;
  },
  draw(c, g, view) {
    c.scale(g.dir, 1);
    box(c, -27, -8, 54, 19, 7, '#e9eef2', INK, 2); box(c, -27, 5, 54, 6, 3, '#aebcc6'); box(c, -20, -8, 40, 5, 2, '#39444c');
    ell(c, 21, 1, 3, 3, view.time * 1.5 % 2 < 1 ? '#ff4b55' : '#ffb199');
    const b = Math.sin(view.time * 3) * 2; poly(c, [[-14, 6], [-2, 6], [-2, 9], [8, 3.5], [-2, -2], [-2, 1], [-14, 1]].map(([x, y]) => [x + b, y]), '#ffc629', INK, 1.2);
  },
};
