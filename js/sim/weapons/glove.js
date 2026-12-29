import { dsin, dcos, len } from '../core.js';
import { INK, ell, box, line } from '../../draw.js';

const REACH = 170;
const OUT = 17; // px per tick

function knock(sim, p, x, y, dx, dy) {
  for (const o of sim.s.props) if (len(o.x - x, o.y - y) < 18) { o.vx = dx * 8; o.vy = dy * 8 - 3; o.ground = false; }
  for (const q of sim.s.crates) {
    if (len(q.x - x, q.y - y) >= 20) continue;
    for (let i = 0; i < 60 && sim.T.fits(q.x + Math.sign(dx), q.y - 1, 8); i++) { q.x += Math.sign(dx); q.y -= 1 / 4; }
    q.chute = false; q.vy = 0;
  }
}
const glove = (c) => { ell(c, 0, 0, 11, 10, '#e2392f', INK, 1.8); ell(c, -1, 7, 6, 4.5, '#e2392f', INK, 1.4); ell(c, 3, -4, 3.5, 2.2, '#ff8a80', null); box(c, -16, -7, 7, 14, 2, '#fff', INK, 1.6); };

export default {
  name: 'Spring Glove', kind: 'aim', dmg: 25, reach: REACH, loot: 5, hideFuse: 1, button: 'Punch',
  text: 'A boxing glove on a spring. Punches one hamster a very long way.',
  fire(sim, h, { a, spend, act }) {
    const p = sim.launch(h, 'glove', { x: h.x, y: h.y - 3, vx: 0, vy: 0, fuse: 45 });
    p.a = a; p.d = 12; p.done = false;
    spend(); act();
    sim.emit('fx', { x: h.x, y: h.y, n: 0, sfx: 'boing' });
  },
  step(sim, p) {
    const dx = dcos(p.a); const dy = -dsin(p.a);
    for (let i = 0; i < OUT && !p.done; i += 3) {
      p.d += 3;
      const x = p.x + dx * p.d; const y = p.y + dy * p.d;
      knock(sim, p, x, y, dx, dy);
      const o = sim.alive().find((h) => h.id !== p.by && len(h.x - x, h.y - y) < 20);
      if (o) {
        sim.hurt(o, this.dmg); sim.push(o, dx * 11, dy * 11 - 3);
        sim.emit('fx', { x: o.x, y: o.y, n: 14, col: ['#fff', '#ffd23f'], v: [1.5, 4], say: 'POW!', shake: 9, sfx: 'whack' });
      }
      p.done = !!o || p.d >= REACH || sim.T.solid(x, y);
    }
    if (--p.fuse <= 0) p.gone = true;
  },
  icon(c) { line(c, [[-17, 6], [-13, -4], [-10, 6], [-7, -4]], INK, 3.4); line(c, [[-17, 6], [-13, -4], [-10, 6], [-7, -4]], '#c9d3da', 1.6); c.save(); c.translate(6, 0); glove(c); c.restore(); },
  draw(c, p) {
    const q = (p.a * Math.PI) / 1800; c.rotate(-q);
    const n = 9; const pts = [...Array(n + 1)].map((_, i) => [8 + (i * Math.max(4, p.d - 20)) / n, i === 0 || i === n ? 0 : i % 2 ? -7 : 7]);
    line(c, pts, INK, 5); line(c, pts, '#dfe8ee', 2.4);
    c.translate(p.d, 0); if (Math.cos(q) < 0) c.scale(1, -1); c.scale(1.2, 1.2); glove(c);
  },
};
