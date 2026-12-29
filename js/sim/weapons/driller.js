import { INK, box, ell, poly, line } from '../../draw.js';

const DEPTH = 230; // pixels of ground it can chew through
const BITE = 14;

// Not sim.blow: here `after` is the number of rounds before unlock.
function boom(sim, p) { p.gone = true; sim.explode(p.x, p.y, sim.weapon(p.w).r, sim.weapon(p.w).dmg, p.by); }

const cob = (c) => {
  poly(c, [[-9, 4], [0, 19], [9, 4]], '#c3ced6', INK, 1.6);
  for (const y of [8, 12]) line(c, [[-6 + (y - 8), y], [6 - (y - 8), y + 2]], '#6d7a85', 1.6);
  ell(c, 0, -5, 10, 13, '#ffd23f', INK, 1.8);
  for (const y of [-12, -7, -2, 3]) for (const x of [-4.5, 0, 4.5]) ell(c, x, y, 1.8, 1.8, '#fff0a0', '#c99a12', 0.8);
  for (const s of [-1, 1]) poly(c, [[s * 4, 7], [s * 15, -9], [s * 12, 5], [s * 6, 10]], '#5fa845', INK, 1.4);
};
export default {
  name: 'Bunker Buster', kind: 'target', stock: 2, after: 3, dmg: 60, r: 78, hideFuse: 1,
  text: 'A giant steel corn cob drills deep into the ground before it goes BOOM. Nowhere to hide!',
  fire(sim, h, { tx, spend, act }) {
    const p = sim.launch(h, 'driller', { x: tx, y: -90, vx: 0, vy: 4, fuse: 900 });
    Object.assign(p, { dug: 0, wait: 0 });
    spend(); act();
    sim.emit('whistle', {});
  },
  step(sim, p) {
    if (--p.fuse <= 0) { boom(sim, p); return; }
    if (p.wait > 0) {
      p.wait--; p.y += BITE / 6;
      if (sim.near(p, 8)) boom(sim, p);
      return;
    }
    p.vy = Math.min(9, p.vy + sim.gravity);
    for (let left = p.vy; left > 0; left -= 3) {
      if (sim.near(p, 8)) { boom(sim, p); return; }
      if (sim.T.solid(p.x, p.y + 12)) {
        if (p.dug >= DEPTH) { boom(sim, p); return; }
        sim.crater(p.x, p.y + 12, BITE + 2);
        // Something that cannot be dug (a moving part) sets it off.
        if (sim.T.solid(p.x, p.y + 12)) { boom(sim, p); return; }
        p.dug += BITE; p.wait = 6; p.vy = 3;
        sim.emit('fx', { x: p.x, y: p.y + 14, n: 6, col: ['#ffd23f', '#d9a35c', '#fff'], shake: 3, sfx: 'dig' });
        return;
      }
      // Drilled out the far side: stop there once the drill is spent.
      if (p.dug >= DEPTH) { boom(sim, p); return; }
      p.y += Math.min(3, left);
    }
  },
  icon(c) { cob(c); },
  draw(c, p, view) {
    if (p.wait) c.translate(Math.sin(view.time * 90) * 2, 0);
    c.scale(1.6, 1.6); cob(c);
    if (!p.dug) box(c, -1.5, -30, 3, 9, 1, 'rgba(255,255,255,.7)', null);
  },
};
