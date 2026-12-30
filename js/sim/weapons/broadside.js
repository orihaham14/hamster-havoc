import { dsin, dcos } from '../core.js';
import { shell } from './lib.js';
import { INK, ell } from '../../draw.js';

/** Fired from a gunboat: three shells in a fan. */
export default {
  name: 'Broadside', hidden: 1, kind: 'throw', dmg: 26, r: 36, speed: 15, muzzle: 34, wind: 1,
  text: 'Three shells at once. They spread out, so they dig a wide trench.',
  fire(sim, h, { a, p, spend, act }) {
    const v = (this.speed * (sim.map.throw || 1) * p) / 100;
    for (const d of [-55, 0, 55]) {
      const dx = dcos(a + d); const dy = -dsin(a + d); const x = h.x + dx * this.muzzle; const y = h.y - 3 + dy * this.muzzle; const free = sim.T.fits(x, y, 3);
      sim.launch(h, 'broadside', { x: free ? x : h.x, y: free ? y : h.y - 3, vx: dx * v, vy: dy * v, fuse: 0 });
    }
    spend(); act();
    sim.emit('throw', { w: 'broadside', x: h.x, y: h.y });
    sim.emit('fx', { x: h.x + dcos(a) * this.muzzle, y: h.y - dsin(a) * this.muzzle, n: 12, col: ['#fff', '#d8d0c4', '#ffd23f'], v: [0.8, 3], r: [3, 8], shake: 5, sfx: 'thud' });
  },
  step: shell,
  icon(c) { for (const [x, y] of [[-8, 6], [8, 6], [0, -7]]) { ell(c, x, y, 7, 7, '#4a5258', INK, 1.8); ell(c, x - 2, y - 2.4, 2, 1.6, '#c9d3da', null); } },
  draw(c) { ell(c, 0, 0, 5, 5, '#4a5258', INK, 1.4); ell(c, -1.4, -1.6, 1.4, 1.1, '#c9d3da', null); },
};
