import { standing } from '../js/sim/maps.js';
import { HONEY } from '../js/sim/terrain.js';

/** Walks, jumps and rides everywhere from hamster 0. Returns the standing spots it can never get to, without digging or items. */
export function unreached(sim) {
  const s = sim.s; const h = s.hams[0]; const CELL = 14;
  for (const o of s.hams) if (o !== h) o.dead = true;
  s.active = 0; s.team = h.team; s.props = []; s.crates = []; s.cars = []; s.phase = 'play';
  for (const g of s.gear) g.on = false;
  const key = (x, y) => `${Math.round(x / CELL)},${Math.round(y / CELL)}`;
  const seen = new Set([key(h.x, h.y)]); const todo = [[h.x, h.y]];
  const note = () => { const k = key(h.x, h.y); if (h.ground && !h.dead && !seen.has(k)) { seen.add(k); todo.push([h.x, h.y]); } };
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [m, jump, late] of [[-1], [1], [-1, 1], [1, 1], [-1, 1, 1], [1, 1, 1], [0, 2]]) {
      Object.assign(h, { x, y, vx: 0, vy: 0, ground: true, tumble: false, dead: false, soft: false, hp: 100 }); s.phase = 'play'; s.rides = 9;
      const slow = sim.under(h) === HONEY; s.inp.m = late ? 0 : m;
      if (jump === 1) sim.jump(h); else if (jump === 2) sim.command(['u']);
      s.inp.m = m;
      for (let t = 0; t < (jump ? 260 : slow ? 40 : 24) && !h.dead; t++) { sim.stepHam(h); s.phase = 'play'; if (h.ground) { note(); if (jump) break; } }
    }
  }
  return standing(sim.T, s.water).filter(([x, y]) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (seen.has(key(x + i * CELL, y + j * CELL))) return false; return true; });
}
