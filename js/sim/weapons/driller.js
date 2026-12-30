import { steel, box, poly, line, INK } from './paint.js';

const DEPTH = 230; // pixels of ground it can chew through
const BITE = 14;

// Not sim.blow: here `after` is the number of rounds before unlock.
function boom(sim, p) { p.gone = true; sim.explode(p.x, p.y, sim.weapon(p.w).r, sim.weapon(p.w).dmg, p.by); }

const buster = (c) => {
  for (const s of [-1, 1]) poly(c, [[s * 3, -8], [s * 11, -18], [s * 11, -9], [s * 6, -3]], '#4c5458', INK, 1.3);
  const g = c.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#59623a'); g.addColorStop(0.35, '#a3a878'); g.addColorStop(1, '#30351f');
  c.beginPath(); c.moveTo(-4, -15); c.lineTo(4, -15); c.quadraticCurveTo(9, -8, 8, 6); c.lineTo(-8, 6); c.quadraticCurveTo(-9, -8, -4, -15); c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
  box(c, -8.4, -3, 16.8, 2.6, 0, '#d8b13a', null); box(c, -8.4, 1, 16.8, 1.6, 0, '#c5392c', null); steel(c, -9, 5, 18, 3.4, 1);
  poly(c, [[-8, 8.4], [0, 20], [8, 8.4]], '#a9b2b6', INK, 1.5); for (const y of [10.5, 13.6]) line(c, [[-6.6 + (y - 10) * 0.7, y], [6.6 - (y - 10) * 0.7, y + 2]], '#4c5458', 1.4);
};
export default {
  name: 'Bunker Buster', kind: 'target', stock: 2, after: 3, dmg: 60, r: 78, hideFuse: 1,
  text: 'A heavy steel bomb that drills deep into the ground before it goes off. No bunker is safe.',
  fire(sim, h, { tx, spend, act }) {
    const p = sim.launch(h, 'driller', { x: tx, y: -90, vx: 0, vy: 4, fuse: 900 });
    Object.assign(p, { dug: 0, wait: 0 });
    spend(); act();
    sim.emit('whistle', {});
  },
  step(sim, p) {
    if (--p.fuse <= 0) { boom(sim, p); return; }
    if (p.wait > 0) {
      p.wait--; p.y += BITE / 6;
      if (sim.near(p, 8)) boom(sim, p);
      return;
    }
    p.vy = Math.min(9, p.vy + sim.gravity);
    for (let left = p.vy; left > 0; left -= 3) {
      if (sim.near(p, 8)) { boom(sim, p); return; }
      if (sim.T.solid(p.x, p.y + 12)) {
        if (p.dug >= DEPTH) { boom(sim, p); return; }
        sim.crater(p.x, p.y + 12, BITE + 2);
        // Something that cannot be dug (a moving part) sets it off.
        if (sim.T.solid(p.x, p.y + 12)) { boom(sim, p); return; }
        p.dug += BITE; p.wait = 6; p.vy = 3;
        sim.emit('fx', { x: p.x, y: p.y + 14, n: 6, col: ['#ffd23f', '#d9a35c', '#fff'], shake: 3, sfx: 'dig' });
        return;
      }
      // Drilled out the far side: stop there once the drill is spent.
      if (p.dug >= DEPTH) { boom(sim, p); return; }
      p.y += Math.min(3, left);
    }
  },
  icon(c) { c.save(); c.scale(0.92, 0.92); buster(c); c.restore(); },
  draw(c, p, view) { if (p.wait) c.translate(Math.sin(view.time * 90) * 2, 0); c.scale(1.6, 1.6); buster(c); },
};
