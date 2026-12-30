import { len } from '../core.js';
import { HONEY } from '../terrain.js';

/** Flies in an arc and goes off on the first thing it touches. */
export function shell(sim, p) {
  const s = sim.s; const W = sim.weapon(p.w);
  p.vy += sim.gravity;
  if (W.wind) p.vx += sim.wind * 0.0042 * (s.hams[p.by].role === 'sniper' ? 0.5 : 1);
  const n = Math.ceil(len(p.vx, p.vy) / 3) || 1;
  for (let i = 0; i < n; i++) {
    p.x += p.vx / n; p.y += p.vy / n;
    const met = sim.near(p, 3); if (met && W.direct) sim.strike(met, W.direct, 0, 0);
    if (sim.T.solid(p.x, p.y) || met || s.props.some((o) => p.age > 6 && len(o.x - p.x, o.y - p.y) < 13)) { sim.blow(p); return; }
  }
}

/** Bounces until its fuse runs out. */
export function bouncer(sim, p) {
  const { bounce = 0.5, grip = 0.82 } = sim.weapon(p.w);
  p.fuse--;
  if (!p.rest || sim.T.fits(p.x, p.y + 2, 5)) {
    p.rest = false;
    p.vy += sim.gravity;
    const c = sim.fly(p, 5, bounce, grip);
    if (c && sim.T.at(p.x - c.nx * 8, p.y - c.ny * 8) === HONEY) { p.rest = true; p.vx = p.vy = 0; }
    if (c && c.hit > 1) sim.emit('tick', { x: p.x, y: p.y });
    if (c && c.ny < -0.5 && len(p.vx, p.vy) < 0.5) { p.rest = true; p.vx = p.vy = 0; }
  }
  if (p.fuse <= 0) sim.blow(p);
}
