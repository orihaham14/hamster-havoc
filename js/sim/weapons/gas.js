import { shell } from './lib.js';
import { steel, box, ell, line, INK } from './paint.js';

/** The cloud itself lives in sim.s.gas, see `choke` in sim.js. */
export default {
  name: 'Poison Gas', kind: 'throw', speed: 12, loot: 4, dmg: 10, r: 88, size: 0.75,
  text: 'A cloud that takes 10 health at once and 10 more after each of the next three turns from everyone still inside. The wind moves it. Vehicles keep it out.',
  step: shell,
  hit(sim, p) { const g = { id: sim.s.id++, x: Math.round(p.x), y: Math.round(p.y - 10), ttl: 3, turn: sim.s.turn }; sim.s.gas.push(g); sim.emit('gas', { x: g.x, y: g.y, r: this.r }); sim.choke(g); },
  icon(c) {
    steel(c, -7, -8, 14, 22, 3.4, 2); box(c, -7, -2, 14, 6, 0, '#d8b13a', INK, 0.9); ell(c, 0, 0.6, 2.4, 2.2, '#1d1a14', null); box(c, -1.4, 1.6, 2.8, 1.8, 0.4, '#1d1a14', null); steel(c, -3, -13, 6, 5.4, 1, 1);
    line(c, [[2, -12], [9, -11], [9, -4]], INK, 2.6); line(c, [[2, -12], [9, -11], [9, -4]], '#a9b2b6', 1.2); for (const [x, y, r] of [[-7, -15, 3.4], [-12, -12, 4], [-13, -5, 3]]) ell(c, x, y, r, r, 'rgba(190,214,72,.85)', 'rgba(70,84,20,.8)', 0.9);
  },
};
