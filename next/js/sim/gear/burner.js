import { INK, box, ell } from '../../draw.js';

/** Stove burner. `set` 0 and 1 take turns, swapping after every round. */
export default {
  step(sim, g) {
    if (!sim.T.solid(g.x - 12, g.y + 16) && !sim.T.solid(g.x + 12, g.y + 16)) { g.gone = true; sim.emit('tick', { x: g.x, y: g.y }); return; }
    if (!g.on) return;
    for (const x of [-26, 0, 26]) sim.scorch(g.x + x, g.y + 4);
  },
  between(sim, g) {
    const s = sim.s;
    if (s.turn % 2) return false;
    const on = (s.round + g.set) % 2 === 1;
    const lit = on && !g.on;
    g.on = on;
    if (lit) sim.emit('ignite', { x: g.x, y: g.y });
    return lit;
  },
  heat: (sim, g, h) => g.on && Math.abs(h.x - g.x) < 42 && h.y < g.y + 14 && h.y > g.y - 38,
  draw(c, g, view) {
    const s = view.sim.s; const t = view.time;
    const next = !g.on && (s.round + g.set) % 2 === 1;
    box(c, -36, 7, 72, 6, 2, g.on ? '#ff6a2a' : next && t * 2 % 2 < 1 ? '#a8432a' : '#39444c');
    ell(c, 0, 18, 5, 5, g.on ? '#ff4b2a' : next ? '#ffc629' : '#6d7a83', INK, 1.4);
    if (!g.on) return;
    for (let i = -3; i <= 3; i++) {
      const f = 25 + Math.sin(t * 13 + i * 2.1 + g.x) * 6;
      ell(c, i * 10, 7 - f / 2, 6.5, f / 2, 'rgba(60,150,255,.75)', null); ell(c, i * 10, 7 - f / 3, 3.4, f / 3.2, '#d8f4ff', null);
    }
  },
};
