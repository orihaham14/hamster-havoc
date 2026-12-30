import { len } from '../core.js';
import { steel, bomb, poly, box, ell, line, INK } from './paint.js';

const SKY = -90;
const BOMBS = 5;
const GAP = 46; // between landing spots
const DRIFT = 1.2; // how far each bomb leans forward per tick
const FLY = 5;

// Not sim.blow: here `after` is the number of rounds before unlock.
function boom(sim, p) { p.gone = true; sim.explode(p.x, p.y, sim.weapon(p.w).r, sim.weapon(p.w).dmg, p.by); }

/** A biplane bomber, about 46 long. */
export const biplane = (c, x, y, spin) => {
  c.save(); c.translate(x, y); poly(c, [[-20, -2], [-27, -11], [-21, -11], [-13, -3]], '#8f8a5c', INK, 1.3); poly(c, [[-19, -10], [-25, -10.6], [-23, -6], [-18, -5]], '#c5392c', null);
  poly(c, [[-22, -3], [-6, -6], [12, -6], [18, -3], [18, 3], [12, 6], [-6, 5]], '#a49c68', INK, 1.6); poly(c, [[-20, -1], [18, 0], [12, 5], [-6, 4]], 'rgba(60,54,28,.4)', null); steel(c, 12, -5, 7, 10, 2);
  for (const [a, b] of [[-3, -1], [8, 10]]) line(c, [[a, -15], [b, 6]], INK, 1.4); line(c, [[-3, -15], [10, 6]], 'rgba(30,24,16,.5)', 0.6);
  for (const h of [-17, 5]) { box(c, -8, h, 22, 3.6, 1.8, '#b8ae76', INK, 1.4); line(c, [[-6, h + 1], [12, h + 1]], 'rgba(255,250,220,.5)', 0.8); }
  ell(c, -5, -7.5, 4, 3.6, '#e2a04f', INK, 1.1); ell(c, -4, -9, 4, 2.4, '#5b3a22', INK, 0.9); line(c, [[3, 9], [1, 13]], INK, 1.6); ell(c, 1, 14, 3, 3, '#2a2622', INK, 1); ell(c, 1, 14, 1.1, 1.1, '#a9b2b6', null);
  ell(c, 20, 0, 1.8, 13 * Math.abs(spin) + 1.5, 'rgba(110,76,40,.6)', INK, 0.8); c.restore();
};
export default {
  name: 'Air Strike', kind: 'target', flip: 1, stock: 2, after: 2, dmg: 26, r: 34, hideFuse: 1, button: 'Call',
  text: 'Three biplanes drop five bombs across the spot you tap. Pick which way they fly.',
  fire(sim, h, { dx, tx, ty, spend, act }) {
    const dir = dx >= 0 ? 1 : -1;
    const fall = Math.sqrt((2 * Math.max(60, ty - SKY)) / sim.gravity);
    const first = tx - dir * (GAP * (BOMBS - 1) / 2 + DRIFT * fall);
    const p = sim.launch(h, 'airstrike', { x: first - dir * 150, y: SKY, vx: dir * FLY, vy: 0, fuse: 150 });
    Object.assign(p, { bird: 1, next: first, left: BOMBS, dir });
    spend(); act();
    sim.emit('whistle', {}); sim.emit('engine', {});
  },
  step(sim, p) {
    if (--p.fuse <= 0) { if (p.bird) p.gone = true; else boom(sim, p); return; }
    if (!p.bird) {
      p.vy += sim.gravity;
      for (let i = 0; i < 4; i++) {
        p.x += p.vx / 4; p.y += p.vy / 4;
        if (sim.T.solid(p.x, p.y) || sim.near(p, 3) || sim.s.props.some((o) => len(o.x - p.x, o.y - p.y) < 13)) { boom(sim, p); return; }
      }
      return;
    }
    p.x += p.vx;
    if (p.left && (p.x - p.next) * p.dir >= 0) {
      sim.launch(sim.s.hams[p.by], 'airstrike', { x: p.next, y: p.y + 8, vx: p.dir * DRIFT, vy: 0, fuse: 600 });
      p.next += p.dir * GAP; p.left--;
      sim.emit('puff', { x: p.x, y: p.y });
    }
  },
  icon(c) { c.save(); c.scale(0.72, 0.72); biplane(c, 2, -5, 0.8); c.restore(); for (const [x, y] of [[-7, 9], [3, 14]]) { c.save(); c.translate(x, y); c.rotate(1.2); c.scale(0.45, 0.45); bomb(c); c.restore(); } },
  draw(c, p, view) {
    if (!p.bird) { c.rotate(Math.atan2(p.vy, p.vx)); c.scale(0.8, 0.8); bomb(c); return; }
    c.scale(p.vx < 0 ? -1.35 : 1.35, 1.35);
    [[0, 0], [-38, -26], [-42, 24]].forEach(([x, y], i) => biplane(c, x, y + Math.sin(view.time * 3 + i * 2) * 2, Math.sin(view.time * 60 + i)));
  },
};
