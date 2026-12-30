// Vehicles: hamsters climb in on their turn, drive, and use the vehicle's own weapon.
// A vehicle takes the damage for whoever sits in it, and throws them out when it blows up.
import { clamp, len, rnd } from '../core.js';
import { RULES } from '../rules.js';
import { ICE, WOOD, FOAM } from '../terrain.js';
import tank from './tank.js';
import car from './car.js';
import boat from './boat.js';
import heli from './heli.js';

/**
 * What a vehicle file holds:
 *   name, get        shown to the player, and the label of the button to climb in
 *   r, half          collision radius, and half its length
 *   hp, fuel, ammo   fuel is ticks of driving per turn; ammo is for the whole match, unless `reload` refills it each turn
 *   speed, gain      top speed and how fast it gets there
 *   weapon           id of a hidden weapon in js/sim/weapons/
 *   seat             how far above its middle the hamster's position is
 *   floats, flies    a boat, a helicopter
 *   ram              damage per speed when it drives into an enemy
 *   crush            pushes through planks, foam and building walls (ground 23 to 27)
 *   head             where the driver's head is drawn, as [x, y, scale]
 *   draw(c, q, view) facing right, middle at 0,0. q = { car, aim, on, col }. under(c, q, view) is painted behind the driver
 */
export const CARS = { tank, car, boat, heli };
const R = RULES.radius;

export const carOf = (sim, h) => (h.in ? sim.s.cars.find((c) => c.id === h.in) : null);

/** The vehicle the active hamster could climb into. */
export function boardable(sim) {
  const s = sim.s; const h = sim.active;
  if ((s.phase !== 'play' && s.phase !== 'retreat') || !h || h.dead || h.in || !h.ground || s.locked || s.pilot || s.ride || s.rope || s.drill || s.burst) return null;
  let best = null; let bd = 1e9;
  for (const c of s.cars) {
    const K = CARS[c.kind]; const dx = Math.abs(c.x - h.x); const dy = Math.abs(c.y - h.y); const d = len(dx, dy);
    if (c.by < 0 && !c.gone && d < bd && (K.floats ? d < 130 : dx < K.half + 12 && dy < 34)) { best = c; bd = d; }
  }
  return best;
}
export function enter(sim, h, c) {
  const s = sim.s;
  c.by = h.id; h.in = c.id; c.face = h.face; s.moved = true; s.power = 0; h.slide = h.vx = h.vy = 0; h.tumble = h.soft = false;
  s.weapon = CARS[c.kind].weapon; sit(c, h); if (h.role === 'engineer') repair(sim, c);
  sim.emit('board', { x: c.x, y: c.y });
}
function repair(sim, c) { const n = Math.min(15, CARS[c.kind].hp - c.hp); if (n > 0) { c.hp += n; sim.emit('heal', { x: c.x, y: c.y, n }); } }
/** Takes a hamster out of its vehicle, without any hop. */
export function eject(sim, h) {
  const c = carOf(sim, h); h.in = 0; if (!c) return;
  c.by = -1; h.y = c.y - 2; h.x = c.x; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
  if (h.id === sim.s.active) { sim.s.weapon = 'bazooka'; sim.s.power = 0; }
}
export function leave(sim, h) {
  const c = carOf(sim, h); if (!c) return;
  eject(sim, h);
  // Out of a boat the hop is high enough to reach the shore.
  h.vy = CARS[c.kind].floats ? -6.2 : -3.4; h.vx = clamp((sim.s.inp.m || 0) * 1.8 + (c.ground ? 0 : c.vx * 0.5), -4, 4);
  sim.emit('jump', { x: h.x, y: h.y });
}
/** Damage to a vehicle. */
export function hitCar(sim, c, dmg) {
  dmg = Math.round(dmg); if (dmg <= 0 || c.gone) return;
  c.hp = Math.max(0, c.hp - dmg);
  sim.emit('dent', { x: c.x, y: c.y, n: dmg });
  if (c.hp <= 0) wreck(sim, c);
}
function wreck(sim, c) {
  const h = sim.s.hams[c.by]; c.gone = true;
  if (h) { eject(sim, h); h.vy = -5; h.tumble = true; }
  sim.emit('wreck', { x: c.x, y: c.y });
  sim.explode(c.x, c.y, 44, 28, -1);
}
function sink(sim, c) {
  const h = sim.s.hams[c.by]; c.gone = true; sim.emit('splash', { x: c.x });
  if (h) { eject(sim, h); sim.kill(h, true); }
}
/** Called at the start of a turn. */
export function refuel(sim) {
  const s = sim.s;
  for (const c of s.cars) { const K = CARS[c.kind]; c.fuel = K.fuel; c.nitro = 0; c.hits = []; if (K.reload) c.ammo = K.ammo; }
  for (const h of sim.alive(s.team)) if (h.in && h.role === 'engineer') repair(sim, carOf(sim, h));
}
function sit(c, h) { h.x = c.x; h.y = c.y - CARS[c.kind].seat; h.vx = h.vy = 0; h.ground = true; h.tumble = false; }
export const busy = (c) => !c.ground || Math.abs(c.v) > 0.05;

/** Can it roll by dx? Its nose and tail must clear whatever is ahead, too. */
function roll(sim, c, K, dx) {
  const x = c.x + (dx > 0 ? K.half : -K.half) + dx;
  if (sim.T.solid(x, c.y - K.r + 3) || sim.T.solid(x, c.y - K.r / 2)) return false;
  return sim.walk(c, K.r, dx, 4);
}

export function stepCar(sim, c) {
  const s = sim.s; const T = sim.T; const K = CARS[c.kind]; const h = s.hams[c.by];
  const mine = !!h && h.id === s.active && !s.pilot && (s.phase === 'play' || s.phase === 'retreat');
  const go = mine && c.fuel > 0; const m = go ? s.inp.m || (c.nitro ? c.face : 0) : 0; const v = go ? s.inp.v : 0;
  if (m && !(s.burst && K.flies)) { c.face = m; h.face = m; } else if (mine) c.face = h.face;
  if (K.floats) boatStep(sim, c, K, m); else if (K.flies) heliStep(sim, c, K, m, v, go); else roadStep(sim, c, K, m);
  if (m && !K.flies) c.fuel--;
  if (c.nitro > 0) { c.nitro--; if (c.nitro % 5 === 0) sim.emit('fx', { x: c.x - c.face * K.half, y: c.y + 4, n: 3, col: ['#ffd23f', '#ff8a2a', '#fff'], v: [0.5, 2], r: [3, 6], life: [10, 22] }); }
  if (c.y > s.water + 4 && (!K.floats || !T.fits(c.x, c.y - 2, K.r))) { sink(sim, c); return; }
  if (h && h.in === c.id) sit(c, h);
  if (mine && K.ram) ram(sim, c, K, h);
}
function roadStep(sim, c, K, m) {
  const T = sim.T;
  if (c.ground && T.fits(c.x, c.y + 1, K.r) && T.fits(c.x, c.y + 2, K.r)) { c.ground = false; c.vx = c.v; c.vy = 0; }
  if (!c.ground) { fall(sim, c, K); return; }
  const top = c.nitro ? K.boost : K.speed; const ice = sim.under(c, K.r) === ICE;
  if (m) c.v = clamp(c.v + m * K.gain * (c.nitro ? 3 : 1) * (ice ? 0.4 : 1), -top, top); else c.v = Math.abs(c.v) < 0.08 ? 0 : c.v * (ice ? 0.985 : 0.9);
  const n = Math.ceil(Math.abs(c.v) / 1.5);
  for (let i = 0; i < n && c.ground; i++) if (!roll(sim, c, K, c.v / n)) { c.v = 0; if (m && K.crush) crush(sim, c, K, m); break; }
  if (!c.ground) { c.vx = c.v; c.vy = 0.5; }
}
/** A tank pushes through planks, foam and the walls of buildings. */
function crush(sim, c, K, m) {
  if (sim.s.tick % 10) return;
  for (let e = K.half + 4; e > 4; e -= 6) for (let d = -K.r; d < K.r; d += 6) {
    const x = c.x + m * e; const v = sim.T.at(x, c.y + d); if (v !== WOOD && v !== FOAM && (v < 23 || v > 27)) continue;
    // Its lowest point is the bottom of the tracks, so the floor stays whole.
    sim.crater(x + m * 4, c.y + K.r - 24, 24); sim.emit('thud', { x, y: c.y }); return;
  }
}
/** Flying through the air without wanting to. */
function fall(sim, c, K) {
  const s = sim.s;
  if (K.floats && c.y >= s.water - K.draft - 1) { c.y = s.water - K.draft; if (c.vy > 3) sim.emit('splash', { x: c.x }); c.vy = 0; c.v = clamp(c.vx, -K.speed, K.speed); c.vx = 0; c.ground = true; return; }
  c.vy = Math.min(12, c.vy + sim.gravity);
  const hit = sim.fly(c, K.r, 0.15, 0.9); if (!hit) return;
  if (hit.ny < -0.3 && hit.hit > 7) { hitCar(sim, c, (hit.hit - 7) * 7 + 4); sim.emit('thud', { x: c.x, y: c.y }); if (c.gone) return; }
  if (sim.slip(c, K.r) || hit.ny < -0.45) { c.ground = true; c.v = clamp(c.vx, -K.speed, K.speed); c.vx = c.vy = 0; c.jam = null; }
}
function boatStep(sim, c, K, m) {
  const s = sim.s; const T = sim.T; const line = s.water - K.draft; const afloat = c.y > line - 3;
  if (c.ground && !afloat && T.fits(c.x, c.y + 1, K.r) && T.fits(c.x, c.y + 2, K.r)) { c.ground = false; c.vx = c.v; c.vy = 0; }
  if (!c.ground) { fall(sim, c, K); return; }
  // Out of the water it can only shuffle, just enough to slide back in.
  const top = afloat ? K.speed : 0.5;
  c.v = m ? clamp(c.v + m * K.gain, -top, top) : Math.abs(c.v) < 0.05 ? 0 : c.v * 0.97;
  if (!afloat) { if (c.v && !roll(sim, c, K, c.v)) c.v = 0; return; }
  if (c.v) { const x = c.x + c.v; if (T.fits(x, c.y, K.r) && !T.solid(x + (c.v > 0 ? K.half : -K.half), c.y)) c.x = x; else c.v = 0; }
  const dy = clamp(line - c.y, -4, 1.5); if (dy && T.fits(c.x, c.y + dy, K.r)) c.y += dy;
}
function heliStep(sim, c, K, m, v, go) {
  const T = sim.T; const s = sim.s;
  if (c.ground) {
    c.v = 0;
    if (v > 0) { c.ground = false; c.vy = -0.6; c.vx = 0; } else if (T.fits(c.x, c.y + 1, K.r) && T.fits(c.x, c.y + 2, K.r)) { c.ground = false; c.vx = 0; c.vy = 0.5; } else return;
  }
  if (go) c.fuel--;
  const down = go ? -v * 2.5 : s.phase === 'settle' ? 3.6 : 1.8;
  c.vx += clamp(m * K.speed - c.vx, -K.gain, K.gain); c.vy += clamp(down - c.vy, -0.12, 0.12);
  const hit = sim.fly(c, K.r, 0, 0.95);
  if (c.y < -150) { c.y = -150; c.vy = Math.max(0, c.vy); }
  c.x = clamp(c.x, 20, T.w - 20);
  if (!hit) return;
  const rest = !go && sim.slip(c, K.r);
  if (rest || (hit.ny < -0.45 && v <= 0 && c.vy > -0.3)) { c.ground = true; c.vx = c.vy = 0; c.jam = null; }
}
/** Running into enemies: the first hit uses up the turn's attack, and the rest of the ride may hit more. */
function ram(sim, c, K, h) {
  const s = sim.s; const vx = c.ground ? c.v : c.vx; const sp = c.ground ? Math.abs(vx) : len(vx, c.vy);
  if (sp < 1.6 || (s.acted && s.rammed !== c.id)) return;
  for (const o of sim.alive(1 - h.team)) {
    if (c.hits.includes(o.id) || Math.abs(o.x - c.x) > K.half + (o.in ? 20 : R - 4) || Math.abs(o.y - c.y) > K.r + R - 2) continue;
    c.hits.push(o.id);
    sim.emit('fx', { x: o.x, y: o.y, n: 12, col: ['#fff', '#ffd23f'], v: [1, 4], say: 'BONK!', shake: 6, sfx: 'whack' });
    sim.push(o, vx * 1.7, -4.2); sim.hurt(o, 8 + sp * K.ram);
    if (!s.acted) { s.acted = true; s.rammed = c.id; s.phase = 'retreat'; s.timer = RULES.retreat; }
    if (c.gone) return;
  }
}

// ---- where they stand at the start -----------------------------------------------------

/** Flat, clear places with room for a vehicle, as [x, y, how far it can drive]. */
function lots(sim, K) {
  const T = sim.T; const s = sim.s; const out = [];
  const reach = K.half + 4;
  for (let x = 90; x < T.w - 90; x += 22) for (let y = 60; y < s.water - 70; y++) {
    if (!T.at(x, y + K.r + 1) || T.at(x, y + K.r - 2)) continue;
    let c = y; while (c > y - 6 && !T.fits(x, c, K.r)) c--;
    const at = c; const floor = y + K.r; y += 24;
    if (!T.fits(x, at, K.r)) continue;
    let ok = true;
    for (let d = -reach; ok && d <= reach; d += 9) ok = !T.solid(x + d, floor - 9) && !T.solid(x + d, at - K.r) && (T.at(x + d, floor + 8) !== 0);
    if (ok && K.flies) for (const d of [-reach, 0, reach]) if (T.ray(x + d, at - K.r, 0, -1, Math.min(260, at)) >= 0) ok = false;
    if (ok) out.push([x, at]);
  }
  return out;
}
/** How far it could drive from here, up to `max` px each way. */
function room(sim, K, x, y, max) {
  let sum = 0;
  for (const d of [-1.5, 1.5]) { const b = { x, y, ground: true }; for (let i = 0; i < max / 1.5 && b.ground && b.y < sim.s.water - 40 && roll(sim, b, K, d); i++) sum += 1.5; }
  return sum;
}
/** Stretches of open water, as [x, y], beside a shore. */
function berths(sim, K) {
  const T = sim.T; const s = sim.s; const y = s.water - K.draft; const out = []; let from = -1;
  for (let x = 40; x <= T.w - 40; x += 10) {
    const open = x < T.w - 40 && T.fits(x, y, K.r + 2) && !T.solid(x, s.water + 8);
    if (open) { if (from < 0) from = x; continue; }
    if (from >= 0 && x - from > 420) for (const [q, d] of [[from + K.half, -1], [x - 10 - K.half, 1]]) {
      // Someone must be able to stand close enough to climb in.
      for (let e = 0; e < 90; e += 10) { const g = T.ray(q + d * e, y - 110, 0, 1, 100); if (g > 0 && T.fits(q + d * e, y - 110 + g - R - 2, R) && len(e, 110 - g + R) < 118) { out.push([q, y]); break; } }
    }
    from = -1;
  }
  return out;
}
/** Parks the vehicles of a new match. A map may say how many, or exactly where, in `vehicles`. */
export function park(sim) {
  const s = sim.s; const { T, map } = sim; const V = map.vehicles;
  const put = (kind, x, y) => { const K = CARS[kind]; s.cars.push({ id: s.id++, kind, x, y, v: 0, vx: 0, vy: 0, face: x < T.w / 2 ? 1 : -1, hp: K.hp, fuel: K.fuel, ammo: K.ammo, nitro: 0, by: -1, ground: true, hits: [] }); };
  if (Array.isArray(V)) { for (const p of V) put(p.kind, p.x, p.y); return; }
  // Teams that start on their own side each get one of everything.
  const want = { ...(map.sides ? { tank: 2, car: 2, heli: 2, boat: 2 } : map.big ? { tank: 2, car: 2, heli: 1, boat: 1 } : { tank: 1, car: 1 }), ...V };
  const near = (x, y, list, d) => list.some((o) => len(o.x - x, o.y - y) < d);
  for (const kind of ['boat', 'heli', 'tank', 'car']) {
    const K = CARS[kind]; const n = want[kind] || 0; if (!n) continue;
    const free = (K.floats ? berths(sim, K) : lots(sim, K)).filter(([x, y]) => !near(x, y, s.hams, 70) && !near(x, y, s.bowls, 60) && !near(x, y, s.gear, 90));
    for (let i = 0; i < n && free.length; i++) {
      // With two of a kind, each half of the map gets one.
      const half = n > 1 ? free.filter(([x]) => (x < T.w / 2) === (i % 2 === 0)) : free; const from = half.length ? half : free; let best = null; let bd = -1e9;
      for (let k = 0; k < 14; k++) {
        const [x, y] = from[Math.floor(rnd(s) * from.length)];
        const gap = Math.min(700, ...s.cars.map((c) => len(c.x - x, c.y - y))); if (gap < 90) continue;
        const d = gap + (K.floats || K.flies ? 0 : room(sim, K, x, y, 400) * 1.5); if (d > bd) { bd = d; best = [x, y]; }
      }
      if (best) put(kind, best[0], best[1]);
    }
  }
  s.props = s.props.filter((p) => !s.cars.some((c) => Math.abs(p.x - c.x) < CARS[c.kind].half + 24 && Math.abs(p.y - c.y) < 50));
}
