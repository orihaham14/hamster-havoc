import { len } from '../core.js';
import { bouncer } from './lib.js';
import { INK, ell, box, line } from '../../draw.js';

const REACH = 130;
const SIZE = 8;

/** Where it would stand when the player taps x,y, or null. */
function spot(sim, x, y) {
  let up = 0;
  while (up < 24 && !sim.T.fits(x, y - up, SIZE)) up++;
  y -= up;
  if (up === 24 || len(x - sim.active.x, y - sim.active.y) > REACH + 20) return null;
  for (let i = 0; i < 160 && sim.T.fits(x, y + 1, SIZE); i++) y++;
  return sim.T.fits(x, y + 1, SIZE) || y > sim.s.water - 20 ? null : y;
}

export default {
  name: 'Trampoline', kind: 'target', loot: 4, free: 1, reachRing: REACH, propSize: SIZE, button: 'Place',
  text: 'Put it down nearby. Any hamster that drops or walks onto it goes flying. Stays all match.',
  ready: (sim, h) => h.ground && sim.s.trampTurn !== sim.s.turn,
  fits: (sim, x, y) => spot(sim, x, y) !== null,
  fire(sim, h, { tx, ty, spend }) {
    const y = spot(sim, tx, ty);
    if (y === null) { sim.emit('nope', {}); return; }
    sim.addProp('trampoline', tx, y, h.team);
    sim.s.trampTurn = sim.s.turn; sim.s.moved = true;
    spend(); sim.emit('build', { x: tx, y });
  },
  prop(sim, p) {
    const s = sim.s;
    p.trig = 0; p.hp = 1; // nothing blows it up
    for (const h of sim.alive()) {
      if (Math.abs(h.x - p.x) > 20 || h.y > p.y + 6 || h.y + Math.max(h.vy, 0) < p.y - 14) continue;
      const steering = h.id === s.active && (s.phase === 'play' || s.phase === 'retreat');
      if (h.ground ? !(steering && s.inp.m) : h.vy < 0.6) continue;
      if (h.boing >= 6) continue;
      if (h.ground) h.vx = s.inp.m * 1.5;
      // Nobody is steering: after two bounces, hop off to one side.
      if (!steering && h.boing >= 2) { h.vx = (h.x === p.x ? h.face : h.x > p.x ? 1 : -1) * (h.boing % 2 ? -2.2 : 2.2); h.vy = -4; } else h.vy = -10;
      h.boing++; h.ground = false; h.tumble = false; h.soft = true; h.slide = 0;
      p.hit = s.tick;
      sim.emit('boing', { x: h.x, y: h.y });
    }
    for (const q of s.shotsFlying) {
      if (sim.weapon(q.w).step !== bouncer || q.vy < 1 || Math.abs(q.x - p.x) > 20 || Math.abs(q.y - p.y + 4) > 10) continue;
      q.vy = -Math.max(6, q.vy); p.hit = s.tick; sim.emit('boing', { x: q.x, y: q.y });
    }
  },
  icon(c) { for (const x of [-13, 13]) line(c, [[x, -1], [x * 1.15, 11]], INK, 3.4); line(c, [[-5, 2], [-7, 10]], INK, 2.4); line(c, [[5, 2], [7, 10]], INK, 2.4); ell(c, 0, -1, 17, 6, '#1f8fff', INK, 1.6); ell(c, 0, -2, 11, 3.4, '#3b2b4a', '#fff', 1); line(c, [[-5, -10], [0, -15], [5, -10]], '#ff5d3b', 2.6); },
  drawProp(c, p, view) {
    const t = p.hit ? view.sim.s.tick - p.hit : 99; const sag = t < 24 ? Math.sin(t * 0.8) * 6 * (1 - t / 24) : 0;
    for (const x of [-19, -7, 7, 19]) line(c, [[x * 0.9, -1], [x, SIZE + 1]], INK, 4);
    ell(c, 0, -2, 23, 7, '#1f8fff', INK, 1.8); ell(c, 0, -3 + sag, 16, 4, '#3b2b4a', '#fff', 1.2);
    for (const x of [-19, 19]) box(c, x - 3, -5, 6, 5, 2, '#ffd23f', INK, 1);
  },
};
