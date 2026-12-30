import { rnd } from '../core.js';
import { bouncer } from './lib.js';
import { steel, ell, box, line, INK } from './paint.js';
import { mini } from './bit.js';

export default {
  name: 'Cluster Bomb', kind: 'throw', dmg: 24, r: 30, speed: 12, fuse: 1, loot: 4, size: 0.75,
  text: 'Bursts into five bomblets, each with its own blast.',
  step: bouncer,
  done(sim, p) {
    const s = sim.s;
    for (let i = 0; i < 5; i++) s.shotsFlying.push({ id: s.id++, w: 'bit', x: p.x, y: p.y - 6, vx: (i - 2) * 1.5 + rnd(s) * 0.6 - 0.3, vy: -4.2 - rnd(s) * 1.4, fuse: 0, by: p.by, age: 0, dir: 1 });
  },
  icon(c) {
    for (const [x, y] of [[-6, 6], [6, 6], [0, 9]]) mini(c, x, y, 0.62); steel(c, -9, -4, 18, 9, 2, 2); for (const x of [-5, 0, 5]) line(c, [[x, -4], [x, 5]], 'rgba(20,24,12,.6)', 1);
    box(c, -9, -1, 18, 2.4, 0, '#d8b13a', null); steel(c, -6, -9, 12, 5.4, 1.5, 1); ell(c, 0, -11.5, 3.6, 3.2, null, INK, 2); ell(c, 0, -11.5, 3.6, 3.2, null, '#d8b13a', 0.9);
  },
};
