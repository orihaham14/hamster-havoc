// The recipes: what each event looks like, and the effects that go on for as long as something lasts.
// All colours are linear light; above 1 they glow.
import * as E from './particles.js';
import { WEAPONS } from '../sim/data.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const seen = new Map();
/** A CSS colour as [r, g, b, alpha, how much it glows]. */
function css(s) {
  let c = seen.get(s);
  if (!c) {
    const n = s.startsWith('#') ? (s.length < 7 ? [1, 2, 3].map((i) => parseInt(s[i] + s[i], 16)) : [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))) : s.match(/[\d.]+/g).map(Number);
    c = [channel(n[0] / 255), channel(n[1] / 255), channel(n[2] / 255), n.length > 3 ? n[3] : 1, n[0] > 230 && n[1] > 90 && n[1] < 235 && n[2] < 130 ? 2.6 : 1];
    seen.set(s, c);
  }
  return c;
}
const bright = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const WHITE = [1, 1, 1]; const FLASH = [7, 5.2, 2.6]; const WARM = [3.5, 1.5, 0.35]; const SPARKS = [8, 4.4, 1.1]; const EMBER = [6, 2.2, 0.3];
const SMOKE = [0.2, 0.17, 0.15]; const DARK = [0.09, 0.075, 0.07]; const STEAM = [0.75, 0.78, 0.82]; const CLOUD = [0.86, 0.87, 0.9];
const F_OUT = [1.5, 0.16, 0.015]; const F_MID = [3.6, 1.05, 0.06]; const F_IN = [5.5, 3.4, 0.7];
const GOLD = [4, 2.6, 0.35]; const PALE = [2.4, 2.1, 1.4]; const MINT = [0.35, 1.8, 0.65]; const AZURE = [0.3, 1.1, 2.6]; const RED = [2.6, 0.15, 0.1];
const PARTY = ['#ff4b55', '#ffd23f', '#3ddc84', '#4db8f5', '#b98cff', '#ff7eb6'];
/** Materials every map shares, as they are painted. */
const MATS = { 2: '#d49a56', 3: '#fff3cf', 20: '#a9dcf5', 21: '#ff6fae', 22: '#f2a81d' };
/** Lights of one-off things, and of fires. */
const LIGHT_WARM = [1, 0.45, 0.12]; const LIGHT_BOOM = [1, 0.55, 0.2]; const LIGHT_GOLD = [1, 0.7, 0.2]; const LIGHT_GREEN = [0.25, 1, 0.45]; const LIGHT_BLUE = [0.3, 0.6, 1]; const LIGHT_WHITE = [1, 0.9, 0.7];

export function state() {
  return {
    lights: Array.from({ length: 5 }, () => ({ x: 0, y: 0, reach: 0, col: LIGHT_BOOM, power: 0, t: 0, dur: 1 })),
    fires: Array.from({ length: 3 }, () => ({ x: 0, y: 0, n: 0 })), hams: new Map(), tick: 0, boom: null,
  };
}
/** A light that fades out over `dur` ticks. Takes the place of the weakest one. */
function light(fx, x, y, reach, col, power, dur) {
  let best = fx.state.lights[0];
  for (const l of fx.state.lights) if (l.power * Math.max(0, 1 - l.t / l.dur) < best.power * Math.max(0, 1 - best.t / best.dur)) best = l;
  best.x = x; best.y = y; best.reach = reach; best.col = col; best.power = power; best.t = 0; best.dur = dur;
}

// ---- building blocks ----------------------------------------------------------

/** Soft, lit puff of smoke, dust or steam. */
function smoke(fx, x, y, vx, vy, life, s0, s1, col, alpha, layer = 0) {
  const k = fx.add(E.PUFF + ((Math.random() * 4) | 0), x, y, vx, vy, life, s0, s1, col, alpha); const P = fx.P;
  P[k + E.LIT] = 1; P[k + E.LAYER] = layer; P[k + E.ROT] = rand(0, 6.3); P[k + E.SPIN] = rand(-0.015, 0.015); P[k + E.DRAG] = 0.95; P[k + E.ERODE] = 0.3; P[k + E.FLAGS] = E.WINDY; P[k + E.GRAV] = -0.006;
  return k;
}
function glow(fx, x, y, s0, s1, life, col, alpha = 1, cover = 0.1) { const k = fx.add(E.GLOW, x, y, 0, 0, life, s0, s1, col, alpha, cover); fx.P[k + E.LAYER] = 2; return k; }
function ring(fx, x, y, s0, s1, life, col, alpha = 0.8, cover = 0.4) { const k = fx.add(E.RING, x, y, 0, 0, life, s0, s1, col, alpha, cover); fx.P[k + E.LAYER] = 2; return k; }
/** Bright streaks that fall and bounce. */
function sparks(fx, n, x, y, v0, v1, col = SPARKS, up = 1, grav = 0.16) {
  for (let i = fx.count(n); i > 0; i--) {
    const a = rand(0, 6.3); const v = rand(v0, v1);
    const k = fx.add(E.STREAK, x, y, Math.cos(a) * v, Math.sin(a) * v - up, rand(20, 52), rand(2.2, 3.8), 1, col, 1, 0.65); const P = fx.P;
    P[k + E.GRAV] = grav; P[k + E.DRAG] = 0.975; P[k + E.FLAGS] = E.HITS | E.ALONG | E.SINKS; P[k + E.KIND] = E.SPARK; P[k + E.ASPECT] = 0.55; P[k + E.LAYER] = 2;
  }
}
/** Small solid things thrown about: crumbs of ground, wood, popcorn. They tumble, fall and bounce. */
function chips(fx, n, x, y, v0, v1, cols, size = 3, up = 2, spr = E.CHIP, grav = 0.22) {
  for (let i = fx.count(n); i > 0; i--) {
    const a = rand(0, 6.3); const v = rand(v0, v1); const s = size * rand(0.6, 1.5);
    const k = fx.add(spr, x + rand(-4, 4), y + rand(-4, 4), Math.cos(a) * v, Math.sin(a) * v - up, rand(50, 100), s, s * 0.8, pick(cols)); const P = fx.P;
    P[k + E.GRAV] = grav; P[k + E.DRAG] = 0.99; P[k + E.FLAGS] = E.HITS | E.SINKS; P[k + E.LIT] = 0.75; P[k + E.ROT] = rand(0, 6.3); P[k + E.SPIN] = rand(-0.3, 0.3);
  }
}
/** Drifting bits of one sprite: stars, fluff, leaves, bubbles, confetti. */
function scatter(fx, n, spr, x, y, spread, v0, v1, cols, size, life, grav = 0, up = 0, lit = 0) {
  for (let i = fx.count(n); i > 0; i--) {
    const a = rand(0, 6.3); const v = rand(v0, v1); const s = size * rand(0.7, 1.35);
    const k = fx.add(spr, x + rand(-spread, spread), y + rand(-spread, spread), Math.cos(a) * v, Math.sin(a) * v - up, life * rand(0.7, 1.3), s, s * 0.8, pick(cols)); const P = fx.P;
    P[k + E.GRAV] = grav; P[k + E.DRAG] = 0.95; P[k + E.LIT] = lit; P[k + E.LAYER] = 2; P[k + E.ROT] = spr === E.STAR ? 0 : rand(0, 6.3); P[k + E.SPIN] = spr === E.STAR || spr === E.BUBBLE ? 0 : rand(-0.12, 0.12);
  }
}
/** Drops of liquid. `up` throws them, `wide` spreads them sideways. */
function drops(fx, n, x, y, wide, up, col, size = 3, cover = 0.8) {
  for (let i = fx.count(n); i > 0; i--) {
    const u = rand(-1, 1); const s = size * rand(0.5, 1.3);
    const k = fx.add(E.DROP, x + u * 8, y + rand(-3, 1), u * wide + rand(-0.4, 0.4), -up * rand(0.45, 1.15), rand(30, 62), s, s * 0.7, col, 1, cover); const P = fx.P;
    P[k + E.GRAV] = 0.22; P[k + E.FLAGS] = E.SINKS; P[k + E.LAYER] = 1;
  }
}
/** A tongue of fire that rises and dies. */
function lick(fx, x, y, vx, vy, life, size, col = F_MID) {
  const k = fx.add(E.FLAME + ((Math.random() * 2) | 0), x, y, vx, vy, life, size, size * 0.25, col, 0.95, 0.65); const P = fx.P;
  P[k + E.GRAV] = -0.035; P[k + E.DRAG] = 0.93; P[k + E.ASPECT] = 0.8; P[k + E.WOB] = rand(0.05, 0.14);
}
function ember(fx, x, y, life) {
  const k = fx.add(E.GLOW, x, y, rand(-1, 1), rand(-1.6, -0.2), life, rand(2.2, 3.8), 1.2, EMBER, 1, 0.3); const P = fx.P;
  P[k + E.GRAV] = -0.004; P[k + E.DRAG] = 0.96; P[k + E.FLAGS] = E.WINDY; P[k + E.KIND] = E.FLICKER; P[k + E.LAYER] = 2;
}

/** Fire and smoke out of a barrel that points along dx, dy. */
function muzzle(fx, x, y, dx, dy, k) {
  glow(fx, x, y, 13 * k, 26 * k, 6, FLASH, 0.9);
  for (let i = 0; i < 5; i++) { const v = rand(2.5, 8) * k; const u = rand(-0.28, 0.28); lick(fx, x + dx * i * 3 * k, y + dy * i * 3 * k, (dx - dy * u) * v, (dy + dx * u) * v, rand(5, 9), rand(4, 8) * k, i < 3 ? F_IN : F_MID); }
  for (let i = fx.count(5 * k); i > 0; i--) { const v = rand(0.5, 4) * k; const u = rand(-0.35, 0.35); const n = smoke(fx, x, y, (dx - dy * u) * v, (dy + dx * u) * v - 0.15, rand(34, 70), 3 * k, rand(9, 16) * k, [0.5, 0.47, 0.43], 0.45, 1); fx.P[n + E.DRAG] = 0.9; }
  sparks(fx, 4 * k, x + dx * 6, y + dy * 6, 0.5, 2.5, SPARKS, 0.3);
}

// ---- the ground ---------------------------------------------------------------

/** Colour of the ground at a spot, or null in the air. */
function ground(fx, sim, x, y) {
  const v = sim.T.at(x, y); if (!v) return null;
  const th = fx.R.colors; const mat = th.mats?.[v]?.[0] || MATS[v];
  return css(mat || (sim.T.at(x, y - 9) ? pick(th.soil) : th.top));
}
/** Colours of the ground around a spot, for debris. */
function soilAround(fx, sim, x, y, r) {
  const out = [];
  for (let i = 0; i < 24 && out.length < 8; i++) { const a = rand(0, 6.3); const c = ground(fx, sim, x + Math.cos(a) * r * rand(0.6, 1.2), y + Math.sin(a) * r * rand(0.6, 1.2)); if (c) out.push(c); }
  if (!out.length) out.push(css(fx.R.colors.soil[0]), css(fx.R.colors.top));
  return out;
}
/** Dust rolling sideways along whatever ground is under a blast. */
function groundDust(fx, sim, x, y, r) {
  for (let i = fx.count(r / 4); i > 0; i--) {
    const u = rand(-1.1, 1.1); const gx = x + u * r;
    let gy = y - r * 0.4; while (gy < y + r * 1.3 && !sim.T.solid(gx, gy)) gy += 4;
    const c = gy < y + r * 1.3 && ground(fx, sim, gx, gy + 3); if (!c) continue;
    const k = smoke(fx, gx, gy - r * 0.08, Math.sign(u) * rand(1, 3.2) * Math.sqrt(r / 50), rand(-0.5, -0.05), rand(46, 90), r * 0.18, r * 0.5, [c[0] * 0.55 + 0.2, c[1] * 0.55 + 0.17, c[2] * 0.55 + 0.13], 0.75);
    fx.P[k + E.DRAG] = 0.92;
  }
}

// ---- events -------------------------------------------------------------------

function explosion(fx, e, view) {
  const { sim } = view; const { x, y, r } = e; const s = Math.sqrt(r / 50);
  // Flash and shockwave.
  glow(fx, x, y, r * 1.2, r * 2, 9, FLASH, 0.55, 0.05); glow(fx, x, y, r * 0.5, r * 0.85, 6, [8, 7, 5], 0.85, 0.2);
  glow(fx, x, y, r * 1.8, r * 2.2, 26, WARM, 0.22);
  ring(fx, x, y, r * 0.4, r * 2.3, 18, PALE, 0.55 * Math.min(1, 65 / r));
  // The fireball rolls outwards and turns into smoke.
  for (let i = fx.count(7 + r / 4); i > 0; i--) {
    const a = rand(0, 6.3); const d = rand(0, r * 0.55); const v = rand(0.6, 3.4) * s;
    const k = fx.add(E.PUFF + ((Math.random() * 4) | 0), x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * v, Math.sin(a) * v - 0.4, rand(42, 75), r * rand(0.36, 0.52), r * rand(0.8, 1.05), WHITE); const P = fx.P;
    P[k + E.KIND] = E.FIREBALL; P[k + E.DRAG] = 0.91; P[k + E.GRAV] = -0.02; P[k + E.ROT] = rand(0, 6.3); P[k + E.SPIN] = rand(-0.03, 0.03); P[k + E.FLAGS] = E.WINDY;
  }
  // Smoke that hangs on and rises.
  for (let i = fx.count(5 + r / 7); i > 0; i--) {
    const k = smoke(fx, x + rand(-0.7, 0.7) * r, y + rand(-0.7, 0.2) * r, rand(-0.6, 0.6), rand(-1.5, -0.5) * s, rand(110, 190), r * 0.35, r * rand(0.65, 0.95), pick([SMOKE, SMOKE, DARK]), 0.62);
    fx.P[k + E.AGE] = -rand(8, 26); fx.P[k + E.DRAG] = 0.975;
  }
  sparks(fx, 10 + r * 0.5, x, y, 2.5 * s, 9 * s, SPARKS, 1.5);
  chips(fx, 6 + r / 4, x, y, 1.5 * s, 5.5 * s, soilAround(fx, sim, x, y, r + 5), 4.4, 2.8 * s);
  chips(fx, r / 6, x, y, 3 * s, 7.5 * s, soilAround(fx, sim, x, y, r + 5), 3, 3 * s);
  groundDust(fx, sim, x, y, r);
  for (let i = fx.count(r / 7); i > 0; i--) ember(fx, x + rand(-0.7, 0.7) * r, y + rand(-0.5, 0.5) * r, rand(70, 170));
  light(fx, x, y, 80 + r * 4.5, LIGHT_BOOM, 2.6 + s, 32);
  fx.state.boom = e;
}

function splash(fx, x, y, view) {
  const lava = fx.R.mapId === 'volcano'; const w = css(view.R.colors.water);
  const col = lava ? [5, 1.3, 0.08] : [w[0] * 0.45 + 0.5, w[1] * 0.45 + 0.55, w[2] * 0.45 + 0.6]; const cover = lava ? 0.7 : 0.85;
  // A crown of drops, a tall spout, spray and rings.
  drops(fx, 30, x, y - 2, 3, 6, col, 4.4, cover); drops(fx, 12, x, y - 2, 0.7, 8.5, col, 5, cover);
  for (let i = fx.count(9); i > 0; i--) { const k = smoke(fx, x + rand(-14, 14), y - rand(0, 8), rand(-1.2, 1.2), rand(-3.2, -0.6), rand(28, 52), 7, rand(16, 28), lava ? DARK : CLOUD, 0.55, 1); fx.P[k + E.GRAV] = 0.04; }
  for (const [s1, life] of [[62, 32], [40, 48]]) { const k = ring(fx, x, y, 6, s1, life, lava ? WARM : col, 0.85); fx.P[k + E.ASPECT] = 1; fx.P[k + E.S0] = 3; squash(fx, k); }
  if (lava) { glow(fx, x, y - 8, 30, 55, 22, WARM, 0.8); sparks(fx, 14, x, y - 4, 1, 4, EMBER, 3); light(fx, x, y - 20, 190, LIGHT_WARM, 2.2, 40); }
}
/** Lays a ring flat on the water. */
function squash(fx, k) { fx.P[k + E.ASPECT] = 3.4; fx.P[k + E.S0] /= 3.4; fx.P[k + E.S1] /= 3.4; }

/** A short burst where something hits. */
function smack(fx, x, y, size) {
  glow(fx, x, y, size, size * 1.6, 8, PALE, 0.8); ring(fx, x, y, size * 0.3, size * 1.7, 14, PALE, 0.9);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + rand(-0.2, 0.2); const k = fx.add(E.STREAK, x + Math.cos(a) * size * 0.5, y + Math.sin(a) * size * 0.5, Math.cos(a) * 3.2, Math.sin(a) * 3.2, 13, 3, 1, PALE, 1, 0.6); fx.P[k + E.FLAGS] = E.ALONG; fx.P[k + E.ASPECT] = 1; fx.P[k + E.DRAG] = 0.86; fx.P[k + E.LAYER] = 2; }
}
function dust(fx, sim, x, y, n, speed, alpha = 0.55) {
  const c = ground(fx, sim, x, y + 3); if (!c) return;
  const col = [c[0] * 0.5 + 0.28, c[1] * 0.5 + 0.25, c[2] * 0.5 + 0.2];
  for (let i = fx.count(n); i > 0; i--) { const u = rand(-1, 1); smoke(fx, x + u * 7, y - 2, u * speed + rand(-0.3, 0.3), rand(-0.6, -0.1), rand(22, 40), 3, rand(7, 11), col, alpha, 1); }
}

const EVENTS = {
  boom: explosion,
  carve(fx, e, view) {
    fx.mute = true; const b = fx.state.boom; fx.state.boom = null;
    if (b && Math.abs(b.x - e.x) < 2 && Math.abs(b.y - e.y) < 2) return; // the blast threw its own
    chips(fx, Math.min(20, 3 + e.r / 3), e.x, e.y, 1, 4, soilAround(fx, view.sim, e.x, e.y, e.r + 4), 2.8, 1.6);
    for (let i = fx.count(e.r / 8); i > 0; i--) smoke(fx, e.x + rand(-e.r, e.r) * 0.7, e.y + rand(-e.r, e.r) * 0.7, rand(-0.7, 0.7), rand(-0.6, 0.1), rand(28, 50), e.r * 0.2, e.r * 0.55, [0.42, 0.33, 0.24], 0.45);
  },
  coat(fx, e) {
    const col = e.v === 22 ? [3, 1.6, 0.15] : e.v === 20 ? [1.4, 2.2, 3] : PALE;
    scatter(fx, 14, E.STAR, e.x, e.y, e.r * 0.8, 0.2, 1.2, [col], 6, 40);
  },
  plank(fx, e) { scatter(fx, 10, E.STAR, e.x, e.y, 40, 0.3, 1.4, [PALE, GOLD], 6, 30); chips(fx, 6, e.x, e.y, 1, 3, [css('#eebf82')], 2.4, 1); },
  foam(fx, e) {
    fx.mute = true;
    chips(fx, 7, e.x, e.y, 1.5, 4, [css('#fff6d8'), css('#ffd76a'), css('#fff3cf')], 3.6, 2, E.PUFF, 0.14);
    for (let i = fx.count(3); i > 0; i--) smoke(fx, e.x + rand(-14, 14), e.y + rand(-14, 14), rand(-0.8, 0.8), rand(-0.9, 0.2), rand(24, 40), 6, 16, [0.9, 0.8, 0.55], 0.45);
  },
  boing(fx, e) {
    fx.mute = true; ring(fx, e.x, e.y + 10, 4, 34, 18, [2.4, 0.7, 1.3]); scatter(fx, 7, E.STAR, e.x, e.y + 6, 6, 1.5, 3.5, [PALE, [2.6, 0.9, 1.6]], 6.5, 26);
  },
  jump(fx, e, view) { dust(fx, view.sim, e.x, e.y + 11, 5, 1.4); },
  thud(fx, e, view) { dust(fx, view.sim, e.x, e.y + 11, 12, 2.6, 0.65); chips(fx, 5, e.x, e.y + 8, 1, 3, soilAround(fx, view.sim, e.x, e.y + 12, 8), 2.2, 2); scatter(fx, 4, E.STAR, e.x, e.y - 14, 8, 0.8, 2, [GOLD], 6, 36); },
  whack(fx, e) { smack(fx, e.x, e.y, 20); scatter(fx, 4, E.STAR, e.x, e.y - 8, 4, 1.5, 3, [GOLD], 7, 34, 0.04, 1); },
  dig(fx, e, view) { chips(fx, 10, e.x, e.y, 1, 4, soilAround(fx, view.sim, e.x, e.y, 16), 2.8, 2.4); dust(fx, view.sim, e.x, e.y, 6, 1.5); },
  place(fx, e, view) { dust(fx, view.sim, e.x, e.y + 11, 4, 1.2); },
  build(fx, e, view) { dust(fx, view.sim, e.x, e.y + 11, 8, 2); scatter(fx, 8, E.STAR, e.x, e.y - 6, 16, 0.3, 1.5, [PALE, GOLD], 6, 30); },
  beep(fx, e) { glow(fx, e.x, e.y - 4, 8, 22, 16, RED, 0.8); ring(fx, e.x, e.y - 2, 5, 34, 26, RED, 0.6); light(fx, e.x, e.y - 8, 90, [1, 0.12, 0.08], 1.4, 20); },
  puff(fx, e) { for (let i = fx.count(5); i > 0; i--) smoke(fx, e.x + rand(-6, 6), e.y + rand(-6, 6), rand(-1, 1), rand(-1, 0.4), rand(20, 36), 5, 14, CLOUD, 0.5, 1); scatter(fx, 3, E.FLUFF, e.x, e.y, 5, 0.4, 1.6, [[0.55, 0.6, 0.68]], 5, 50, 0.04, 0.6, 1); },
throw(fx, e, view) {
    if (e.x === undefined) return; const gun = { bazooka: 1, mortar: 0.8, cannon: 1.6, broadside: 1.4 }[e.w];
    if (!gun) { ring(fx, e.x, e.y - 4, 6, 24, 12, WHITE, 0.45, 0.8); return; }
    const a = (view.sim.s.burst?.a ?? view.sim.s.aim) * Math.PI / 1800; const dx = Math.cos(a); const dy = -Math.sin(a); const far = { cannon: 40, broadside: 34, mortar: 2 }[e.w] ?? 18;
    muzzle(fx, e.x + dx * far, e.y - 3 + dy * far, dx, dy, gun); if (e.w === 'bazooka') muzzle(fx, e.x - dx * 14, e.y - 3 - dy * 14, -dx, -dy, 1.3); // the blast out of the back
  },
  gas(fx, e) {
    fx.mute = true; ring(fx, e.x, e.y, 10, e.r * 1.1, 26, [0.9, 1.1, 0.2], 0.5);
    for (let i = fx.count(26); i > 0; i--) { const a = rand(0, 6.3); const v = rand(0.5, 5); smoke(fx, e.x, e.y, Math.cos(a) * v, Math.sin(a) * v * 0.7, rand(50, 110), 10, rand(26, 44), pick([[0.42, 0.48, 0.05], [0.3, 0.36, 0.04]]), 0.5, 1); }
  },
  shards(fx, e) {
    for (let i = fx.count(26); i > 0; i--) { const a = rand(0, 6.3); const v = rand(9, 15); const k = fx.add(E.STREAK, e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, rand(9, 14), 2.4, 1, SPARKS, 1, 0.6); const P = fx.P; P[k + E.FLAGS] = E.HITS | E.ALONG; P[k + E.ASPECT] = 0.5; P[k + E.KIND] = E.SPARK; P[k + E.LAYER] = 2; }
  },
  tube(fx, e) {
    fx.mute = true;
    for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) { glow(fx, x, y, 18, 36, 20, [1.6, 2.2, 3], 0.8); ring(fx, x, y, 6, 36, 22, AZURE); scatter(fx, 14, E.STAR, x, y, 8, 0.8, 3.2, [GOLD, PALE, [1.4, 2.6, 3]], 6.5, 34); light(fx, x, y, 140, LIGHT_BLUE, 1.6, 26); }
  },
  fx(fx, e, view) {
    const n = e.n ?? 10; const cols = e.col || ['#fff']; const x = e.x; const y = e.y;
    if (e.shake >= 10) ring(fx, x, y, 14, 90, 24, PALE, 0.6);
    switch (e.sfx) {
      case 'boom': {
        const big = n >= 30;
        glow(fx, x, y, big ? 90 : 34, big ? 180 : 66, 16, FLASH, 0.85, 0.3); sparks(fx, big ? 60 : 18, x, y, 2, big ? 10 : 6, SPARKS, 3);
        for (let i = fx.count(big ? 16 : 6); i > 0; i--) { const k = smoke(fx, x + rand(-16, 16), y + rand(-12, 8), rand(-1, 1), rand(-2.4, -0.6), rand(60, 130), 8, big ? rand(40, 70) : rand(16, 28), pick([SMOKE, DARK]), 0.6); fx.P[k + E.DRAG] = 0.975; fx.P[k + E.AGE] = -rand(0, 12); }
        light(fx, x, y, big ? 520 : 220, LIGHT_BOOM, big ? 3 : 2, big ? 45 : 30);
        break;
      }
      case 'splash': fx.mute = true; { const c = cols.map((s) => bright(css(s), 1)); for (const col of c) drops(fx, n / c.length + 2, x, y, 3.4, 4.6, col, 3.6, 0.85); ring(fx, x, y, 8, 48, 22, c[0], 0.7); } break;
      case 'ignite': fx.mute = true; // the ice burst
        glow(fx, x, y, 40, 90, 14, [1.6, 2.6, 3.6], 0.8, 0.3); ring(fx, x, y, 20, 100, 24, [1.2, 2.2, 3.2]); chips(fx, 18, x, y, 2, 6, cols.map(css), 3.4, 1.5, E.CHIP, 0.16); scatter(fx, 20, E.STAR, x, y, 40, 0.3, 2.5, [[2, 2.8, 3.6]], 7, 55, 0.01);
        for (let i = fx.count(14); i > 0; i--) { const a = rand(0, 6.3); smoke(fx, x, y, Math.cos(a) * rand(1, 4), Math.sin(a) * rand(1, 4), rand(40, 70), 10, rand(22, 36), [0.55, 0.75, 0.95], 0.5); }
        light(fx, x, y, 240, LIGHT_BLUE, 2, 30);
        break;
      case 'whack': smack(fx, x, y, e.shake >= 14 ? 34 : 24); scatter(fx, 8, E.STAR, x, y, 6, 2, 5, [GOLD, PALE], 7, 30); break;
      case 'poof': case 'shield': scatter(fx, 14, E.STAR, x, y, 14, 0.6, 2.6, cols.map((s) => bright(css(s), 2.2)), 6.5, 40); ring(fx, x, y, 8, 42, 20, PALE, 0.6); break;
      case 'drill': scatter(fx, 6, E.LEAF, x, y, 8, 0.5, 2, [css('#c47a2c'), css('#ffc629')], 4, 60, 0.05, 1, 0.8); break;
      case 'dig': chips(fx, 6, x, y, 1, 3, soilAround(fx, view.sim, x, y, 12), 2.6, 2.4); sparks(fx, 4, x, y, 1, 4, SPARKS, 2); break;
      default: if (e.say === 'Poof!') scatter(fx, 12, E.STAR, x, y, 12, 0.5, 2.4, cols.map((s) => bright(css(s), 2.2)), 7, 38);
    }
  },
  ignite(fx, e) {
    fx.mute = true; glow(fx, e.x, e.y, 24, 52, 14, FLASH, 0.8, 0.3);
    for (let i = fx.count(20); i > 0; i--) lick(fx, e.x + rand(-11, 11), e.y + rand(-8, 6), rand(-1.8, 1.8), rand(-2.8, 0), rand(22, 46), rand(10, 19), pick([F_MID, F_MID, F_IN, F_OUT]));
    sparks(fx, 10, e.x, e.y, 1, 4.5, EMBER, 2);
    for (let i = fx.count(5); i > 0; i--) { const k = smoke(fx, e.x + rand(-10, 10), e.y - rand(4, 18), rand(-0.4, 0.4), rand(-1.4, -0.6), rand(60, 100), 7, rand(18, 28), DARK, 0.5); fx.P[k + E.AGE] = -rand(6, 20); }
    light(fx, e.x, e.y, 190, LIGHT_WARM, 2.2, 30);
  },
  burn(fx, e) {
    fx.mute = true;
    for (let i = fx.count(12); i > 0; i--) lick(fx, e.x + rand(-10, 10), e.y + rand(-4, 12), rand(-0.6, 0.6), rand(-2, -0.4), rand(20, 40), rand(5, 9), pick([F_MID, F_IN, F_OUT]));
    for (let i = fx.count(5); i > 0; i--) smoke(fx, e.x + rand(-8, 8), e.y - rand(6, 16), rand(-0.3, 0.3), rand(-1.2, -0.5), rand(50, 80), 5, rand(12, 18), DARK, 0.45, 1);
    scatter(fx, 4, E.FLUFF, e.x, e.y - 6, 8, 0.6, 2, [css('#5a3a2a')], 4, 55, 0.04, 1, 0.7);
  },
  toast(fx, e) {
    fx.mute = true; chips(fx, 9, e.x, e.y - 8, 1, 3.4, [css('#d9a35c'), css('#f8dc9d'), css('#a86a38')], 2.6, 3);
    for (let i = fx.count(8); i > 0; i--) smoke(fx, e.x + rand(-12, 12), e.y - rand(4, 14), rand(-0.5, 0.5), rand(-2, -0.6), rand(36, 64), 4, rand(11, 18), CLOUD, 0.5, 1);
  },
  hurt(fx, e) {
    scatter(fx, 2 + Math.min(8, e.n / 7), E.FLUFF, e.x, e.y - 2, 7, 0.8, 2.6, [css('#f6c98b'), css('#fff1da'), css('#d99a5b')], 4.6, 60, 0.05, 1.4, 0.6);
    glow(fx, e.x, e.y - 2, 10, 20, 8, PALE, 0.6);
  },
  heal(fx, e) {
    fx.mute = true; glow(fx, e.x, e.y - 4, 18, 34, 34, MINT, 0.5);
    scatter(fx, 11, E.STAR, e.x, e.y, 16, 0, 0.4, [MINT, [1.2, 2.4, 1.4]], 6, 55, -0.012, 0.6); light(fx, e.x, e.y - 10, 110, LIGHT_GREEN, 1.2, 40);
  },
  gain(fx, e) { scatter(fx, 8, E.STAR, e.x, e.y - 12, 14, 0.2, 1.2, [GOLD, PALE], 6, 42, -0.01); },
  grab(fx, e) { fx.mute = true; glow(fx, e.x, e.y, 16, 34, 14, GOLD, 0.6); ring(fx, e.x, e.y, 6, 30, 18, GOLD); scatter(fx, 12, E.STAR, e.x, e.y, 6, 1, 3.2, [GOLD, PALE], 6.5, 32); },
  die(fx, e, view) {
    fx.mute = true;
    if (e.drowned) { scatter(fx, 14, E.BUBBLE, e.x, Math.max(e.y, view.sim.s.water), 14, 0.2, 1, [CLOUD], 4.5, 70, -0.02); return; }
    for (let i = fx.count(10); i > 0; i--) { const a = rand(0, 6.3); smoke(fx, e.x, e.y, Math.cos(a) * rand(0.5, 2.4), Math.sin(a) * rand(0.5, 2.4) - 0.5, rand(36, 64), 7, rand(15, 24), [0.85, 0.75, 0.6], 0.6, 1); }
    scatter(fx, 14, E.FLUFF, e.x, e.y, 8, 1, 3.6, [css('#f6c98b'), css('#fff1da'), css('#d99a5b')], 5, 80, 0.035, 1.6, 0.6); scatter(fx, 9, E.STAR, e.x, e.y, 8, 1.5, 3.5, [GOLD, PALE], 7, 36);
  },
  splash(fx, e, view) { fx.mute = true; splash(fx, e.x, view.sim.s.water, view); },
  shot(fx, e) {
    const dx = e.x2 - e.x; const dy = e.y2 - e.y; const d = Math.hypot(dx, dy) || 1; const turn = Math.atan2(dy, dx); const big = { atrifle: 1.9, rifle: 1.35, shotgun: 1.6, sentry: 0.9 }[e.w] || 0.85;
    // Tracer: a soft wide line with a white hot core.
    for (const [w, col, alpha, life] of [[6 * big, [2.6, 1.3, 0.3], 0.45, 14], [2.4 * big, [6, 5, 2.4], 1, 9]]) {
      const w1 = e.w === 'shotgun' ? w * 0.5 : w; const k = fx.add(E.STREAK, e.x + dx / 2, e.y + dy / 2, 0, 0, life, w1, w1 * 0.4, col, alpha, 0.55); fx.P[k + E.ROT] = turn; fx.P[k + E.ASPECT] = Math.max(1, d / 2 / w1); fx.P[k + E.LAYER] = 2; fx.P[k + E.KIND] = E.SPARK;
    }
    glow(fx, e.x2, e.y2, 6, 14, 8, FLASH, 0.8); sparks(fx, e.still ? 4 : 9, e.x2, e.y2, 1, 4.5, SPARKS, 1); smoke(fx, e.x2, e.y2, rand(-0.4, 0.4), -0.5, rand(26, 44), 3, 10, [0.42, 0.36, 0.3], 0.45, 1);
    if (e.still) return;
    muzzle(fx, e.x, e.y, dx / d, dy / d, big);
    // The empty case.
    const k = fx.add(E.BIT, e.x - (dx / d) * 10, e.y - 3, -Math.sign(dx || 1) * rand(0.8, 1.8), rand(-3.2, -2), 90, 2.2 * Math.sqrt(big), 2.2, [1.5, 0.95, 0.25]); const P = fx.P; P[k + E.GRAV] = 0.18; P[k + E.FLAGS] = E.HITS | E.SINKS; P[k + E.LIT] = 0.5; P[k + E.SPIN] = 0.4;
    light(fx, e.x, e.y, 110 * big, LIGHT_WHITE, 1.6, 10); light(fx, e.x2, e.y2, 80, LIGHT_GOLD, 1.1, 12);
  },
  cloud(fx, e) {
    fx.mute = true; ring(fx, e.x, e.y, e.r * 0.2, e.r * 1.2, 34, MINT, 0.7);
    for (let i = fx.count(18); i > 0; i--) {
      const a = rand(0, 6.3); const d = Math.sqrt(Math.random()) * e.r * 0.75;
      const k = smoke(fx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.75, rand(-0.3, 0.3), rand(-0.35, 0.05), rand(60, 110), e.r * 0.14, e.r * 0.34, [0.18, 0.95, 0.38], 0.34, 1); fx.P[k + E.LIT] = 0.3; fx.P[k + E.GRAV] = 0;
    }
    scatter(fx, 26, E.STAR, e.x, e.y, e.r * 0.65, 0.1, 0.5, [MINT, [1.6, 2.6, 1.4]], 6.5, 80, -0.01, 0.4);
    light(fx, e.x, e.y - 20, e.r * 2.2, LIGHT_GREEN, 1.6, 60);
  },
  shield(fx, e) {
    fx.mute = true; ring(fx, e.x, e.y, e.r * 0.15, e.r * 1.25, 30, AZURE, 1); ring(fx, e.x, e.y, e.r * 0.1, e.r * 0.9, 44, [1, 2, 3], 0.6); glow(fx, e.x, e.y, e.r * 0.5, e.r * 1.2, 28, AZURE, 0.45);
    for (let i = fx.count(22); i > 0; i--) { const a = (i / 22) * 6.28; const k = fx.add(i % 2 ? E.BUBBLE : E.STAR, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, Math.cos(a) * e.r * 0.07, Math.sin(a) * e.r * 0.07, rand(36, 56), 7, 5, [0.9, 2, 3.4], 1, 0.4); fx.P[k + E.DRAG] = 0.93; fx.P[k + E.LAYER] = 2; }
    light(fx, e.x, e.y, e.r * 2, LIGHT_BLUE, 1.8, 40);
  },
  over(fx, e, view) {
    for (const h of view.sim.s.hams) if (!h.dead) scatter(fx, 40, E.BIT, h.x, h.y - 70, 26, 1, 5, PARTY.map(css), 4.5, 170, 0.035, 2.5, 0.5);
  },
};
export function event(fx, e, view) { EVENTS[e.t]?.(fx, e, view); }

/** The puffs that View, the weapons and the maps ask for. */
export function puff(fx, n, x, y, o) {
  if (o.col[0].startsWith('rgba(255,255,255,.7')) return; // rocket and plane trails: made below
  for (let i = fx.count(n); i > 0; i--) {
    const a = rand(0, 6.3); const v = rand(o.v[0], o.v[1]); const c = css(pick(o.col)); const size = rand(o.r[0], o.r[1]); const life = rand(o.t[0], o.t[1]);
    const g = o.g || 0; const col = bright(c, c[4]);
    const vx = Math.cos(a) * v; const vy = Math.sin(a) * v - (o.up || 0);
    if (g > 0) { // falls: crumbs and drops
      const k = fx.add(E.DROP, x + rand(-3, 3), y + rand(-3, 3), vx, vy, life, size * 1.1, size * 0.6, col, c[3]); const P = fx.P;
      P[k + E.GRAV] = g; P[k + E.LIT] = c[4] > 1 ? 0 : 0.6; P[k + E.FLAGS] = E.HITS | E.SINKS;
    } else {
      const k = fx.add(E.PUFF + ((Math.random() * 4) | 0), x + rand(-3, 3), y + rand(-3, 3), vx, vy, life, size * 1.2, Math.max(1, size * 1.5 + (o.grow || 0) * life), col, c[3] * 0.85); const P = fx.P;
      P[k + E.LIT] = c[4] > 1 ? 0 : 0.65; P[k + E.DRAG] = 0.95; P[k + E.ROT] = rand(0, 6.3); P[k + E.SPIN] = rand(-0.02, 0.02); P[k + E.ERODE] = 0.3; P[k + E.COVER] = c[4] > 1 ? 0.7 : 1;
    }
  }
}

// ---- things that last ----------------------------------------------------------

/** How many to make this frame of something made `rate` times a tick. */
const often = (fx, rate, f) => fx.count(rate * f);

function flames(fx, R, f, s) {
  const st = fx.state; const t = fx.time; const [bx, by, bw, bh] = R.box || [0, 0, 1e9, 1e9];
  // Burning drums in the background.
  for (const [x0, y0, foot] of R.scenery?.fires || []) {
    const [x, y] = R.behind(x0, y0); if (x < bx - 60 || x > bx + bw + 60 || y < by - 80 || y > by + bh + 60 || !fx.solidAt(x0, foot + 6)) continue;
    const h = 11 + Math.sin(t * 12 + x) * 1.8 + Math.sin(t * 7.7 + x * 2) * 1.4; const w = 7.5;
    fx.sprite(E.GLOW, x, y - 6, 26, 24, 0, WARM, 0.26, 0, -0.001); fx.sprite(E.FLAME, x, y - h, w, h, Math.sin(t * 5 + x) * 0.1, F_OUT, 1, 0.9, -0.08); fx.sprite(E.FLAME + 1, x + 1, y - h * 0.6, -w * 0.6, h * 0.6, Math.sin(t * 6.5 + x) * 0.12, F_IN, 1, 0.6, -0.1);
    if (often(fx, 0.03, f)) ember(fx, x + rand(-4, 4), y - 14, rand(40, 90)); if (often(fx, 0.05, f)) smoke(fx, x, y - 24, rand(-0.1, 0.1), rand(-0.9, -0.5), rand(80, 140), 3, rand(12, 20), DARK, 0.3);
  }
  for (const c of st.fires) c.n = 0;
  for (const q of s.flames) {
    const c = st.fires.find((c) => c.n && Math.abs(c.x / c.n - q.x) < 70 && Math.abs(c.y / c.n - q.y) < 70) || st.fires.find((c) => !c.n);
    if (c) { if (!c.n) c.x = c.y = 0; c.x += q.x; c.y += q.y; c.n++; }
    if (q.x < bx - 60 || q.x > bx + bw + 60 || q.y < by - 80 || q.y > by + bh + 60) continue;
    // The body of the fire is drawn anew each frame, so it is always there to be seen.
    const k = q.ttl > 1 ? 1 : 0.72; const p = q.id * 1.7; const x = q.x + Math.sin(t * 9 + p) * 1.3; const y = q.y + 2;
    const h = (19 + Math.sin(t * 13 + p) * 3 + Math.sin(t * 7.3 + p * 2) * 2) * k; const w = (11.5 + Math.sin(t * 11 + p) * 1.2) * k; const side = q.id % 2 ? 1 : -1;
    fx.sprite(E.GLOW, x, y - 9, 34 * k, 30 * k, 0, WARM, 0.3 + 0.05 * Math.sin(t * 10 + p), 0);
    fx.sprite(E.FLAME, x, y - h, w * side, h, Math.sin(t * 5 + p) * 0.08, F_OUT, 1, 0.92, 0.07);
    fx.sprite(E.FLAME + 1, x + side * 2, y - h * 0.72, -w * 0.72 * side, h * 0.72, Math.sin(t * 6.5 + p) * 0.12, F_MID, 1, 0.8, 0.1);
    fx.sprite(E.FLAME, x - side, y - h * 0.42, w * 0.44 * side, h * 0.42, 0, F_IN, 1, 0.55, 0.08);
    if (often(fx, 0.09, f)) lick(fx, x + rand(-7, 7) * k, y - rand(6, 16) * k, rand(-0.3, 0.3), rand(-1.5, -0.6), rand(14, 26), rand(3.5, 6.5) * k, pick([F_MID, F_OUT]));
    if (often(fx, 0.035, f)) ember(fx, x + rand(-6, 6), y - 18, rand(30, 80));
    if (often(fx, 0.04, f)) { const n = smoke(fx, x + rand(-3, 3), y - 30 * k, rand(-0.2, 0.2), rand(-1.2, -0.7), rand(60, 110), 4, rand(14, 22), DARK, 0.4); fx.P[n + E.DRAG] = 0.99; }
  }
  for (const c of st.fires) {
    if (!c.n) continue;
    const flick = 1 + 0.07 * Math.sin(t * 11 + c.x) + 0.05 * Math.sin(t * 23 + c.y);
    R.light(c.x / c.n, c.y / c.n - 16, (130 + 14 * Math.min(8, c.n)) * flick, LIGHT_WARM, Math.min(2.4, 1.1 + 0.22 * c.n) * flick);
  }
}

/** Trails and sparks of what is flying. */
function shots(fx, R, f, s, time) {
  let lit = 0;
  for (const p of s.shotsFlying) {
    const w = p.w; const speed = Math.hypot(p.vx, p.vy); const ux = speed ? p.vx / speed : 0; const uy = speed ? p.vy / speed : 0;
    // Places along the way flown since the last frame.
    const along = (gap, back, fn) => { const n = fx.count((speed * f) / gap); for (let i = 0; i < n; i++) { const d = back + ((i + Math.random()) / n) * speed * f; fn(p.x - ux * d, p.y - uy * d); } };
    const fuse = (x, y) => {
      fx.sprite(E.GLOW, x, y, 11, 11, 0, SPARKS, 0.85, 0.25); fx.sprite(E.STAR, x, y, 9, 9, fx.time * 9, FLASH, 1, 0.4);
      for (let i = often(fx, 0.7, f); i > 0; i--) { const k = fx.add(E.STREAK, x, y, rand(-1.6, 1.6), rand(-2, 0.4), rand(9, 20), 2, 1, SPARKS, 1, 0.6); fx.P[k + E.GRAV] = 0.14; fx.P[k + E.FLAGS] = E.ALONG; fx.P[k + E.ASPECT] = 0.9; fx.P[k + E.KIND] = E.SPARK; fx.P[k + E.LAYER] = 2; }
    };
    if (w === 'bazooka') {
      along(5.5, 12, (x, y) => { const k = smoke(fx, x + rand(-1.5, 1.5), y + rand(-1.5, 1.5), rand(-0.15, 0.15), rand(-0.25, 0.05), rand(42, 75), 5, rand(12, 18), CLOUD, 0.75); fx.P[k + E.LIT] = 0.8; fx.P[k + E.ERODE] = 0.35; });
      const x = p.x - ux * 14; const y = p.y - uy * 14;
      fx.sprite(E.GLOW, x, y, 20, 20, 0, WARM, 0.75, 0.15);
      fx.sprite(E.FLAME, x - ux * 5, y - uy * 5, 5.5, 10 + Math.sin(fx.time * 40) * 2, Math.atan2(uy, ux) - Math.PI / 2, F_IN, 1, 0.7, 0.08);
      if (often(fx, 0.25, f)) sparks(fx, 1, x, y, 0.5, 1.5, EMBER, 0, 0.08);
      if (lit++ < 2) R.light(x, y, 130, LIGHT_WARM, 1.5);
    } else if (w === 'grenade' || w === 'walnut' || w === 'keg') {
      const x = p.x + (w === 'keg' ? 6 : 2); const y = p.y - (w === 'keg' ? 17 : 10);
      fuse(x, y); if (p.fuse < 70 && lit++ < 2) R.light(x, y, 70, LIGHT_WARM, 1);
    } else if (w === 'golden') {
      fx.sprite(E.GLOW, p.x, p.y, 30, 30, 0, GOLD, 0.35 + 0.1 * Math.sin(fx.time * 8), 0.1);
      for (let i = often(fx, 0.45, f); i > 0; i--) scatter(fx, 1, E.STAR, p.x, p.y, 13, 0, 0.5, [GOLD, PALE], 5.5, 30, 0.02);
      if (lit++ < 2) R.light(p.x, p.y - 4, 150, LIGHT_GOLD, 1.4);
    } else if (w === 'chili') {
      lick(fx, p.x + rand(-2, 2), p.y - 9, -p.vx * 0.1, -0.6, rand(9, 16), rand(3, 5.5));
    } else if (w === 'bit') {
      along(8, 4, (x, y) => smoke(fx, x, y, 0, 0, rand(16, 30), 2, 6, SMOKE, 0.4));
    } else if (w === 'flamer') {
      const k = 1 - p.fuse / 24; const size = 5 + k * 13;
      fx.sprite(E.GLOW, p.x, p.y, size * 2.4, size * 2.2, 0, WARM, 0.35, 0); fx.sprite(E.PUFF + (p.id % 4), p.x, p.y, size, size * 0.85, p.id + fx.time * 5, k < 0.4 ? F_IN : F_MID, 0.95 - k * 0.3, 0.6);
      for (let i = often(fx, 0.8, f); i > 0; i--) lick(fx, p.x + rand(-4, 4), p.y + rand(-4, 4), p.vx * 0.4, p.vy * 0.4 - 0.5, rand(10, 22), size * rand(0.5, 0.9), pick([F_MID, F_MID, F_OUT, F_IN]));
      if (k > 0.5 && often(fx, 0.12, f)) smoke(fx, p.x, p.y - 6, p.vx * 0.2, -1, rand(50, 90), 6, rand(18, 28), DARK, 0.4); if (lit++ < 2) R.light(p.x, p.y, 190, LIGHT_WARM, 1.6);
    } else if (w === 'artillery') {
      if (p.flare) {
        fx.sprite(E.GLOW, p.x, p.y - 8, 26, 26, 0, RED, 0.7 + 0.2 * Math.sin(fx.time * 31), 0.2); fx.sprite(E.STAR, p.x, p.y - 8, 13, 13, fx.time * 7, [6, 1.6, 1], 1, 0.4); if (lit++ < 2) R.light(p.x, p.y - 10, 190, [1, 0.15, 0.08], 1.7);
        if (often(fx, 0.4, f)) { const k = smoke(fx, p.x + rand(-2, 2), p.y - 14, rand(-0.2, 0.2), rand(-1.6, -0.9), rand(80, 140), 4, rand(16, 26), [0.75, 0.07, 0.05], 0.5); fx.P[k + E.DRAG] = 0.985; }
      } else { along(7, 10, (x, y) => smoke(fx, x, y, 0, 0, rand(24, 44), 3, 9, STEAM, 0.45)); }
    } else if (w === 'mortar') {
      along(8, 9, (x, y) => smoke(fx, x, y, 0, 0, rand(20, 36), 2, 6, CLOUD, 0.45));
    } else if (w === 'homing') {
      along(5, 12, (x, y) => smoke(fx, x, y, 0, 0, rand(34, 60), 3.5, rand(9, 13), CLOUD, 0.6)); fx.sprite(E.GLOW, p.x - ux * 14, p.y - uy * 14, 15, 15, 0, WARM, 0.7, 0.15);
    } else if (w === 'airstrike' && !p.bird) {
      along(9, 8, (x, y) => smoke(fx, x, y, 0, 0, rand(20, 34), 2.5, 7, CLOUD, 0.45));
    } else if (w === 'rain' && !p.ship) {
      along(12, 8, (x, y) => smoke(fx, x, y, 0, 0, rand(14, 24), 2, 5, CLOUD, 0.3));
    } else if (w === 'plane') {
      along(5, 12, (x, y) => smoke(fx, x, y, 0, 0, rand(20, 34), 1.6, 4.5, CLOUD, 0.55));
    } else if (w === 'driller') {
      if (p.wait) { if (often(fx, 0.5, f)) sparks(fx, 2, p.x, p.y + 22, 1, 4, SPARKS, 2); } else along(8, 20, (x, y) => smoke(fx, x + rand(-6, 6), y, 0, 0, rand(24, 44), 4, 11, STEAM, 0.45));
    } else if (w === 'ice') {
      if (often(fx, 0.35, f)) scatter(fx, 1, E.STAR, p.x, p.y, 8, 0, 0.4, [[2, 2.8, 3.6]], 5, 28, 0.02);
    } else if (w === 'honey') {
      if (often(fx, 0.18, f)) drops(fx, 1, p.x, p.y, 0.4, 0.2, css('#ffb81c'), 2.6);
    } else if (w === 'foam') {
      if (often(fx, 0.12, f)) chips(fx, 1, p.x, p.y - 6, 0.3, 1, [css('#fff6d8')], 2.6, 0.5, E.PUFF, 0.12);
    } else if (w === 'homing') {
      along(10, 8, (x, y) => { const k = fx.add(E.GLOW, x + rand(-2, 2), y + rand(-2, 2), 0, 0, rand(14, 26), 3.4, 1, [1.6, 1, 0.1], 0.7, 0.6); fx.P[k + E.LAYER] = 0; });
    } else if (w === 'vacuum') {
      // Air rushing in.
      if (often(fx, 0.8, f)) { const a = rand(0, 6.3); const d = rand(50, 110); const k = fx.add(E.STREAK, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, -Math.cos(a) * d / 18, -Math.sin(a) * d / 18, 16, 1.6, 0.8, CLOUD, 0.6, 1); fx.P[k + E.FLAGS] = E.ALONG; fx.P[k + E.ASPECT] = 0.8; }
    } else if ((w === 'stampede' || w === 'mouse') && speed > 0.5) {
      if (often(fx, w === 'mouse' ? 0.1 : 0.2, f)) smoke(fx, p.x - p.dir * 10, p.y + 8, -p.dir * rand(0.2, 1), rand(-0.6, -0.1), rand(24, 40), 3, rand(8, 13), [0.55, 0.45, 0.33], 0.5, 1);
    } else if (speed > 5 && !WEAPONS[w]?.hidden) {
      along(14, 8, (x, y) => smoke(fx, x, y, 0, 0, rand(12, 22), 2, 5, CLOUD, 0.25));
    }
  }
}

/** Dust under walking, landing, sliding and flying hamsters. */
function hamsters(fx, f, view) {
  const { sim } = view; const st = fx.state;
  for (const h of sim.s.hams) {
    if (h.dead) continue;
    let was = st.hams.get(h.id);
    if (!was) st.hams.set(h.id, was = { x: h.x, ground: h.ground, vy: 0, walked: 0 });
    const moved = Math.abs(h.x - was.x); const foot = h.y + 11;
    if (h.ground && !was.ground && was.vy > 2.2 && h.y < sim.s.water) dust(fx, sim, h.x, foot, Math.min(12, was.vy * 1.6), 0.6 + was.vy * 0.2);
    else if (h.ground && moved < 20) {
      const ice = sim.T.at(h.x, foot + 2) === 20;
      if (Math.abs(h.slide || 0) > 0.8) { if (often(fx, 0.3, f)) { if (ice) scatter(fx, 1, E.STAR, h.x - Math.sign(h.slide) * 8, foot - 2, 4, 0, 0.6, [[1.6, 2.4, 3.2]], 4.5, 24); else dust(fx, sim, h.x - Math.sign(h.slide) * 8, foot, 1, 0.5); } }
      else if ((was.walked += moved) > 16) { was.walked = 0; dust(fx, sim, h.x - h.face * 8, foot, 1.6, 0.5, 0.4); }
    } else if (h.tumble && Math.hypot(h.vx, h.vy) > 4 && often(fx, 0.45, f)) smoke(fx, h.x - h.vx, h.y - h.vy, 0, 0, rand(20, 34), 3.5, 9, CLOUD, 0.4);
    was.x = h.x; was.ground = h.ground; was.vy = h.vy;
  }
}

export function continuous(fx, R, f, view) {
  const { sim } = view; const s = sim.s; const h = sim.active;
  flames(fx, R, f, s);
  shots(fx, R, f, s);
  hamsters(fx, f, view);
  if (s.drill && h) {
    const x = h.x + s.drill.dx * 17; const y = h.y + s.drill.dy * 17;
    if (often(fx, 0.8, f)) chips(fx, 1, x, y, 1, 3.5, soilAround(fx, sim, x, y, 14), 2.6, 1.6);
    if (often(fx, 0.3, f)) smoke(fx, x - s.drill.dx * 24, y - s.drill.dy * 24, rand(-0.6, 0.6), rand(-0.8, 0.1), rand(30, 50), 5, 14, [0.45, 0.36, 0.27], 0.5, 1);
    if (often(fx, 0.35, f)) sparks(fx, 1, x, y, 1, 3.5, SPARKS, 1);
    fx.sprite(E.GLOW, x, y, 16, 16, 0, WARM, 0.45, 0);
  }
  // Soda jet of the jetpack.
  if (s.ride?.w === 'jetpack' && h && !h.ground && (s.inp.v > 0 || s.inp.m)) {
    const x = h.x - h.face * 12; const y = h.y + 16;
    for (let i = often(fx, 0.7, f); i > 0; i--) drops(fx, 1, x + rand(-3, 3), y, 0.6, -3.5, [0.55, 0.85, 1], 2.6, 0.7);
    if (often(fx, 0.45, f)) smoke(fx, x + rand(-4, 4), y + 6, rand(-0.5, 0.5), rand(1, 2.4), rand(24, 44), 4, rand(10, 16), CLOUD, 0.55);
    if (often(fx, 0.15, f)) scatter(fx, 1, E.BUBBLE, x, y + 8, 6, 0.2, 1, [CLOUD], 3.5, 40, -0.02);
  }
  // Fading lights of blasts and flashes.
  for (const l of fx.state.lights) {
    if (l.t >= l.dur) { l.power = 0; continue; }
    const k = 1 - l.t / l.dur; R.light(l.x, l.y, l.reach * 1.35 * (0.75 + 0.25 * k), l.col, l.power * 1.5 * k * k, 40); l.t += f;
  }
}
