import { dsin, dcos, len } from '../core.js';
import { RULES } from '../rules.js';
import { drag } from './magnet.js';
import { INK, ell, box, line, poly } from '../../draw.js';

const REACH = 260;
const SUCK = 120; // ticks
const HOLD = 25;

export default {
  name: 'Vacuum Cleaner', kind: 'aim', dmg: 20, reach: REACH, through: 1, loot: 3, rare: 4, hideFuse: 1, button: 'Vroom',
  text: 'Sucks in enemies, crates and fire for two seconds, then blows it all away.',
  fire(sim, h, { a, spend, act }) {
    const p = sim.launch(h, 'vacuum', { x: h.x, y: h.y - 3, vx: 0, vy: 0, fuse: SUCK + HOLD });
    p.a = a;
    spend(); act(); sim.emit('drill', {});
  },
  step(sim, p) {
    const h = sim.s.hams[p.by];
    if (h.dead || --p.fuse <= 0) { p.gone = true; return; }
    p.x = h.x; p.y = h.y - 3;
    const dx = dcos(p.a); const dy = -dsin(p.a);
    /** Distance to o if it is within `max` and roughly in front, else 0. */
    const ahead = (o, max, cos) => { const d = len(o.x - p.x, o.y - p.y); return d < max && (o.x - p.x) * dx + (o.y - p.y) * dy > d * cos ? d : 0; };
    if (p.fuse >= HOLD) {
      if (p.fuse === 80) sim.emit('drill', {});
      for (const o of sim.alive(1 - h.team)) {
        if (!(ahead(o, REACH, 0.84) > 36)) continue;
        const side = o.x > h.x ? -1 : 1;
        if (o.ground) sim.walk(o, RULES.radius, side * 0.9, 5); else o.vx += side * 0.07;
      }
      for (const q of sim.s.crates) if (ahead(q, REACH, 0.84)) drag(sim, q, h.x, h.y - RULES.radius, 3);
      for (const o of sim.s.props) if ((o.kind === 'trap' || o.kind === 'fakecrate') && ahead(o, REACH, 0.84) > 62) drag(sim, o, h.x, h.y - 4, 2.5);
      for (const f of sim.s.flames) if (ahead(f, REACH, 0.84)) f.gone = true;
    } else if (p.fuse === HOLD - 1) {
      for (const o of sim.alive()) if (o !== h && ahead(o, 120, 0.5)) { sim.hurt(o, this.dmg); sim.push(o, dx * 10, dy * 10 - 3.5); }
      for (const o of sim.s.props) if (ahead(o, 120, 0.5)) { o.vx = dx * 7; o.vy = dy * 7 - 3; o.ground = false; }
      sim.emit('fx', { x: h.x + dx * 46, y: h.y + dy * 46, n: 30, col: ['#fff', '#d8d0c4', '#b9aea0'], v: [2, 6], r: [5, 11], say: 'PFOOOF!', shake: 10, sfx: 'thud' });
    }
  },
  icon(c) {
    line(c, [[-6, 2], [1, -9], [8, -2]], INK, 6); line(c, [[-6, 2], [1, -9], [8, -2]], '#8d99a3', 3);
    ell(c, -7, 4, 10, 8.5, '#b06bff'); ell(c, -10, 1, 3, 2, '#e3c9ff', null); ell(c, -10, 12, 3.6, 3.6, '#5a6872');
    poly(c, [[6, -5], [17, -1], [15, 9], [5, 2]], '#ffd23f');
  },
  draw(c, p, view) {
    const q = (p.a * Math.PI) / 1800; const out = p.fuse < HOLD;
    c.rotate(-q); if (Math.cos(q) < 0) c.scale(1, -1);
    for (let i = 0; i < 14; i++) {
      const k = (view.time * (out ? 4 : 1.8) + i * 0.173) % 1; const d = 34 + (out ? k : 1 - k) * (out ? 110 : REACH - 34);
      const y = (((i * 7) % 11) / 5 - 1) * d * 0.5;
      line(c, [[d, y], [d + 14, y * (1 + 14 / d)]], out ? '#fff' : 'rgba(255,255,255,.85)', out ? 5 : 3);
    }
    const hose = [[-18, 6], [-8, -6], [6, 8], [18, 0]];
    line(c, hose, INK, 9); line(c, hose, '#8d99a3', 5.5);
    poly(c, [[16, -5], [34, -12], [34, 12], [16, 5]], '#ffd23f', INK, 1.8); box(c, 33, -13, 5, 26, 2, '#5a6872');
    ell(c, -22, 8, 11, 9, '#b06bff', INK, 1.8); ell(c, -25, 5, 3.5, 2.2, '#e3c9ff', null);
  },
};
