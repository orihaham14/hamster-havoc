import { len } from '../core.js';
import { INK, box } from '../../draw.js';

const REACH = 130;
const SIZE = 9;

/** Where the crate would sit when the player taps x,y, or null. Not right on top of an enemy. */
function spot(sim, x, y) {
  const h = sim.active;
  let up = 0;
  while (up < 24 && !sim.T.fits(x, y - up, SIZE)) up++;
  y -= up;
  if (up === 24 || len(x - h.x, y - h.y) > REACH + 20) return null;
  for (let i = 0; i < 160 && sim.T.fits(x, y + 1, SIZE); i++) y++;
  if (sim.T.fits(x, y + 1, SIZE) || y > sim.s.water - 20) return null;
  return sim.alive(1 - h.team).some((o) => len(o.x - x, o.y - y) < 34) ? null : y;
}

/** The heart from real health crates, but upside down: the giveaway. */
function heart(c) {
  c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(-18, 2, -9, 14, 0, 5); c.bezierCurveTo(9, 14, 18, 2, 0, -10);
  c.fillStyle = '#ff4b55'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
}
function crate(c) { box(c, -11, -11, 22, 20, 3, '#fff', INK, 1.8); c.save(); c.scale(0.55, 0.55); c.translate(0, -1); heart(c); c.restore(); }

export default {
  name: 'Fake Crate', kind: 'target', loot: 4, dmg: 45, r: 46, reachRing: REACH, propSize: SIZE, button: 'Place',
  text: 'Looks like a health crate, but goes bang when an enemy touches it. Look closely at the heart!',
  fits: (sim, x, y) => spot(sim, x, y) !== null,
  fire(sim, h, { tx, ty, spend, act }) {
    const y = spot(sim, tx, ty);
    if (y === null) { sim.emit('nope', {}); return; }
    sim.addProp('fakecrate', tx, y, h.team).arm = 45;
    spend(); act(); sim.emit('place', { x: tx, y });
  },
  prop(sim, p) {
    if (p.arm > 0) { p.arm--; return; }
    if (!p.trig && sim.alive(1 - p.team).some((o) => len(o.x - p.x, o.y - p.y) < 23)) p.trig = 4;
  },
  icon(c) { c.save(); c.scale(1.3, 1.3); crate(c); c.restore(); },
  drawProp(c, p, view) { c.translate(0, Math.sin(view.time * 3 + p.id) * 0.8); crate(c); },
};
