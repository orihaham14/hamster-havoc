import { len } from '../core.js';
import { bouncer } from './lib.js';
import { steel, brass, ell, line, INK } from './paint.js';

const SHARDS = 145; // how far shrapnel flies
const CUT = 8;

export default {
  name: 'Frag Grenade', core: 1, kind: 'throw', dmg: 45, r: 38, push: 1.5, speed: 12, fuse: 1, size: 0.62,
  text: 'Bounces, and throws hamsters far. Shrapnel hits everyone in the open nearby, so stay behind cover. Set the fuse from 1 to 5 seconds.',
  step: bouncer,
  hit(sim, p) {
    // Cover counts as it was before the blast.
    const y = p.y - 5;
    const cut = sim.alive().filter((o) => { const d = len(o.x - p.x, o.y - y); return !o.in && d < SHARDS && (d < 14 || sim.T.ray(p.x, y, (o.x - p.x) / d, (o.y - y) / d, d - 12) < 0); });
    sim.explode(p.x, p.y, this.r, this.dmg, p.by, this.push);
    for (const o of cut) sim.hurt(o, CUT);
    sim.emit('shards', { x: p.x, y, r: SHARDS });
  },
  icon(c) {
    const g = c.createRadialGradient(-3, -2, 1, 0, 3, 13); g.addColorStop(0, '#8f9a5c'); g.addColorStop(0.6, '#59623a'); g.addColorStop(1, '#2c3220'); ell(c, 0, 4, 9.5, 11, g, INK, 1.6);
    c.save(); c.beginPath(); c.ellipse(0, 4, 9, 10.4, 0, 0, 7); c.clip(); for (const y of [-3, 1.5, 6, 10.5]) line(c, [[-10, y], [10, y]], 'rgba(20,24,12,.75)', 1.2); for (const x of [-5, 0, 5]) line(c, [[x, -8], [x * 1.15, 4], [x, 16]], 'rgba(20,24,12,.75)', 1.2); c.restore();
    steel(c, -3.5, -12, 7, 6, 1); c.beginPath(); c.moveTo(2, -12); c.quadraticCurveTo(12, -12, 11, 4); c.strokeStyle = INK; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = '#a9b2b6'; c.lineWidth = 1.8; c.stroke();
    ell(c, -8, -11, 4, 4, null, INK, 2.4); ell(c, -8, -11, 4, 4, null, '#d8b13a', 1.1); brass(c, -1.5, -15, 3, 3.5);
  },
};
