import { shell } from './lib.js';
import { steel, bomb, ell, box, poly, line, INK } from './paint.js';

const SKY = -120;
const BOMBS = 6;
const GAP = 34;
const FLY = 2.2;

const airship = (c, spin) => {
  const g = c.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, '#d9d2b8'); g.addColorStop(0.45, '#a39a7c'); g.addColorStop(1, '#544d3a');
  for (const s of [-1, 1]) poly(c, [[-62, s * 5], [-84, s * 24], [-70, s * 25], [-44, s * 12]], '#7c745a', INK, 1.8);
  ell(c, 0, 0, 82, 21, g, INK, 2); for (const y of [0.35, 0.72]) for (const s of [-1, 1]) ell(c, 0, 0, 82, 21 * y, null, 'rgba(50,42,26,.28)', 1); for (const x of [-48, -24, 0, 24, 48]) ell(c, x, 0, 3, 21 * Math.sqrt(1 - (x / 82) ** 2), null, 'rgba(50,42,26,.28)', 1);
  steel(c, -20, 21, 40, 9, 3, 1); for (const x of [-14, -5, 4, 13]) box(c, x, 23, 5, 3.4, 0.8, '#ffe9b0', INK, 0.8);
  for (const x of [-38, 30]) { steel(c, x, 19, 11, 6, 2, 1); ell(c, x - 2, 22, 1.6, 8 * Math.abs(spin) + 1, 'rgba(40,30,20,.6)', INK, 0.8); } line(c, [[-30, -12], [28, -14]], 'rgba(255,255,255,.4)', 2.4);
};
export default {
  name: 'Zeppelin Raid', kind: 'target', dmg: 24, r: 30, loot: 3, hideFuse: 1, button: 'Call',
  text: 'Tap a spot. An airship drifts over it and drops six bombs.',
  fire(sim, h, { tx, spend, act }) {
    const dir = tx >= h.x ? 1 : -1; const first = tx - (dir * GAP * (BOMBS - 1)) / 2;
    const p = sim.launch(h, 'rain', { x: first - dir * 110, y: SKY, vx: dir * FLY, vy: 0, fuse: 260 });
    Object.assign(p, { ship: 1, next: first, left: BOMBS, dir });
    spend(); act(); sim.emit('whistle', {}); sim.emit('engine', {});
  },
  step(sim, p) {
    if (!p.ship) { shell(sim, p); return; }
    p.x += p.vx; if (--p.fuse <= 0) p.gone = true;
    if (p.left && (p.x - p.next) * p.dir >= 0) { sim.launch(sim.s.hams[p.by], 'rain', { x: p.next, y: SKY + 32, vx: 0, vy: 3, fuse: 0 }); p.next += p.dir * GAP; p.left--; }
  },
  icon(c) { c.save(); c.translate(0, -6); c.scale(0.2, 0.26); airship(c, 0.7); c.restore(); for (const [x, y] of [[-8, 8], [0, 13], [8, 8]]) { c.save(); c.translate(x, y); c.rotate(1.57); c.scale(0.42, 0.42); bomb(c); c.restore(); } },
  draw(c, p, view) { if (p.ship) { c.scale(p.dir * 1.2, 1.2); airship(c, Math.sin(view.time * 50)); return; } c.rotate(Math.atan2(p.vy, p.vx)); c.scale(0.75, 0.75); bomb(c); },
};
