import { dsin, dcos, rint } from '../core.js';
import { shell } from './lib.js';
import { steel, bomb, box, line, INK } from './paint.js';

export default {
  name: 'Trench Mortar', kind: 'throw', dmg: 20, r: 34, speed: 14, wind: 1, loot: 5, every: 16,
  text: 'Three bombs, one after the other, that land close together. Aim high to drop them behind walls and into trenches.',
  fire(sim, h, { a, p, spend, act }) { sim.s.burst = { n: 3, a, p, x: h.x, y: h.y, by: h.id, w: 'mortar' }; spend(); act(); },
  spray(sim, h, b, calm) {
    const { s } = sim; const a = b.a + (calm ? 0 : rint(s, -14, 14)) + 3600; const v = (this.speed * (sim.map.throw || 1) * b.p * (calm ? 100 : rint(s, 98, 102))) / 10000;
    const dx = dcos(a); const dy = -dsin(a); const x = b.x + dx * 16; const y = b.y - 3 + dy * 16; const open = sim.T.fits(x, y, 3);
    sim.launch(h, 'mortar', { x: open ? x : b.x, y: open ? y : b.y - 3, vx: dx * v, vy: dy * v, fuse: 0 }); sim.emit('throw', { w: 'mortar', x, y });
  },
  step: shell,
  icon(c) {
    steel(c, -15, -4.4, 29, 8.8, 2, 2); steel(c, 12, -5.6, 4, 11.2, 1, 1); steel(c, -18, -6, 4, 12, 1.4, 1); steel(c, -2, -5.4, 4, 10.8, 0.8, 1);
    for (const x of [-5, 8]) { line(c, [[0, 5], [x, 15]], INK, 3); line(c, [[0, 5], [x, 15]], '#8d959a', 1.3); } box(c, -11, -2, 6, 2, 0.6, 'rgba(240,232,205,.7)', null);
  },
  draw(c, p) { c.rotate(Math.atan2(p.vy, p.vx)); c.scale(0.68, 0.68); bomb(c, 1, '#c5392c'); },
};
