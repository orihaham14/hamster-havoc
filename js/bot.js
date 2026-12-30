// The computer player. It presses the same buttons a person does: act() returns this tick's commands.
//
// To choose a turn it tries things out in a copy of the match (`fork`) that shares the ground but never changes it.
// There the real rules run: it walks and jumps around to see where it can get, fires real weapons from those places,
// and scores what happened. A level decides how much it tries, what it may use, and how much its paws shake.
import { len, clamp } from './sim/core.js';
import { WEAPONS, CORE, ROLES } from './sim/data.js';
import { CARS, enter, stepCar, busy } from './sim/vehicles/index.js';
import { GEAR } from './sim/gear/index.js';

/**
 * err, pow   how far off a shot goes: tenths of a degree, and percent of power
 * walk       ticks it may spend walking before it attacks
 * who        how many hamsters it considers
 * spots      how many places per hamster it considers attacking from
 * angles     how many ways to lob a shell it tries per enemy
 * top        picks at random among this many of its best ideas
 * hide       chance to take cover after attacking
 * team       may use the team's shared special weapons
 * cars       may use vehicles
 * wise       sees through fake crates
 * think      longest time to think, in ticks
 */
export const LEVELS = {
  easy: { name: 'Easy', text: 'Misses a lot, stays close to home and keeps to simple weapons.', err: 60, pow: 9, walk: 240, who: 1, spots: 4, angles: 6, top: 6, hide: 0, team: false, cars: false, wise: false, think: 150 },
  normal: { name: 'Normal', text: 'A fair opponent. Uses special weapons and vehicles, but its aim is shaky.', err: 45, pow: 7, walk: 480, who: 2, spots: 7, angles: 8, top: 4, hide: 0.5, team: true, cars: true, wise: false, think: 240 },
  hard: { name: 'Hard', text: 'Aims well, picks the best hamster for the job and hides afterwards.', err: 9, pow: 1.6, walk: 840, who: 3, spots: 14, angles: 11, top: 1, hide: 1, team: true, cars: true, wise: true, think: 330 },
  expert: { name: 'Expert', text: 'Almost never misses, and roams far for the best shot. Good luck!', err: 0, pow: 0, walk: 1300, who: 4, spots: 22, angles: 14, top: 1, hide: 1, team: true, cars: true, wise: true, think: 420 },
};
export const LEVEL_IDS = Object.keys(LEVELS);

const KIND = {
  bazooka: 'shell', chili: 'shell', ice: 'shell', honey: 'shell', bees: 'shell', cannon: 'shell', broadside: 'shell',
  grenade: 'bounce', walnut: 'bounce', golden: 'bounce', pea: 'line', storm: 'line', rifle: 'line', plane: 'line',
  bat: 'near', glove: 'near', vacuum: 'near', ball: 'roll', mouse: 'roll', homing: 'tap',
  shotgun: 'line', flamer: 'line', atrifle: 'line', mortar: 'shell', gas: 'shell', artillery: 'sky',
  rain: 'sky', airstrike: 'sky', catpaw: 'sky', driller: 'sky', stampede: 'sky',
  keg: 'keg', heal: 'use', medkit: 'use', sentry: 'use', shield: 'use', trap: 'use', fakecrate: 'use',
};
const RANGE = { pea: 620, shotgun: 250, flamer: 165, atrifle: 900, storm: 540, rifle: 1880, plane: 1500, bat: 46, glove: 165, vacuum: 105, ball: 700, mouse: 750, homing: 1300 };
/** What it costs to use something up, in points of damage. */
const COST = { golden: 14, artillery: 18, airstrike: 14, driller: 16, catpaw: 20, stampede: 20, rifle: 3, storm: 3, keg: 4 };
const DEG = 1800 / Math.PI;
const angle = (dx, dy) => (Math.round(Math.atan2(-dy, dx) * DEG) + 3600) % 3600;
const dist = (a, b) => len(a.x - b.x, a.y - b.y);

// ---- the copy to try things in -----------------------------------------------------------

/** A copy of one thing in the match. `jam` is the only list every body may carry. */
const copy = (o) => { const q = { ...o }; if (q.jam) q.jam = q.jam.slice(); return q; };
function fork(sim) {
  const g = Object.create(sim); const s = sim.s;
  g.s = {
    ...s, inp: { m: 0, v: 0 }, hams: s.hams.map((h) => Object.assign(copy(h), { items: h.items.slice() })), props: s.props.map(copy), crates: s.crates.map(copy),
    gas: s.gas.map(copy), cars: s.cars.map((c) => Object.assign(copy(c), { hits: c.hits.slice() })), stock: s.stock.map((t) => ({ ...t })), shotsFlying: [], flames: [], pops: [], foams: [], falls: [], cuts: [], loose: [], ops: [], burst: null, rng: (Math.random() * 2 ** 31) | 0,
  };
  g.town = { shake() {}, blast() {} };
  g.emit = g.settle = g.change = g.crater = g.coat = () => {};
  g.explode = (x, y, ...a) => { g.last = { x, y }; sim.constructor.prototype.explode.call(g, x, y, ...a); };
  return g;
}
/** Runs a copy until everything that was set in motion has come to rest. */
function run(g, max = 700) {
  const s = g.s; const alive = (p) => !p.gone;
  for (let t = 0; t < max; t++) {
    s.tick++; let moving = false;
    if (s.burst) { moving = true; g.stepBurst(true); }
    for (const p of s.shotsFlying.slice()) if (!p.gone) { g.stepShot(p); moving = true; }
    for (const h of s.hams) if (!h.dead && !h.in && !h.ground) { g.stepHam(h); moving = true; }
    for (const p of s.props) if (!p.gone && (p.trig || !p.ground)) { g.stepProp(p); moving = true; }
    for (const c of s.cars) if (!c.gone && !c.ground) { stepCar(g, c); moving = true; }
    if (s.flames.length) { moving = moving || s.flames.some((f) => !f.ground); for (const f of s.flames) if (!f.ground) g.stepFlame(f); g.heat(); s.flames = s.flames.filter(alive); }
    if (s.shotsFlying.some((p) => p.gone)) s.shotsFlying = s.shotsFlying.filter(alive);
    if (s.props.some((p) => p.gone)) s.props = s.props.filter(alive);
    if (!moving) return;
  }
}

// ---- walking ---------------------------------------------------------------------------------

const STATE = ['x', 'y', 'vx', 'vy', 'face', 'ground', 'tumble', 'soft', 'slide', 'boing', 'in', 'hp'];
const stateOf = (h) => ({ ...Object.fromEntries(STATE.map((k) => [k, h[k]])), items: h.items.slice() });
/** The buttons to press on tick i of a leg. A leg is { m, j, late, u }: walk, jump, steer only once in the air, use. */
function presses(leg, i, was) {
  const out = []; const m = i === 0 && leg.late ? 0 : leg.m;
  if (m !== was) out.push(['m', m]);
  if (i === 0 && leg.j) out.push(['j']); if (i === 0 && leg.u) out.push(['u']);
  return out;
}
const HOPS = [[-1, 0], [1, 0], [-1, 1], [1, 1]];

/** Finds the places a hamster can get to within `max` ticks. Never hurts itself on the way. */
function* roam(sim, id, max, L, root, most = 420) {
  const g = fork(sim); const s = g.s; const h = s.hams[id]; let bad = false;
  s.active = id; if (s.phase === 'play') { s.moved = false; }
  g.hurt = g.kill = () => { bad = true; };
  const mines = s.props.filter((p) => p.kind === 'trap' || (p.kind === 'fakecrate' && p.team !== h.team && L.wise));
  const springs = s.props.filter((p) => p.kind === 'trampoline'); const crates = s.crates;
  const hotGear = s.gear.filter((q) => GEAR[q.kind].heat);
  const hot = () => sim.s.flames.some((f) => len(f.x - h.x, f.y - 5 - h.y) < 21) || hotGear.some((q) => GEAR[q.kind].heat(g, q, h));
  const key = () => `${Math.round(h.x / 13)},${Math.round(h.y / 13)}`;
  Object.assign(h, root.st, { items: root.st.items.slice() }); root.got = root.got || []; const wasHot = hot();
  const seen = new Set([key()]); const open = [root]; const out = [root]; const cars = new Set();
  const go = (from, leg) => {
    Object.assign(h, from.st, { items: from.st.items.slice() }); const got = from.got.slice(); bad = false; s.rides = 0; h.jam = null;
    s.crates = crates.filter((c) => !got.includes(c.id)); s.props = springs; s.inp.m = 0; const top = leg.j ? 300 : 14; let n = 0;
    for (; n < 300; n++) {
      if (leg.u) { enter(g, h, s.cars.find((c) => c.id === leg.u)); n = 1; break; }
      s.inp.m = n === 0 && leg.late ? 0 : leg.m;
      if (n === 0 && leg.j) g.jump(h);
      s.tick++; g.stepHam(h); for (const p of springs) g.stepProp(p);
      if (h.y > s.water - 14 || h.x < 12 || h.x > g.T.w - 12 || (!wasHot && hot())) bad = true;
      for (const p of mines) if (len(p.x - h.x, p.y - h.y) < 40) bad = true;
      for (const c of s.crates) {
        if (got.includes(c.id) || len(h.x - c.x, h.y - c.y) > 24) continue;
        if (c.item === 'heal') h.hp = Math.min(h.max, h.hp + 30); else if (g.room(h) > 0) h.items.push(c.item); else continue;
        got.push(c.id);
      }
      if (bad) return;
      if (h.ground && (leg.j ? n > 0 : n + 1 >= top)) { n++; break; }
    }
    if (!h.ground || n >= 300) return;
    const k = leg.u ? `car${leg.u}` : key(); if (seen.has(k) || from.t + n > max) return;
    seen.add(k); const node = { parent: from, leg, n, t: from.t + n, st: stateOf(h), got }; out.push(node); if (!leg.u) open.push(node);
  };
  while (open.length && out.length < most) {
    let b = 0; for (let i = 1; i < open.length; i++) if (open[i].t < open[b].t) b = i;
    const node = open.splice(b, 1)[0]; const before = out.length;
    if (!node.st.in) for (const m of [-1, 1]) go(node, { m });
    yield;
    // Jumping is worth a try where walking is blocked, and now and then elsewhere.
    if (node.st.in || node === root || out.length - before < 2 || out.length % 4 === 0) { for (const [m, late] of HOPS) go(node, { m, j: 1, late }); if (node.st.in) go(node, { m: 0, j: 1 }); yield; }
    if (L.cars && !node.st.in && s.phase === 'play') {
      Object.assign(h, node.st); s.rides = 2; const c = !g.usable() && g.boardable();
      if (c && !cars.has(c.id) && c.kind !== 'heli' && (c.ammo > 0 || c.kind === 'boat')) { cars.add(c.id); go(node, { m: 0, u: c.id }); }
    }
  }
  return out;
}
const legs = (node) => { const out = []; for (let n = node; n?.parent; n = n.parent) out.unshift(n); return out; };

// ---- the player ---------------------------------------------------------------------------------

export class Bot {
  constructor(level, rand = Math.random) { this.L = LEVELS[level] || LEVELS.normal; this.rand = rand; this.turn = -1; this.todo = []; this.goal = null; }
  gauss() { return (this.rand() + this.rand() + this.rand() + this.rand() - 2) * 1.73; }

  /** The buttons to press this tick. `ms` is how long it may think about it now. */
  act(sim, ms = 7) {
    const s = sim.s;
    if (s.phase !== 'play' && s.phase !== 'retreat') return [];
    if (s.turn !== this.turn) { this.turn = s.turn; this.m = 0; this.tries = 0; this.after = false; this.begin(sim, this.wholeTurn(sim)); }
    try {
      if (this.job) {
        const end = performance.now() + ms; this.hurry = s.tick - this.since > this.limit;
        let r; do r = this.job.next(); while (!r.done && (this.hurry || performance.now() < end));
        if (!r.done) return [];
        this.job = null; this.todo = r.value; this.i = 0; this.pause = 12;
      }
      if (this.pause > 0) { this.pause--; return []; }
      while (this.todo.length) {
        const out = this.todo[0](this.i++);
        if (out === null) { this.todo.shift(); this.i = 0; continue; }
        for (const c of out) if (c[0] === 'm') this.m = c[1];
        return out;
      }
      return [['e']];
    } catch (e) { console.error('The bot gives up this turn', e); this.job = null; this.todo = []; return [['m', 0], ['e']]; }
  }
  begin(sim, job, limit) { this.job = job; this.since = sim.s.tick; this.limit = limit || Math.min(this.L.think, sim.s.timer * 0.35); this.todo = []; this.i = 0; this.hurry = false; }

  // ---- deciding ---------------------------------------------------------------------------------

  /** A copy of the match with a hamster moved to a place it can reach. */
  at(sim, id, node) {
    const g = fork(sim); const s = g.s; const h = s.hams[id]; const seat = h.in; s.active = id;
    if (seat && !node.st.in) { const c = s.cars.find((q) => q.id === seat); if (c) c.by = -1; }
    Object.assign(h, node.st, { items: node.st.items.slice() }); s.weapon = 'bazooka';
    if (node.st.in) { const c = s.cars.find((q) => q.id === node.st.in); if (node.st.in !== seat) { h.in = 0; enter(g, h, c); } s.weapon = CARS[c.kind].weapon; }
    return g;
  }

  /** What became of everyone, in points: about one per health lost by the enemy. */
  score(sim, g, team) {
    let v = 0; const left = [0, 0];
    sim.s.hams.forEach((o, i) => {
      if (o.dead) return;
      const h = g.s.hams[i]; const down = h.dead || h.hp <= 0; const d = down ? o.hp : o.hp - h.hp; if (!down) left[o.team]++;
      if (o.team !== team) v += d + (down ? 40 : 0); else v -= d > 0 ? d * (i === g.s.active ? 1.5 : 1.2) + (down ? 60 : 0) : d * 0.65;
    });
    if (!left[1 - team]) v += 300; if (!left[team]) v -= 500;
    sim.s.cars.forEach((o, i) => { const c = g.s.cars[i]; const by = sim.s.hams[o.by]; const d = o.hp - (c.gone ? 0 : c.hp); if (d > 0 && by) v += by.team !== team ? d * 0.6 + (c.gone ? 12 : 0) : -d * 0.5; });
    for (const p of sim.s.props) if (p.kind === 'sentry' && !g.s.props.some((q) => q.id === p.id && q.hp > 0)) v += p.team === team ? -15 : 15;
    return v;
  }

  /** How good a place is, before thinking of any attack. */
  place(sim, h, node) {
    const s = sim.s; const { x, y } = node.st; let v = -node.t * 0.004;
    const foes = sim.alive(1 - h.team); const near = Math.min(...foes.map((o) => len(o.x - x, o.y - y)));
    // Far from everyone, getting closer matters more than anything lying around.
    v -= Math.min(near, 600) / 300 + Math.max(0, near - 600) / 45;
    for (const id of node.got || []) { const c = s.crates.find((q) => q.id === id); v += c?.item === 'heal' ? Math.min(30, h.max - h.hp) * 0.5 : 8; }
    if (!this.L.wise) for (const p of s.props) if (p.kind === 'fakecrate' && p.team !== h.team && len(p.x - x, p.y - y) < 40) v += 12;
    if (sim.room(h) > 0 && s.bowls.some((b) => !b.rest && len(b.x - x, b.y - y) < 32)) v += 7;
    if (!node.st.in && s.gas.some((g) => len(g.x - x, g.y - y) < WEAPONS.gas.r + 8)) v -= 12;
    if (y > s.water - 70) v -= s.round > 7 ? 25 : 5;
    return v;
  }

  /** Ways to aim weapon w from where the copy's active hamster stands. */
  aims(g, w) {
    const h = g.active; const L = this.L; const W = WEAPONS[w]; const kind = KIND[w]; const y0 = h.y - 3; const out = []; const s = g.s;
    const reach = RANGE[w] || 2600; const foes = g.alive(1 - h.team).map((o) => ({ x: o.x, y: o.y, d: dist(o, h) })).filter((o) => o.d < reach).sort((a, b) => a.d - b.d);
    if (kind === 'use') return [{ a: h.face > 0 ? 0 : 1800, p: 100, tx: Math.round(h.x + h.face * 50), ty: Math.round(h.y - 4) }];
    if (kind === 'keg') return foes.some((o) => o.d < 95) ? [{ a: 0, p: 100 }] : [];
    for (const o of foes.slice(0, kind === 'sky' ? 8 : 5)) {
      const dx = o.x - h.x; const dy = o.y - y0; const side = dx >= 0 ? 1 : -1; const flat = side > 0 ? 0 : 1800;
      if (kind === 'line') { if (w === 'atrifle' || g.T.ray(h.x, y0, dx / o.d, dy / o.d, o.d - 14) < 0) out.push({ a: angle(dx, dy), p: 100 }); } else if (kind === 'near') {
        for (const up of [0, 250, 500]) out.push({ a: (angle(dx, dy) + side * up + 3600) % 3600, p: 100 });
      } else if (kind === 'roll') { if (Math.abs(dy) < 260 && !out.some((q) => q.a === flat)) out.push({ a: flat, p: 100 }); } else if (kind === 'tap') out.push({ a: flat, p: 100, tx: o.x, ty: o.y }); else if (kind === 'sky') {
        for (const a of W.flip ? [0, 1800] : [0]) for (const off of w === 'catpaw' ? [0, -50, 50] : [0]) out.push({ a, p: 100, tx: o.x + off, ty: o.y });
      } else {
        const v1 = W.speed * (g.map.throw || 1); const grav = g.gravity; const wind = W.wind ? g.wind * 0.0042 * (h.role === 'sniper' ? 0.5 : 1) : 0; const mz = W.muzzle || 16;
        const many = w === 'bees' ? 4 : kind === 'bounce' ? Math.ceil(L.angles * 0.6) : L.angles;
        for (let i = 0; i < many; i++) {
          const e = Math.round(-150 + (1000 * (i + this.rand() * 0.6)) / many); const a = side > 0 ? (e + 3600) % 3600 : 1800 - e;
          const c = Math.cos(a / DEG); const q = Math.sin(a / DEG); const X = dx - c * mz; const Y = -dy - q * mz;
          let t = 0; let v = 0; let ok = true;
          for (let k = 0; k < 3 && ok; k++) {
            const x = X - wind * t * 0.5; const y = Y + grav * t * 0.5; const tt = (2 * (q * x - c * y)) / (q * wind + c * grav);
            if (!(tt > 1)) { ok = false; break; }
            t = Math.sqrt(tt); v = (c * x + q * y - 0.5 * tt * (c * wind - q * grav)) / t;
          }
          const p = Math.round((v / v1) * 100); if (!ok || p < 8 || p > 100) continue;
          if (kind === 'bounce') { const f = Math.ceil((t + 4) / 60); if (W.fuse ? f > 5 : t > W.delay) continue; out.push({ a, p, fuse: Math.max(1, f) }); if (p > 30) out.push({ a, p: Math.round(p * 0.86), fuse: Math.min(5, f + 1) }); } else out.push({ a, p });
        }
      }
    }
    return out.map((o) => ({ fuse: 3, tx: 0, ty: 0, ...o, w, tx: Math.round(clamp(o.tx || 0, 0, g.T.w)), ty: Math.round(o.ty || 0) }));
  }

  /** Fires in the copy and says how it went. */
  shoot(sim, g, id, shot) {
    const s = g.s; const h = s.hams[id]; const { w } = shot; const team = h.team; s.weapon = w;
    if (!g.canUse(w)) return -1e9;
    const foes = g.alive(1 - team);
    const seen = (r) => foes.filter((o) => { const d = dist(o, h); return d < r && sim.T.ray(h.x, h.y - 6, (o.x - h.x) / (d || 1), (o.y - h.y + 6) / (d || 1), d - 12) < 0; }).length;
    if (w === 'sentry') return seen(370) ? 22 : 2;
    if (w === 'shield') return 4 + 3 * g.alive(team).filter((o) => o.id !== id && dist(o, h) < 125).length;
    if (w === 'trap') return foes.some((o) => dist(o, h) < 190) ? 12 : 3;
    if (w === 'fakecrate') return WEAPONS.fakecrate.fits(g, shot.tx, shot.ty) ? (foes.some((o) => dist(o, h) < 500) ? 13 : 7) : -1e9;
    if (w === 'driller') { const holes = []; const T = sim.T; g.T = Object.create(T); g.crater = (x, y, r) => holes.push([x, y, r]); g.T.solid = (x, y) => T.solid(x, y) && !holes.some((o) => len(o[0] - x, o[1] - y) < o[2]); }
    g.last = null; g.fire(h, shot.a, shot.p, shot.fuse, shot.tx, shot.ty);
    for (let i = 0; i < 4 && s.locked === w; i++) g.fire(h, shot.a, shot.p, shot.fuse, shot.tx, shot.ty);
    if (w === 'keg') { h.x += 9000; h.y = -9000; h.ground = true; } // it will have run away by then
    run(g);
    let v = this.score(sim, g, team) - (COST[w] ?? (CORE.includes(w) ? 0 : 2));
    if (w === 'honey' || w === 'ice') v += v > 5 ? 3 : 0;
    if (w === 'gas') for (const o of foes) if (!o.in && s.gas.some((q) => dist(o, q) < WEAPONS.gas.r)) v += 9; // it goes on hurting
    // Nobody in reach: at least dig towards somebody.
    if (v === 0 && g.last && w === 'bazooka') v = Math.max(0.1, 4 - Math.min(...foes.map((o) => dist(o, g.last))) / 120);
    return v;
  }
  weapons(g) {
    const h = g.active; if (h.in) return [g.s.weapon].filter((w) => KIND[w] && g.canUse(w));
    const all = new Set([...CORE, ROLES[h.role].sig, ...h.items, ...(this.L.team ? Object.keys(g.s.stock[h.team]) : [])]);
    return [...all].filter((w) => KIND[w] && g.canUse(w));
  }

  *attacks(sim, id, node, base, drive) {
    const g0 = drive ? drive.g : this.at(sim, id, node); const first = !node.parent;
    for (const w of this.weapons(g0)) {
      // Things that fall from the sky work the same from anywhere.
      if (KIND[w] === 'sky' && !first) continue;
      if (w === 'keg' && !(yield* this.escape(sim, id, node))) continue;
      for (const shot of this.aims(g0, w)) {
        const g = drive ? fork(drive.g) : this.at(sim, id, node); const v = this.shoot(sim, g, id, shot);
        if (v > -500) this.offer({ v: v + base, gain: v, id, node, shot, drive });
        yield; if (this.hurry && this.ideas.length) return;
      }
    }
  }
  *escape(sim, id, node) {
    if (node.flee === undefined) { const all = yield* roam(sim, id, 225, { ...this.L, cars: false }, { st: node.st, t: 0 }, 90); node.flee = all.some((n) => len(n.st.x - node.st.x, n.st.y - node.st.y) > 135); }
    return node.flee;
  }
  /** Keeps the best idea for each weapon and place. */
  offer(i) {
    const same = this.ideas.findIndex((o) => o.id === i.id && o.node === i.node && o.shot?.w === i.shot?.w && o.drive === i.drive);
    if (same < 0) this.ideas.push(i); else if (this.ideas[same].v < i.v) this.ideas[same] = i;
  }

  /** Drives a vehicle both ways, to shoot from elsewhere or to run someone over. */
  *drives(sim, id, node, base) {
    const time = sim.s.timer - node.t - 420;
    for (const m of [-1, 1]) for (const nitro of [0, 1]) {
      const g = this.at(sim, id, node); const s = g.s; const h = s.hams[id]; const c = g.carOf(h); if (!c) return; const K = CARS[c.kind];
      if (nitro && K.weapon !== 'nitro') continue;
      const armed = !!KIND[K.weapon]; const before = s.hams.map((o) => o.hp); c.fuel = Math.min(c.fuel, K.fuel); let hit = 0; const x0 = c.x; let mark = c.x;
      s.inp.m = m; if (nitro) { c.face = h.face = m; s.weapon = 'nitro'; g.fire(h, m > 0 ? 0 : 1800, 100, 3, 0, 0); }
      for (let t = 1; t < Math.min(K.fuel, time); t++) {
        s.tick++; stepCar(g, c); for (const o of s.hams) if (!o.dead && !o.in && !o.ground) g.stepHam(o);
        if (c.gone || h.dead || h.in !== c.id) break;
        if (g.s.props.some((p) => p.kind === 'trap' && len(p.x - c.x, p.y - c.y) < 40)) break;
        if (t % 12 === 0) yield;
        if (armed) {
          if (t % 60 || Math.abs(c.x - mark) < 25) continue; mark = c.x;
          const rest = fork(g); rest.s.inp.m = 0; const q = rest.s.cars.find((o) => o.id === c.id); let n = 0;
          for (; n < 150 && busy(q) && !q.gone; n++) stepCar(rest, q);
          if (q.gone || busy(q) || rest.s.hams[id].dead) break;
          const there = this.place(sim, h, { st: rest.s.hams[id], t: node.t + t, got: [] }) - 1; this.offer({ v: there, gain: 0, id, node, drive: { m, t, g: rest } });
          yield* this.attacks(sim, id, node, there, { m, t, g: rest });
        } else {
          if (!hit && s.hams.some((o) => o.id !== id && o.hp < before[o.id])) hit = t;
          if (hit && t === hit + 24) {
            const rest = fork(g); rest.s.inp.m = 0; const q = rest.s.cars.find((o) => o.id === c.id);
            for (let n = 0; n < 200; n++) { if (!q.gone) stepCar(rest, q); for (const o of rest.s.hams) if (!o.dead && !o.in && !o.ground) rest.stepHam(o); }
            const v = this.score(sim, rest, h.team) - (nitro ? 1 : 0); if (!rest.s.hams[id].dead) this.offer({ v: v + base, gain: v, id, node, drive: { m, t, nitro, ram: 1 } });
          }
        }
        if (this.hurry) return;
      }
    }
  }

  *wholeTurn(sim) {
    const { L } = this; const s = sim.s; this.ideas = [];
    const foes = sim.alive(1 - s.team); const line = sim.alive(s.team).filter((h) => h.id === s.active || sim.canPick(h.id));
    const close = (h) => Math.min(...foes.map((o) => dist(o, h)));
    // The one whose turn it is, then those closest to trouble.
    const who = [s.hams[s.active], ...line.filter((h) => h.id !== s.active).sort((a, b) => close(a) - close(b))].slice(0, L.who);
    const max = Math.min(L.walk, s.timer - this.limit - 560); const teams = [];
    for (const h of who) { const root = { st: stateOf(h), t: 0, got: [] }; teams.push({ h, root }); this.offer({ v: this.place(sim, h, root) - 3, gain: 0, id: h.id, node: root }); yield* this.attacks(sim, h.id, root, this.place(sim, h, root)); }
    for (const q of teams) {
      if (this.hurry) break;
      const { h, root } = q; const all = max > 30 ? yield* roam(sim, h.id, max, L, root) : [root];
      const rated = all.slice(1).map((n) => ({ n, v: this.place(sim, h, n) + this.rand() * 6 + (n.leg.u ? 30 : 0) })).sort((a, b) => b.v - a.v);
      q.spots = []; for (const r of rated) if (q.spots.length < L.spots && q.spots.every((o) => o.st.in || r.n.st.in || len(o.st.x - r.n.st.x, o.st.y - r.n.st.y) > 44)) q.spots.push(r.n);
      if (h.in) q.spots.unshift(root);
    }
    for (let i = 0; i <= L.spots; i++) for (const { h, spots } of teams) {
      const n = spots?.[i]; if (!n || this.hurry) continue;
      const base = this.place(sim, h, n); this.offer({ v: base - 1, gain: 0, id: h.id, node: n });
      if (n.parent) yield* this.attacks(sim, h.id, n, base);
      if (n.st.in && L.cars) yield* this.drives(sim, h.id, n, base);
    }
    return yield* this.settleOn(sim);
  }

  /** Tries the best ideas again with shaky paws, and takes one that still works. */
  *settleOn(sim) {
    const { L } = this; const ideas = this.ideas.sort((a, b) => b.v - a.v).slice(0, 12);
    for (const i of ideas) {
      if (!i.shot || i.drive || !['shell', 'bounce', 'line'].includes(KIND[i.shot.w])) continue;
      let sum = i.gain * 2; const tries = this.hurry ? 2 : 4;
      for (let k = 0; k < tries; k++) { const g = this.at(sim, i.id, i.node); sum += this.shoot(sim, g, i.id, this.shaky(i.shot, 0.7)); yield; }
      i.v += sum / (tries + 2) - i.gain;
    }
    ideas.sort((a, b) => b.v - a.v);
    const good = ideas.filter((i) => i.v > ideas[0].v - Math.max(3, ideas[0].gain * 0.6)).slice(0, L.top);
    const best = good[Math.floor(this.rand() * good.length)] || ideas[0];
    return best ? this.script(sim, best) : [];
  }
  /** The same shot, as this level would really take it. */
  shaky(shot, k = 1) {
    const L = this.L; const e = Math.max(L.err, k < 1 ? 4 : 0) * k * this.gauss(); const far = KIND[shot.w] === 'sky' || KIND[shot.w] === 'tap' ? L.err * 1.5 * this.gauss() : 0;
    const steady = ['use', 'keg', 'roll', 'sky'].includes(KIND[shot.w]);
    return { ...shot, a: steady ? shot.a : (Math.round(shot.a + e) + 3600) % 3600, p: Math.round(clamp(shot.p + L.pow * k * this.gauss(), 5, 100)), tx: shot.tx ? Math.round(shot.tx + far) : shot.tx };
  }

  // ---- doing ----------------------------------------------------------------------------------------

  script(sim, { id, node, shot, drive }) {
    const steps = [];
    if (id !== sim.s.active) steps.push((i) => (i === 0 ? [['s', id]] : i < 25 ? [] : null));
    steps.push(...this.follow(sim, node));
    if (drive) {
      steps.push((i) => {
        const car = sim.carOf(sim.active); if (!car) return null;
        if (i === 0) return drive.nitro ? [['a', drive.m > 0 ? 0 : 1800, 0], ['w', 'nitro'], ['f', drive.m > 0 ? 0 : 1800, 100, 3, 0, 0], ['m', drive.m]] : [['m', drive.m]];
        if (i < drive.t) return [];
        return i === drive.t ? [['m', 0]] : busy(car) && i < drive.t + 200 ? [] : null;
      });
    }
    if (shot) steps.push(...this.trigger(sim, shot));
    steps.push(() => { if (sim.s.phase === 'play') return [['e']]; this.takeCover(sim); return []; });
    return steps;
  }

  follow(sim, node) {
    const path = legs(node); let lost = false;
    const steps = path.map((n) => (i) => {
      if (lost) return null;
      if (i < n.n) return presses(n.leg, i, this.m);
      const h = sim.active;
      if (len(h.x - n.st.x, h.y - n.st.y) < 9 && h.in === n.st.in) return null;
      // Something was in the way. Think again from here.
      lost = true; const s = sim.s; this.tries++;
      if (s.phase !== 'play') { this.todo = [() => [['m', 0], ['e']]]; return []; }
      this.todo = [(j) => (j === 0 ? [['m', 0]] : sim.active.ground || j > 200 ? (this.begin(sim, this.again(sim), 60), []) : [])]; this.i = 0;
      return [['m', 0]];
    });
    steps.push((i) => (i === 0 && this.m ? [['m', 0]] : i < 8 ? [] : null));
    return steps;
  }
  /** Lost the way: attack from here, or walk on once more. */
  *again(sim) {
    const s = sim.s; const h = sim.active; this.ideas = []; const root = { st: stateOf(h), t: 0, got: [] };
    this.offer({ v: 0, gain: 0, id: h.id, node: root }); yield* this.attacks(sim, h.id, root, 0);
    if (this.tries < 3 && s.timer > 700) {
      const all = yield* roam(sim, h.id, Math.min(this.L.walk / 2, s.timer - 600), this.L, root, 160);
      for (let k = 1; k < all.length; k += Math.ceil(all.length / 5)) yield* this.attacks(sim, h.id, all[k], this.place(sim, h, all[k]) - this.place(sim, h, root));
    }
    return yield* this.settleOn(sim);
  }

  /** Turns towards the target, holds Fire for as long as it takes, and lets go. */
  trigger(sim, want) {
    const W = WEAPONS[want.w]; const shot = this.shaky(want); const turn = 34; const hold = W.kind === 'throw' ? Math.ceil((shot.p * 60) / 85) : 12; let from = null;
    const fire = () => [['w', shot.w], ['f', shot.a, shot.p, shot.fuse, shot.tx, shot.ty]];
    return [(i) => {
      const s = sim.s; if (s.phase !== 'play') return null;
      if (i === 0) { from = s.aim; return [['w', shot.w]]; }
      if (i <= turn) { const d = ((shot.a - from + 5400) % 3600) - 1800; const k = i / turn; return i % 3 && i < turn ? [] : [['a', (Math.round(from + d * k * k * (3 - 2 * k)) + 3600) % 3600, 0]]; }
      if (i < turn + hold) return W.kind === 'throw' && i % 3 === 0 ? [['a', shot.a, Math.min(shot.p, Math.round(((i - turn) * 85) / 60))]] : [];
      if (s.locked === shot.w) return i % 28 ? [] : fire();
      if (sim.canUse(shot.w) && !(s.locked && s.locked !== shot.w)) return i % 28 && i > turn + hold ? [] : fire();
      return i > turn + hold + 90 || s.acted ? null : [];
    }, (i) => (sim.s.pilot || sim.s.burst ? [] : i < 10 ? [] : null)];
  }

  takeCover(sim) {
    if (this.after || this.rand() > this.L.hide && !this.danger(sim, sim.active) || sim.active.in) { this.todo = [(i) => (sim.s.pilot || sim.s.burst || i < 40 ? [] : [['e']])]; this.i = 0; return; }
    this.after = true; this.begin(sim, this.cover(sim), 50);
  }
  danger(sim, p) {
    let v = 0; const s = sim.s;
    for (const q of s.shotsFlying) if (q.fuse > 0 && ['bounce', 'keg'].includes(KIND[q.w])) v += 60 * Math.max(0, 1 - len(q.x - p.x, q.y - p.y) / 145);
    for (const q of s.props) if (q.kind === 'trap') v += len(q.x - p.x, q.y - p.y) < 44 ? 60 : 0;
    return v;
  }
  *cover(sim) {
    const s = sim.s; const h = sim.active; const foes = sim.alive(1 - h.team); const root = { st: stateOf(h), t: 0, got: [] };
    // Its own fresh trap is not armed yet, so it may still walk away from it.
    const mine = s.props.filter((p) => p.kind === 'trap' && p.arm > 0); const g = Object.create(sim); g.s = { ...s, props: s.props.filter((p) => !mine.includes(p)) };
    const all = yield* roam(g, h.id, Math.max(0, s.timer - 70), { ...this.L, cars: false }, root, 150);
    const rate = (n) => {
      const { x, y } = n.st; let v = this.place(sim, h, n) * 0.6 - this.danger(sim, n.st);
      for (const o of foes) { const d = len(o.x - x, o.y - y); v += Math.min(d, 500) / 100; if (d < 900 && sim.T.ray(o.x, o.y - 6, (x - o.x) / d, (y - o.y + 6) / d, d - 12) < 0) v -= 6; }
      // A roof is good against shells.
      if (sim.T.ray(x, y - 14, 0, -1, 200) > 0) v += 3;
      return v;
    };
    let best = root; let bv = rate(root) + 2; for (const n of all) { const v = rate(n); if (v > bv) { bv = v; best = n; } }
    return [...this.follow(sim, best), () => [['e']]];
  }
}
