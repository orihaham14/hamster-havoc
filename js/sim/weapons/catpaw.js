import { len } from '../core.js';
import { INK, ell, box, poly } from '../../draw.js';

const LAND = 30; // ticks until the paw strikes
const END = 75;
const REACH = 120;

/** Palm at 0,0 with the toes pointing to +x; `arm` is how long the furry leg is. */
const paw = (c, arm) => {
  box(c, -34, -arm, 66, arm, 30, '#f59b3a', INK, 4);
  for (let y = -70; y > -arm + 30; y -= 60) poly(c, [[-33, y], [4, y - 8], [-33, y - 20]], '#d9741f', null);
  const toes = [[30, -34], [50, -10], [50, 18], [30, 40]];
  for (const [x, y] of toes) poly(c, [[x + 12, y - 8], [x + 40, y + 2], [x + 10, y + 8]], '#fffdf2', INK, 3);
  ell(c, 0, 0, 50, 46, '#ffb155', INK, 4);
  for (const [x, y] of toes) { ell(c, x, y, 19, 17, '#ffb155', INK, 4); ell(c, x + 3, y, 10, 9, '#ff7eb6', INK, 2); }
  ell(c, -5, 3, 24, 21, '#ff7eb6', INK, 2.5); ell(c, -12, -5, 7, 5, '#ffb8d6', null);
};
export default {
  name: 'Cat Paw', kind: 'target', flip: 1, stock: 1, after: 4, dmg: 35, hideFuse: 1, button: 'Swipe!',
  text: 'A HUGE kitty paw drops from the sky and swats everyone nearby off their feet. Pick which way.',
  fire(sim, h, { dx, tx, ty, spend, act }) {
    const p = sim.launch(h, 'catpaw', { x: tx, y: Math.min(ty, sim.s.water - 12), vx: 0, vy: 0, fuse: END });
    p.dir = dx >= 0 ? 1 : -1;
    spend(); act();
    sim.emit('whistle', {});
  },
  step(sim, p) {
    if (--p.fuse <= 0) p.gone = true;
    if (p.age !== LAND) return;
    sim.emit('fx', { x: p.x, y: p.y, n: 24, col: ['#fff', '#ffb155', '#d9a35c'], v: [1, 5], say: 'SWIPE!', shake: 16, sfx: 'whack' });
    for (let x = p.x - 100; x <= p.x + 100; x += 20) {
      const d = sim.T.ray(x, p.y - 60, 0, 1, 130);
      if (d > 0) sim.crater(x, p.y - 66 + d, 13);
    }
    for (const q of sim.s.props) if (len(q.x - p.x, q.y - p.y) < REACH) { q.vx += p.dir * 6; q.vy -= 4; q.ground = false; }
    for (const h of sim.alive()) {
      if (len(h.x - p.x, h.y - p.y) >= REACH) continue;
      sim.hurt(h, this.dmg);
      sim.push(h, p.dir * 6, -4);
    }
  },
  icon(c) { c.save(); c.rotate(1.57); c.scale(0.21, 0.21); c.translate(-10, 0); paw(c, 0.1); c.restore(); },
  draw(c, p) {
    // Down from above, across, and back up.
    const t = p.age; const down = Math.min(1, t / LAND); const swipe = Math.min(1, Math.max(0, (t - LAND) / 14)); const up = Math.max(0, (t - 56) / (END - 56));
    c.scale(p.dir, 1);
    c.translate(-90 + swipe * 170, -40 - (1 - down * down) * 600 - up * up * 700);
    if (t < LAND) ell(c, 0, (1 - down * down) * 600 + 40, 30 + down * 60, 8 + down * 6, 'rgba(43,26,20,.25)', null);
    c.rotate(0.45 - swipe * 0.9);
    paw(c, 900);
  },
};
