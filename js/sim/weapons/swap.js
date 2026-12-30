import { len } from '../core.js';
import { RULES } from '../rules.js';
import { INK, ell, box, line } from '../../draw.js';

/** The living hamster nearest the tapped spot, other than the one blowing. */
function nearest(sim, x, y) {
  let best = null; let bd = 120;
  for (const o of sim.alive()) { const d = len(o.x - x, o.y - y); if (o !== sim.active && d < bd) { bd = d; best = o; } }
  return best;
}
function land(sim, h, x, y) {
  if (h.in) sim.eject(h);
  for (let i = 0; i < 16 && !sim.T.fits(x, y, RULES.radius); i++) y--;
  h.x = x; h.y = y; h.vx = h.vy = 0; h.slide = 0; h.ground = false; h.tumble = false; h.soft = true;
}

export default {
  name: 'Swap Whistle', kind: 'target', stock: 2, after: 1, button: 'Tweet!',
  text: 'Tap any hamster, friend or foe, to swap places with it.',
  fits: (sim, x, y) => !!nearest(sim, x, y),
  fire(sim, h, { tx, ty, spend, act }) {
    const o = nearest(sim, tx, ty);
    if (!o) { sim.emit('nope', {}); return; }
    const x = h.x; const y = h.y;
    land(sim, h, o.x, o.y); land(sim, o, x, y);
    for (const q of [h, o]) sim.emit('fx', { x: q.x, y: q.y, n: 24, col: ['#d9b3ff', '#fff', '#ffd23f', '#9be8ff'], v: [1, 3.5], r: [3, 8], say: 'Poof!' });
    sim.emit('whistle', {});
    spend(); act();
  },
  icon(c) {
    box(c, -3, -7, 18, 8, 2, '#ffd23f'); ell(c, -5, 2, 10, 10, '#ffd23f'); ell(c, -5, 2, 3.6, 3.6, '#5a3b22'); box(c, 4, -7, 4, 3, 0, '#5a3b22', null);
    line(c, [[-14, -8], [-6, -15], [2, -13]], '#b06bff', 2.4); line(c, [[-2, -17], [2, -13], [-3, -10]], '#b06bff', 2.4);
  },
};
