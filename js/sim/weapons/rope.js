import { INK, ell } from '../../draw.js';

export default {
  name: 'Vine Rope', kind: 'aim', cd: 1, free: 1, reach: 340, button: 'Grab',
  text: 'Swing across the map, up to three grabs. Does not use your action.',
  ready: (sim) => sim.s.grabs > 0,
  fire(sim, h, { dx, dy }) {
    const s = sim.s;
    const d = sim.T.ray(h.x, h.y, dx, dy, 340);
    s.grabs--; s.moved = true;
    sim.emit('rope', { hit: d >= 0 });
    if (d < 24) return;
    s.rope = { x: h.x + dx * d, y: h.y + dy * d, len: d };
    h.ground = false; h.tumble = false;
  },
  icon(c) { c.beginPath(); c.moveTo(-14, 11); c.bezierCurveTo(-4, 13, -9, -3, 2, -2); c.bezierCurveTo(10, -1, 6, -9, 12, -11); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#5fa845'; c.lineWidth = 2.6; c.stroke(); ell(c, -4, 2, 5, 2.4, '#8fdc62', INK, 1.1, -0.7); ell(c, 8, -1, 5, 2.4, '#8fdc62', INK, 1.1, 0.6); },
};
