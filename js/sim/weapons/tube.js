import { RULES } from '../rules.js';
import { ell, box, line } from '../../draw.js';

export default {
  name: 'Tunnel Tube', kind: 'target', loot: 3, button: 'Go',
  text: 'Tap any open spot to travel there.',
  fits: (sim, x, y) => sim.T.fits(x, y, RULES.radius) && y <= sim.s.water - 20,
  fire(sim, h, { tx, ty, spend, act }) {
    if (!this.fits(sim, tx, ty)) { sim.emit('nope', {}); return; }
    sim.emit('tube', { x: h.x, y: h.y, x2: tx, y2: ty });
    h.x = tx; h.y = ty; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
    spend(); act();
  },
  icon(c) { box(c, -14, -7, 28, 14, 6, '#ffd23f'); ell(c, 11, 0, 4, 7, '#5a3b22'); ell(c, -4, -3, 7, 1.6, '#fff3b0', null); line(c, [[-6, -7], [-6, 7]], 'rgba(43,26,20,.4)', 1.4); },
};
