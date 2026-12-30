import { rint } from '../core.js';
import { shell } from './lib.js';
import { steel, brass, box, ell, line, poly, INK } from './paint.js';

const SHELLS = 9;
const EVERY = 15;
const WIDE = 145;
const SKY = -90;
const LEAN = 3.4;
const DROP = 6;

export default {
  name: 'Artillery Barrage', kind: 'target', stock: 1, after: 3, dmg: 22, r: 38, hideFuse: 1, button: 'Fire!',
  text: 'A red flare marks the spot, and the big guns behind your lines pound the whole area with nine shells.',
  fire(sim, h, { tx, ty, spend, act }) {
    // The shells come in from the side of whoever called them.
    const dir = tx >= h.x ? 1 : -1; const y = Math.min(ty, sim.s.water - 12); const g = sim.gravity;
    const fall = Math.ceil((Math.sqrt(DROP * DROP + 2 * g * Math.max(60, y - SKY)) - DROP) / g);
    const p = sim.launch(h, 'artillery', { x: tx, y, vx: 0, vy: 0, fuse: 40 + SHELLS * EVERY + fall });
    Object.assign(p, { flare: 1, left: SHELLS, dir, fall });
    spend(); act(); sim.emit('whistle', {});
  },
  step(sim, p) {
    const s = sim.s;
    if (!p.flare) { shell(sim, p); return; }
    if (--p.fuse <= 0) { p.gone = true; return; }
    if (p.age < 40 || !p.left || p.age % EVERY) return;
    p.left--; const x = p.x + rint(s, -WIDE, WIDE) - p.dir * LEAN * p.fall;
    const q = sim.launch(s.hams[p.by], 'artillery', { x, y: SKY, vx: p.dir * LEAN, vy: DROP, fuse: 0 });
    // The flare stays last in the list, which is what the camera looks at.
    s.shotsFlying.pop(); s.shotsFlying.splice(s.shotsFlying.indexOf(p), 0, q);
    if (p.left % 2 === 0) sim.emit('incoming', {});
  },
  icon(c) {
    c.save(); c.translate(1, -2); c.rotate(-0.55); steel(c, -9, -2.6, 25, 5.2, 1.4, 2); steel(c, 14, -3.6, 4, 7.2, 1, 1); steel(c, -13, -4, 10, 8, 1.6); c.restore(); poly(c, [[-4, 2], [-18, 12], [-14, 13], [1, 6]], '#59603f', INK, 1.3);
    ell(c, 0, 7, 7.6, 7.6, '#5b3a22', INK, 1.8); ell(c, 0, 7, 5.2, 5.2, '#8a7a55', INK, 1); for (let i = 0; i < 4; i++) { const a = i * 0.785; line(c, [[-Math.cos(a) * 5, 7 - Math.sin(a) * 5], [Math.cos(a) * 5, 7 + Math.sin(a) * 5]], '#3a2616', 1.3); } ell(c, 0, 7, 1.7, 1.7, '#d8b13a', INK, 0.8);
  },
  draw(c, p, view) {
    if (!p.flare) { c.rotate(Math.atan2(p.vy, p.vx)); poly(c, [[-9, -4], [4, -4], [12, 0], [4, 4], [-9, 4]], '#4c5458', INK, 1.4); brass(c, -9, -4.4, 3.4, 8.8); return; }
    box(c, -2, -6, 4, 9, 1, '#a3241c', INK, 1); ell(c, 0, -8, 4 + Math.sin(view.time * 30), 5, '#ff5d3b', null); ell(c, 0, -8, 2, 2.6, '#fff0c0', null);
    if (Math.random() < 0.5) view.puff(1, p.x, p.y - 12, { v: [0.1, 0.4], up: 1.4, r: [4, 8], t: [40, 80], col: ['rgba(200,40,30,.6)'], grow: 0.15 });
  },
};
