import { len } from '../core.js';
import { INK, ell, poly, line } from '../../draw.js';

const SKY = -90;
const BOMBS = 5;
const GAP = 46; // between landing spots
const DRIFT = 1.2; // how far each seed leans forward per tick
const FLY = 5;

// Not sim.blow: here `after` is the number of rounds before unlock.
function boom(sim, p) { p.gone = true; sim.explode(p.x, p.y, sim.weapon(p.w).r, sim.weapon(p.w).dmg, p.by); }

const pigeon = (c, x, y, flap) => {
  ell(c, x, y, 13, 8, '#9aa7b8', INK, 1.6);
  poly(c, [[x - 11, y - 1], [x - 20, y - 6], [x - 19, y + 3]], '#77849a');
  ell(c, x + 11, y - 6, 6, 6, '#b9c4d2', INK, 1.6); ell(c, x + 13, y - 7, 1.5, 1.5, INK, null);
  poly(c, [[x + 16, y - 6], [x + 23, y - 3], [x + 16, y - 2]], '#ffb42e', INK, 1.1);
  poly(c, [[x - 7, y - 2], [x + 6, y - 2], [x - 6, y - 2 - 16 * flap]], '#d5e3ee');
  line(c, [[x + 6, y - 2], [x + 9, y + 1]], '#2fae7a', 3);
};
export default {
  name: 'Pigeon Air Strike', kind: 'target', flip: 1, stock: 2, after: 2, dmg: 26, r: 34, hideFuse: 1, button: 'Call',
  text: 'A pigeon squadron drops five seed bombs across the spot you tap. Pick which way they fly.',
  fire(sim, h, { dx, tx, ty, spend, act }) {
    const dir = dx >= 0 ? 1 : -1;
    const fall = Math.sqrt((2 * Math.max(60, ty - SKY)) / sim.gravity);
    const first = tx - dir * (GAP * (BOMBS - 1) / 2 + DRIFT * fall);
    const p = sim.launch(h, 'airstrike', { x: first - dir * 150, y: SKY, vx: dir * FLY, vy: 0, fuse: 150 });
    Object.assign(p, { bird: 1, next: first, left: BOMBS, dir });
    spend(); act();
    sim.emit('whistle', {});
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
  icon(c) { pigeon(c, -1, 0, 0.8); ell(c, -2, 13, 4, 5, '#c58b4c', INK, 1.4); line(c, [[-2, 8], [1, 6]], INK, 1.6); },
  draw(c, p, view) {
    if (!p.bird) { ell(c, 0, 0, 6, 8, '#c58b4c', INK, 1.6, -0.15 * p.vx); line(c, [[-1, -8], [1, -13]], '#3f9424', 2.4); ell(c, -2, -2, 1.5, 3, '#eab36a', null); return; }
    c.scale(p.vx < 0 ? -1.3 : 1.3, 1.3);
    [[0, 0], [-30, -20], [-32, 20]].forEach(([x, y], i) => pigeon(c, x, y, Math.sin(view.time * 16 + i * 2)));
  },
};
