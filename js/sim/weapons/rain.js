import { shell } from './lib.js';
import { ell, box, acorn } from '../../draw.js';

export default {
  name: 'Acorn Rain', kind: 'target', dmg: 24, r: 30, loot: 3, size: 0.8, face: 'grenade',
  text: 'Tap a spot. Six acorns fall from the sky.',
  step: shell,
  fire(sim, h, { tx, spend, act }) {
    const s = sim.s;
    for (let i = 0; i < 6; i++) s.shotsFlying.push({ id: s.id++, w: 'rain', x: tx + (i - 2.5) * 34, y: -40 - i * 46, vx: 0, vy: 3, fuse: 0, by: h.id, age: 0, dir: 1 });
    spend(); act(); sim.emit('whistle', {});
  },
  icon(c) { ell(c, -5, -7, 7, 5, '#fff'); ell(c, 5, -7, 8, 6, '#fff'); box(c, -10, -8, 20, 5, 2.5, '#fff', null); acorn(c, -7, 6, 0.55); acorn(c, 1, 10, 0.55); acorn(c, 9, 5, 0.55); },
};
