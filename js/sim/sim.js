import { dsin, dcos, rnd, rint, clamp, len, hashString } from './core.js';
import { MAPS, makeMap, standing, spread, fronts } from './maps.js';
import { FOAM, WOOD, ICE, BOUNCE, HONEY } from './terrain.js';
import { Town } from './buildings.js';
import { Loose } from './loose.js';
import { GEAR } from './gear/index.js';
import { CARS, carOf, boardable, enter, eject, leave, hitCar, refuel, stepCar, busy as carBusy, park } from './vehicles/index.js';
import { WEAPONS, ROLES, CORE, LOOT, BIG_LOOT, STOCK, NAMES, RULES } from './data.js';

const R = RULES.radius;

/**
 * One match. `s` is plain JSON (it is what gets sent to a player who
 * reconnects); the terrain is rebuilt from the map seed plus `s.ops`.
 */
export class Sim {
  /** cfg: {map, seed, size, time, close (only for the camera), teams:[{name, roles:[]},{…}]} */
  constructor(cfg, saved) {
    this.cfg = cfg;
    this.map = MAPS[cfg.map];
    this.T = makeMap(cfg.map, cfg.seed);
    this.ev = [];
    this.town = new Town(this); this.loose = new Loose(this);
    if (saved) {
      this.s = saved;
      for (const op of saved.ops) this.T.apply(op);
      this.boxes();
    } else {
      this.s = this.setup();
      this.map.setup?.(this);
      this.boxes();
      this.beginTurn();
    }
  }

  setup() {
    const { cfg, T } = this;
    const s = {
      tick: 0, turn: 0, round: 1, team: 0, active: -1, last: [-1, -1], rng: (cfg.seed ^ 0x5bd1e995) | 0,
      phase: 'play', timer: 0, wait: 0, still: 0, water: T.h - 42, winds: [], winner: -1,
      moved: false, acted: false, locked: '', shots: 0, digs: 0, planks: 0, grabs: 0, weapon: 'bazooka', aim: 300, power: 0,
      inp: { m: 0, v: 0 }, hams: [], shotsFlying: [], props: [], crates: [], bowls: [], ops: [], burst: null, rope: null, drill: null, id: 1,
      flames: [], pops: [], foams: [], gear: [], cars: [], rammed: 0, pilot: 0, steer: -1, rides: 0, sentried: false, hazard: false,
      stock: [{ ...STOCK }, { ...STOCK }], ride: null, map: {}, blds: this.town.fresh(), falls: [], cuts: [], loose: [], dust: 0, gas: [],
    };
    this.s = s;
    for (const g of this.map.gear || []) s.gear.push({ id: s.id++, ...g });
    this.boxes();
    s.team = rnd(s) < 0.5 ? 0 : 1;
    for (let i = 0; i < 4; i++) s.winds.push(this.newWind());
    const spots = standing(T, s.water);
    const n = cfg.size;
    const at = this.map.sides ? [] : this.map.big ? fronts(s, spots, n) : spread(s, spots, n * 2);
    const first = rint(s, 0, 1);
    for (let i = 0; i < n * 2; i++) {
      const t = (i + first) % 2;
      const k = Math.floor(i / 2);
      const role = cfg.teams[t].roles[k];
      if (this.map.sides) {
        // Each team starts on its own side.
        const [x0, x1] = this.map.sides[t]; const home = spots.filter(([x]) => x >= x0 && x <= x1);
        let best = home[0]; let far = -1;
        for (let j = 0; j < 24; j++) { const p = home[rint(s, 0, home.length - 1)]; const d = Math.min(...at.map(([a, b]) => len(a - p[0], b - p[1])), 220); if (d > far) { far = d; best = p; } }
        at.push(best);
      }
      const hp = ROLES[role].hp;
      s.hams.push({
        id: i, team: t, k, role, name: NAMES[t][k], hp, max: hp, x: at[i][0], y: at[i][1], vx: 0, vy: 0, face: at[i][0] < T.w / 2 ? 1 : -1,
        ground: true, tumble: false, items: [], cd: 0, shield: false, dead: false, hot: false, burnt: 0, soft: false, slide: 0, boing: 0, in: 0,
      });
    }
    // Both teams start with the same items.
    for (let k = 0; k < n; k++) {
      const a = this.loot(); let b = this.loot();
      for (let i = 0; i < 9 && b === a; i++) b = this.loot();
      for (const h of s.hams) if (h.k === k) h.items.push(a, b);
    }
    const free = spots.filter(([x, y]) => s.hams.every((h) => len(h.x - x, h.y - y) > 90) && s.gear.every((g) => len(g.x - x, g.y - y) > 60));
    const mid = free.filter(([x]) => Math.abs(x - T.w / 2) < T.w * 0.13);
    if (mid.length) s.bowls.push({ x: 0, y: 0, rest: 0, big: true });
    s.bowls.push({ x: 0, y: 0, rest: 0, big: false }, { x: 0, y: 0, rest: 0, big: false });
    if (this.map.big) s.bowls.push({ x: 0, y: 0, rest: 0, big: false }, { x: 0, y: 0, rest: 0, big: false });
    const sides = [free.filter(([x]) => x < T.w * 0.36), free.filter(([x]) => x > T.w * 0.64)];
    let side = 0;
    for (const b of s.bowls) {
      const from = b.big ? mid : sides[side++ % 2];
      const p = (from.length ? from : free)[Math.floor(rnd(s) * (from.length || free.length))];
      b.x = p[0]; b.y = p[1];
    }
    const spare = free.filter(([x, y]) => s.bowls.every((b) => len(b.x - x, b.y - y) > 80));
    const { barrels = this.map.big ? 7 : 4, traps = this.map.big ? 5 : 3 } = this.map;
    spread(s, spare, barrels + traps).forEach(([x, y], i) => this.addProp(i < barrels ? 'barrel' : 'trap', x, y, -1));
    park(this);
    return s;
  }

  newWind() { return rint(this.s, -10, 10); }
  get wind() { return this.s.winds[0]; }
  get gravity() { return this.map.gravity || RULES.gravity; }
  get active() { return this.s.hams[this.s.active]; }
  weapon(id) { return WEAPONS[id]; }
  /** The vehicle a hamster sits in, and the one the active hamster could climb into. */
  carOf(h) { return carOf(this, h); }
  boardable() { return boardable(this); }
  eject(h) { eject(this, h); }
  hitCar(c, dmg) { hitCar(this, c, dmg); }
  /** What a hamster holds when its turn starts. */
  first(h) { const c = carOf(this, h); return c ? CARS[c.kind].weapon : 'bazooka'; }
  alive(t) { return this.s.hams.filter((h) => !h.dead && (t === undefined || h.team === t)); }
  emit(t, o) { this.ev.push({ t, ...o }); }
  takeEvents() { const e = this.ev; this.ev = []; return e; }

  loot(big) {
    const list = big ? BIG_LOOT : LOOT;
    let r = rnd(this.s) * list.reduce((a, b) => a + b[1], 0);
    for (const [k, w] of list) { r -= w; if (r < 0) return k; }
    return 'pea';
  }
  room(h) { return (h.role === 'scout' ? RULES.scoutCheeks : RULES.cheeks) - h.items.length; }
  addProp(kind, x, y, team) { const p = { id: this.s.id++, kind, x, y, vx: 0, vy: 0, team, hp: kind === 'sentry' ? 40 : 1, arm: 120, trig: 0, ground: false }; this.s.props.push(p); return p; }

  save() { return JSON.parse(JSON.stringify(this.s)); }
  hash() { return hashString(JSON.stringify(this.s)); }

  // ---- turns ------------------------------------------------------------

  beginTurn() {
    const s = this.s;
    s.turn++;
    s.phase = 'play';
    s.timer = this.cfg.time * 60;
    s.moved = s.acted = false;
    s.locked = '';
    s.shots = 0;
    s.planks = 1;
    s.grabs = 3;
    s.rides = 2;
    s.pilot = 0;
    s.steer = -1;
    s.inp = { m: 0, v: 0 };
    s.power = 0;
    s.rope = s.drill = s.burst = s.ride = null;
    s.rammed = 0;
    refuel(this);
    const mine = this.alive(s.team);
    for (const h of mine) {
      if (h.cd > 0) h.cd--;
      h.shield = false;
    }
    for (const m of mine) if (m.role === 'medic') for (const h of mine) if (len(h.x - m.x, h.y - m.y) < 110) this.healHam(h, 5);
    // Next in line after the one that moved last, but the player may switch.
    const last = s.last[s.team];
    const from = last < 0 ? -1 : s.hams[last].k;
    const order = mine.slice().sort((a, b) => ((a.k - from - 1 + 16) % 16) - ((b.k - from - 1 + 16) % 16));
    s.active = order[0].id;
    s.weapon = this.first(order[0]);
    s.digs = order[0].role === 'digger' ? RULES.diggerDigs : RULES.digs;
    s.aim = this.active.face > 0 ? 300 : 1500;
    const big = this.map.big;
    if (s.turn > 1 && s.crates.length < (big ? 12 : 6) && rnd(s) < (big ? 0.9 : 0.6)) this.dropCrate();
    if (big && s.turn > 1 && s.turn % 2 && s.crates.length < 12) this.dropCrate();
    this.emit('turn', { team: s.team, id: s.active });
  }

  canPick(id) {
    const s = this.s;
    const h = s.hams[id];
    if (!h || h.dead || h.team !== s.team || s.phase !== 'play' || s.moved || s.acted || s.locked) return false;
    return id !== s.last[s.team] || this.alive(s.team).length === 1;
  }

  dropCrate() {
    const s = this.s;
    for (let t = 0; t < 30; t++) {
      const x = rint(s, 80, this.T.w - 80);
      const d = this.T.ray(x, 0, 0, 1, s.water - 60);
      if (d < 0) continue;
      const heal = rnd(s) < 0.3;
      s.crates.push({ id: s.id++, x, y: -20, vy: 1.4, fall: true, item: heal ? 'heal' : this.loot(), chute: true });
      this.emit('crate', { x });
      return;
    }
  }

  endTurn() {
    const s = this.s;
    s.last[s.team] = s.active;
    s.team = 1 - s.team;
    s.winds.shift();
    s.winds.push(this.newWind());
    for (const f of s.flames) f.ttl--;
    s.flames = s.flames.filter((f) => f.ttl > 0);
    if (s.turn % 2 === 0) {
      s.round++;
      for (const b of s.bowls) if (b.rest > 0) b.rest--;
      if (s.round >= RULES.suddenRound) {
        s.water -= this.map.waterStep || RULES.waterStep;
        this.emit('flood', { first: s.round === RULES.suddenRound });
      }
    }
    this.beginTurn();
  }

  settle() {
    const s = this.s;
    s.phase = 'settle';
    s.wait = 40;
    s.still = 0;
    s.inp = { m: 0, v: 0 };
    s.power = 0;
    s.sentried = s.hazard = false;
    s.pilot = 0;
    if (s.rope) this.release();
    s.drill = s.ride = null;
    const h = this.active;
    if (!h.dead) {
      for (const b of s.bowls) {
        if (b.rest || this.room(h) < 1 || len(b.x - h.x, b.y - h.y) > 34) continue;
        const it = this.loot(b.big);
        h.items.push(it);
        b.rest = RULES.bowlRest;
        this.emit('gain', { x: h.x, y: h.y, item: it });
      }
    }
  }

  // ---- commands -----------------------------------------------------------

  /** Commands come from the other tablet too, so nothing in them is trusted. */
  command(c) {
    const s = this.s;
    if (!Array.isArray(c) || s.phase === 'settle' || s.phase === 'over') return;
    const num = (v, a, b) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : a);
    const h = this.active;
    switch (c[0]) {
      case 'm': s.inp.m = num(c[1], -1, 1); if (s.pilot) s.steer = -1; else if (s.inp.m) s.moved = true; break;
      case 'v': s.inp.v = num(c[1], -1, 1); break;
      case 's': if (this.canPick(c[1])) {
        s.active = c[1];
        s.weapon = this.first(this.active);
        s.digs = this.active.role === 'digger' ? RULES.diggerDigs : RULES.digs;
        s.aim = this.active.face > 0 ? 300 : 1500;
        this.emit('pick', { id: s.active });
      } break;
      case 'w': if (!s.locked && this.has(h, c[1])) { s.weapon = c[1]; s.power = 0; } break;
      case 'a':
        s.aim = num(c[1], 0, 3599);
        s.power = num(c[2], 0, 100);
        if (!s.inp.m && !s.rope) h.face = dcos(s.aim) >= 0 ? 1 : -1;
        break;
      case 'j': if (!s.pilot) this.jump(h); break;
      case 't': s.steer = num(c[1], -1, 3599); break;
      case 'x': { if (s.ride) { WEAPONS[s.ride.w].pop?.(this, h); break; } const p = s.pilot && s.shotsFlying.find((q) => q.id === s.pilot && !q.gone); if (p) this.blow(p); break; }
      case 'u': { if (h.in) { leave(this, h); break; } const g = this.usable(); if (g && GEAR[g.kind].use(this, g, h)) { s.rides--; s.moved = true; } else if (!g) { const c = boardable(this); if (c) enter(this, h, c); } break; }
      case 'f': this.fire(h, num(c[1], 0, 3599), num(c[2], 5, 100), num(c[3], 1, 5), num(c[4], 0, this.T.w), num(c[5], -200, this.T.h)); break;
      case 'e': this.settle(); break;
    }
  }

  jump(h) {
    const s = this.s;
    if (h.in) { leave(this, h); return; }
    if (s.ride) { s.ride = null; return; }
    if (s.rope) { this.release(); return; }
    if (!h.ground || s.drill) return;
    if (this.under(h) === HONEY) { this.emit('nope', {}); return; }
    s.moved = true;
    h.slide = 0;
    const k = h.role === 'scout' ? 1.2 : 1;
    if (s.inp.m) { h.vx = s.inp.m * 2.1 * k; h.vy = -3.9 * k; } else { h.vx = 0; h.vy = -5 * k; }
    h.ground = false;
    h.tumble = false;
    this.emit('jump', { x: h.x, y: h.y });
  }

  /** The map part the active hamster could use from where it stands. */
  usable() {
    const s = this.s; const h = this.active;
    if ((s.phase !== 'play' && s.phase !== 'retreat') || s.rides < 1 || s.pilot || s.ride || s.rope || s.drill || s.burst || !h || h.dead || h.in || !h.ground) return null;
    return s.gear.find((g) => GEAR[g.kind].use && Math.abs(g.x - h.x) < 26 && Math.abs(g.y - h.y) < 20) || null;
  }
  /** Hands the controls to a projectile until it goes off. */
  pilot(p) { const s = this.s; s.pilot = p.id; s.steer = -1; s.inp = { m: 0, v: 0 }; s.timer = p.fuse + RULES.retreat; }

  has(h, w) {
    if (!Object.prototype.hasOwnProperty.call(WEAPONS, w)) return false;
    if (h.in) return this.first(h) === w;
    if (CORE.includes(w) || h.items.includes(w) || this.stocked(h.team, w)) return true;
    if (w === 'plank' && h.role === 'engineer') return this.s.planks > 0;
    return ROLES[h.role].sig === w && h.cd === 0;
  }
  /** Does the team still own a use of this, and is it unlocked yet? */
  stocked(team, w) { return this.s.stock[team][w] > 0 && this.s.round > (WEAPONS[w].after || 0); }
  /** Can the active hamster use this right now? */
  canUse(w) {
    const s = this.s;
    const h = this.active;
    if (s.phase !== 'play' || !h || h.dead || !this.has(h, w) || s.drill || s.burst || s.ride) return false;
    const W = WEAPONS[w]; const car = carOf(this, h);
    if (car) return W.ready ? W.ready(this, h, car) : !s.acted && car.ammo > 0;
    if (s.locked) return s.locked === w;
    if (s.rope && w !== 'rope') return false;
    if (W.ready) return W.ready(this, h);
    if (s.acted) return false;
    return h.ground || W.kind === 'throw' || W.kind === 'aim';
  }

  fire(h, a, p, fuse, tx, ty) {
    const s = this.s;
    const w = s.weapon;
    const W = WEAPONS[w];
    if (!this.canUse(w)) return;
    const dx = dcos(a);
    const dy = -dsin(a);
    s.aim = a;
    s.power = 0;
    h.face = dx >= 0 ? 1 : -1;
    const spend = () => {
      const car = carOf(this, h); if (car) { car.ammo--; return; }
      const i = h.items.indexOf(w);
      if (ROLES[h.role].sig === w) h.cd = W.cd + (W.cd > 1 ? 1 : 0);
      else if (w === 'plank' && h.role === 'engineer' && s.planks > 0) s.planks--;
      else if (i >= 0) h.items.splice(i, 1);
      else if (s.stock[h.team][w] > 0) s.stock[h.team][w]--;
    };
    const act = () => { s.acted = true; s.moved = true; s.phase = 'retreat'; s.timer = RULES.retreat; };
    const mz = W.muzzle || 16; const mx = h.x + dx * mz;
    const my = h.y - 3 + dy * mz;

    if (W.fire) { W.fire(this, h, { a, dx, dy, p, fuse, tx, ty, spend, act }); return; }
    const v = (W.speed * (this.map.throw || 1) * p) / 100;
    const clear = this.T.fits(mx, my, 3);
    this.launch(h, w, { x: clear ? mx : h.x, y: clear ? my : h.y - 3, vx: dx * v, vy: dy * v, fuse: W.delay || (W.fuse ? fuse * 60 : 0) });
    spend(); act();
    this.emit('throw', { w, x: h.x, y: h.y });
  }
  launch(h, w, { x, y, vx, vy, fuse }) {
    const p = { id: this.s.id++, w, x, y, vx, vy, fuse, by: h.id, age: 0, dir: h.face };
    this.s.shotsFlying.push(p);
    return p;
  }

  plankOk(x, y, ang) {
    const h = this.active;
    if (len(x - h.x, y - h.y) > 190 || y > this.s.water) return false;
    const c = dcos(ang); const n = -dsin(ang);
    return this.alive().every((o) => {
      const u = (o.x - x) * c + (o.y - y) * n; const v = -(o.x - x) * n + (o.y - y) * c;
      return Math.abs(u) > 48 + R || Math.abs(v) > 6 + R;
    });
  }

  release() {
    const s = this.s;
    s.rope = null;
    this.active.ground = false;
    if (s.grabs <= 0 && s.weapon === 'rope') { s.weapon = 'bazooka'; this.active.cd = Math.max(this.active.cd, 1); }
  }

  // ---- damage --------------------------------------------------------------

  /** Changes the ground, and remembers it for a player who rejoins. */
  change(op) { this.s.ops.push(op); this.T.apply(op); if (op[0] === 'c') { this.town.shake(op[1], op[2], op[3]); this.loose.cut(op[1] - op[3], op[2] - op[3], op[3] * 2, op[3] * 2, op[3]); } else if (op[0] === 'w') this.loose.cut(op[1], op[2], op[3], op[4], 0, 1); }
  /** Turns the ground's surface into ICE, BOUNCE, HONEY or a map's own material. */
  coat(x, y, r, v) { const op = ['m', Math.round(x), Math.round(y), Math.round(r), v]; this.change(op); this.emit('coat', { x: op[1], y: op[2], r: op[3], v }); }
  /** What a hamster stands on. */
  under(h, r = R) { for (const d of [0, -6, 6]) { const v = this.T.at(h.x + d, h.y + r + 2); if (v) return v; } return 0; }
  crater(x, y, r) {
    const op = ['c', Math.round(x), Math.round(y), Math.round(r)];
    this.change(op);
    this.emit('carve', { x: op[1], y: op[2], r: op[3] });
  }
  push(h, vx, vy) {
    if (h.in) { const c = carOf(this, h); if (!c || (c.ground && len(vx, vy) < 3)) return; c.vx = (c.ground ? c.v : c.vx) + vx * 0.35; c.vy = Math.min(c.vy, 0) + vy * 0.35; c.ground = false; return; }
    const k = h.role === 'guard' ? 0.55 : 1;
    h.vx += vx * k; h.vy += vy * k;
    h.ground = false; h.tumble = true;
  }
  hurt(h, dmg) {
    if (h.dead) return;
    dmg = Math.round(h.shield ? dmg / 2 : dmg);
    if (dmg <= 0) return;
    if (h.in) { hitCar(this, carOf(this, h), dmg); return; }
    h.hp = Math.max(0, h.hp - dmg);
    this.emit('hurt', { id: h.id, x: h.x, y: h.y, n: dmg });
    if (h.id === this.s.active && this.s.phase !== 'settle') this.settle();
  }
  healHam(h, n) {
    const v = Math.min(n, h.max - h.hp);
    if (v <= 0 || h.dead || h.hp <= 0) return;
    h.hp += v;
    this.emit('heal', { id: h.id, x: h.x, y: h.y, n: v });
  }
  explode(x, y, r, dmg, by, force = 1) {
    const s = this.s;
    const from = s.hams[by];
    if (from && from.role === 'bomber') dmg = Math.round(dmg * 1.2);
    this.emit('boom', { x, y, r });
    this.crater(x, y, r); if (r >= 70) this.town.blast(x, y, r * 1.4);
    const reach = r + R + 16;
    for (const h of this.alive()) {
      if (h.in) continue;
      const dx = h.x - x; const dy = h.y - y; const d = len(dx, dy);
      if (d >= reach) continue;
      const k = Math.min(1, (reach - d) / (reach - 14));
      const u = d < 1 ? [0, -1] : [dx / d, dy / d];
      const v = (3 + r * 0.075) * (0.35 + 0.65 * k) * force;
      this.hurt(h, dmg * k);
      this.push(h, u[0] * v, u[1] * v - 1.6);
    }
    for (const c of s.cars.slice()) {
      const K = CARS[c.kind]; const dx = c.x - x; const dy = c.y - y; const d = Math.max(0, len(dx, dy) - (K.r - R));
      if (c.gone || d >= reach) continue;
      const k = Math.min(1, (reach - d) / (reach - 14)); const v = (2 + r * 0.03) * k * force;
      if (!K.floats || c.y < s.water - K.draft - 3) { c.vx = (c.ground ? c.v : c.vx) + (dx > 0 ? v : -v) * 0.7; c.vy = -v; c.ground = false; }
      hitCar(this, c, dmg * k);
    }
    for (const p of s.props) {
      const dx = p.x - x; const dy = p.y - y; const d = len(dx, dy);
      if (d >= reach) continue;
      const k = 1 - d / reach;
      p.hp -= dmg * k;
      p.vx += d < 1 ? 0 : (dx / d) * 4 * k; p.vy -= 3 * k; p.ground = false;
      if (p.hp <= 0 && p.kind !== 'sentry' && !p.trig) p.trig = 10;
    }
  }
  // ---- fire and foam ---------------------------------------------------------

  /** Adds a flame that lasts for `ttl` turns, this one included. */
  flame(x, y, vx, vy, ttl) { const s = this.s; s.flames.push({ id: s.id++, x, y, vx, vy, ttl, ground: false, t: 0 }); }
  /** Heat at one point: lights foam and barrels. */
  scorch(x, y) {
    for (const [a, b] of [[0, 3], [0, -8], [-8, -2], [8, -2]]) if (this.T.at(x + a, y + b) === FOAM) { this.ignite(x + a, y + b, 8); break; }
    for (const p of this.s.props) if (p.kind !== 'sentry' && !p.trig && len(p.x - x, p.y - y) < 20) p.trig = 30;
  }
  ignite(x, y, t) { const s = this.s; if (!s.pops.some((q) => len(q.x - x, q.y - y) < 20)) s.pops.push({ x: Math.round(x), y: Math.round(y), t }); }
  /** Fire hurts each hamster at most once per turn. */
  burn(h) {
    if (h.dead || h.burnt === this.s.turn) return;
    h.burnt = this.s.turn;
    this.emit('burn', { x: h.x, y: h.y });
    this.push(h, h.face * -1.4, -3);
    this.hurt(h, 15);
  }
  stepFlame(f) {
    const T = this.T; const s = this.s;
    f.t++;
    if (f.y > s.water) { f.gone = true; return; }
    if (f.ground && !T.solid(f.x, f.y + 2)) f.ground = false;
    if (!f.ground) {
      f.vy = Math.min(5, f.vy + this.gravity * 0.7);
      for (let i = 0; i < 3; i++) {
        if (T.solid(f.x + f.vx / 3, f.y)) f.vx *= -0.3; else f.x += f.vx / 3;
        if (T.solid(f.x, f.y + f.vy / 3)) { if (f.vy > 0) { f.ground = true; f.vx = f.vy = 0; break; } f.vy = 0; } else f.y += f.vy / 3;
      }
    }
    if (f.t % 6 === 0) this.scorch(f.x, f.y);
    if (f.ground && f.t % 45 === 0 && T.at(f.x, f.y + 3) === WOOD) this.crater(f.x, f.y + 5, 11);
  }
  stepPop(q) {
    if (--q.t > 0) return;
    q.gone = true;
    const foam = (x, y) => this.T.at(x, y) === FOAM;
    if (!foam(q.x, q.y) && ![0, 900, 1800, 2700].some((a) => foam(q.x + dcos(a) * 12, q.y + dsin(a) * 12))) return;
    this.explode(q.x, q.y, 30, 14, -1);
    for (let a = 0; a < 3600; a += 450) { const x = q.x + dcos(a) * 36; const y = q.y + dsin(a) * 36; if (foam(x, y)) this.ignite(x, y, 5); }
  }
  /** Foam grows one puff at a time, and never on top of a hamster. */
  stepFoam(f) {
    const s = this.s;
    if (f.n++ % 4) return;
    const k = Math.floor(f.n / 4);
    const a = 200 + rnd(s) * 1400; const d = k ? 12 + k * 5 : 0;
    const x = Math.round(f.x + dcos(a) * d * 0.9); const y = Math.round(f.y - 6 - dsin(a) * d); const r = rint(s, 17, 25);
    const holes = this.alive().filter((h) => len(h.x - x, h.y - y) < r + R + 6).map((h) => [Math.round(h.x), Math.round(h.y)]);
    this.change(['f', x, y, r, holes]);
    this.emit('foam', { x, y, r, holes });
    if (k >= 9) f.gone = true;
  }
  /** Works out who is standing in fire. Stepping into it burns at once; staying in it burns after the turn. */
  heat() {
    const s = this.s;
    for (const h of s.hams) {
      if (h.dead) continue;
      const hot = s.flames.some((f) => len(f.x - h.x, f.y - 5 - h.y) < R + 8) || s.gear.some((g) => GEAR[g.kind].heat?.(this, g, h));
      const was = h.hot; h.hot = hot;
      if (hot && !was) this.burn(h);
    }
  }

  /** What a bullet meets: { hit: hamster, vehicle or prop, ground: it struck the ground, line: from and to, for the 'shot' event }. */
  trace(h, a, range) {
    const s = this.s; const dx = dcos(a); const dy = -dsin(a); const x0 = h.x; const y0 = h.y - 3;
    let d = h.in ? 34 : 12; let hit = null; let ground = false; let x; let y;
    for (; d < range; d += 2) {
      x = x0 + dx * d; y = y0 + dy * d;
      hit = s.cars.find((c) => !c.gone && c.id !== h.in && len(c.x - x, c.y - y) < CARS[c.kind].r + 4) || s.hams.find((o) => !o.dead && !o.in && o !== h && len(o.x - x, o.y - y) < R + 2) || s.props.find((o) => len(o.x - x, o.y - y) < 12) || null;
      if (hit) break;
      if (this.T.solid(x, y)) { ground = true; break; }
    }
    return { hit, ground, line: { x: x0 + dx * 16, y: y0 + dy * 16, x2: x0 + dx * d, y2: y0 + dy * d } };
  }
  /** Damages a hamster, vehicle or prop. Only hamsters are pushed. */
  strike(o, dmg, vx, vy) {
    if (this.s.cars.includes(o)) hitCar(this, o, dmg);
    else if (o.kind) { o.hp -= dmg; if (o.hp <= 0 && o.kind !== 'sentry') o.trig = o.trig || 6; } else { this.hurt(o, dmg); if (vx || vy) this.push(o, vx, vy); }
  }
  /** A straight shot: hurts the first hamster, vehicle or prop, or chips the ground. */
  hitscan(h, a, range, dmg, hole, force, w) {
    const { hit, ground, line } = this.trace(h, a, range); const head = WEAPONS[w]?.head;
    this.emit('shot', { ...line, w });
    if (hit && head && !hit.kind && line.y2 < hit.y - 6) { dmg += head; this.emit('fx', { x: hit.x, y: hit.y - 16, n: 6, col: ['#fff', '#ffd23f'], say: 'Headshot!' }); }
    if (hit) this.strike(hit, dmg, dcos(a) * force, -dsin(a) * force - 1.2); else if (ground && hole) this.crater(line.x2, line.y2, hole);
  }
  /** One tick of a weapon that keeps firing. */
  stepBurst(calm) {
    const s = this.s; const b = s.burst; const h = s.hams[b.by]; const w = b.w || 'storm'; const W = WEAPONS[w];
    if (h.dead) { s.burst = null; return; }
    if (s.tick % (W.every || 5)) return;
    if (W.spray) W.spray(this, h, b, calm); else this.hitscan(h, b.a + (calm ? 0 : rint(s, -45, 45)) + 3600, 560, W.dmg, 8, 1, w);
    if (--b.n <= 0) s.burst = null;
  }
  /** Hurts everyone in a gas cloud. Returns whether there was anyone. */
  choke(g) {
    let any = false; const { r, dmg } = WEAPONS.gas;
    for (const h of this.alive()) if (!h.in && len(h.x - g.x, h.y - g.y) < r) { this.hurt(h, dmg); any = true; }
    return any;
  }
  /** After each turn: a cloud hurts, thins out, and drifts with the wind unless a wall is in the way. */
  stepGas() {
    const s = this.s; let any = false;
    for (const g of s.gas) {
      if (g.turn === s.turn) continue;
      if (this.choke(g)) any = true;
      g.ttl--; const to = this.wind * 3; const dir = Math.sign(to);
      for (let i = 0; i < Math.abs(to) && !this.T.solid(g.x + dir * 12, g.y); i++) g.x += dir;
    }
    s.gas = s.gas.filter((g) => g.ttl > 0);
    return any;
  }

  // ---- moving parts ------------------------------------------------------------

  boxes() { this.T.boxes = this.s.gear.flatMap((g) => GEAR[g.kind].box?.(g) || []); }
  /** Moves a solid part and carries whatever stands on it. Returns the hamsters it ran into. */
  shift(g, dx, dy) {
    const s = this.s; const list = [].concat(GEAR[g.kind].box(g));
    const on = (o, r) => list.some((b) => o.x > b.x - 6 && o.x < b.x + b.w + 6 && Math.abs(o.y + r - b.y) < 4);
    const riders = [...s.hams.filter((h) => !h.dead && !h.in && on(h, R)), ...s.cars.filter((c) => on(c, CARS[c.kind].r)), ...s.props.filter((p) => on(p, p.kind === 'trap' ? 5 : 10)), ...s.crates.filter((c) => on(c, 9)), ...s.bowls.filter((b) => on(b, R))];
    g.x += dx; g.y += dy; this.boxes();
    for (const o of riders) if (this.T.fits(o.x + dx, o.y + dy - 1, 8)) { o.x += dx; o.y += dy; }
    return this.alive().filter((h) => !this.T.fits(h.x, h.y, R) && !riders.includes(h));
  }

  // ---- movement --------------------------------------------------------------

  /** Moves a free body; returns the contact if it touched ground. */
  fly(b, r, bounce, grip) {
    const T = this.T;
    const n = Math.max(1, Math.ceil(len(b.vx, b.vy) / 3));
    for (let i = 0; i < n; i++) {
      const x = b.x + b.vx / n; const y = b.y + b.vy / n;
      if (T.fits(x, y, r)) { b.x = x; b.y = y; continue; }
      const [nx, ny] = T.normal(x, y, r);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const tx = b.vx - vn * nx; const ty = b.vy - vn * ny;
        b.vx = tx * grip - bounce * vn * nx;
        b.vy = ty * grip - bounce * vn * ny;
      }
      for (let k = 0; k < 24 && !T.fits(b.x, b.y, r); k++) { b.x += nx; b.y += ny; }
      // Pressing into a wall must not hold anything up in the air.
      if (Math.abs(nx) > 0.7 && T.fits(b.x, y, r)) b.y = y;
      return { nx, ny, hit: vn < 0 ? -vn : 0 };
    }
    return null;
  }

  /**
   * Call after each contact in the air. A body that keeps touching the same spot
   * hangs on a corner or a steep edge, where fly() alone would leave it for good:
   * let it slip down, or rest if there is no way down. Returns true once it rests.
   */
  slip(b, r) {
    const T = this.T;
    if (!b.jam || len(b.x - b.jam[0], b.y - b.jam[1]) > 6) b.jam = [b.x, b.y, 0];
    if (++b.jam[2] < 12) return false;
    b.vx = b.vy = 0;
    for (const d of [0, 1, -1, 2, -2, 3, -3]) if (T.fits(b.x + d, b.y + 1, r)) { b.x += d; b.y += 1; return false; }
    b.jam = null;
    return true;
  }

  walk(b, r, dx, climb) {
    const T = this.T;
    for (let up = 0; up <= climb; up++) {
      if (!T.fits(b.x + dx, b.y - up, r)) continue;
      b.x += dx; b.y -= up;
      for (let k = 0; k < 7; k++) { if (T.fits(b.x, b.y + 1, r)) b.y += 1; else return true; }
      if (T.fits(b.x, b.y + 1, r)) { b.ground = false; b.vx = dx; b.vy = 0.5; }
      return true;
    }
    return false;
  }

  stepHam(h) {
    const s = this.s; const T = this.T;
    if (h.dead || h.in) return;
    if (h.y > s.water + 6) { this.kill(h, true); return; }
    const mine = h.id === s.active && !s.pilot && (s.phase === 'play' || s.phase === 'retreat');
    if (mine && s.drill) {
      const d = s.drill;
      if (d.n % 2 === 0) this.crater(h.x + d.dx * 9, h.y + d.dy * 9, 16);
      const x = h.x + d.dx * 3; const y = h.y + d.dy * 3;
      if (T.fits(x, y, R)) { h.x = x; h.y = y; }
      h.vx = h.vy = 0; h.ground = false; h.tumble = false;
      if (--d.n <= 0) s.drill = null;
      return;
    }
    if (mine && s.rope) { this.swing(h); return; }
    if (mine && s.ride) { WEAPONS[s.ride.w].ride(this, h); return; }
    if (h.ground && Math.abs(h.slide) > 0.05 || (h.ground && mine && s.inp.m && this.under(h) === ICE)) {
      // Sliding: ice keeps the speed, anything else stops it.
      const ice = this.under(h) === ICE;
      if (mine && s.inp.m && ice) { h.slide = clamp(h.slide + s.inp.m * 0.05, -2.4, 2.4); h.face = s.inp.m; }
      h.slide *= ice ? 0.988 : 0.7;
      if (!this.walk(h, R, h.slide, 5)) h.slide *= -0.3;
      else if (!h.ground) h.slide = 0;
      return;
    }
    if (h.ground) {
      if (T.fits(h.x, h.y + 1, R) && T.fits(h.x, h.y + 2, R)) { h.ground = false; h.vx = 0; h.vy = 0; } else if (mine && s.inp.m) {
        const base = h.role === 'scout' ? 1.5 : h.role === 'guard' ? 1 : 1.2;
        const load = h.role === 'scout' ? 1 : 1 - 0.1 * h.items.length;
        h.face = s.inp.m;
        this.walk(h, R, s.inp.m * base * load * (this.under(h) === HONEY ? 0.4 : 1), 5);
        return;
      } else return;
    }
    h.vy += this.gravity;
    if (mine && !h.tumble && s.inp.m) { const top = h.soft ? 8 : 2.6; h.vx = clamp(h.vx + s.inp.m * (h.soft ? 0.07 : 0.035), -top, top); }
    const c = this.fly(h, R, h.tumble ? 0.42 : 0, h.tumble ? 0.8 : 0.9);
    if (!c) return;
    const top = this.T.at(h.x - c.nx * (R + 2), h.y - c.ny * (R + 2));
    if (top === BOUNCE && c.ny < -0.3 && c.hit > 2.2 && h.boing < 5) {
      const v = Math.min(10.5, c.hit * (h.boing ? 0.75 : 1.3));
      h.vx = h.vx * 1.05 + c.nx * v * 0.8; h.vy = c.ny * v; h.boing++; h.tumble = false;
      this.emit('boing', { x: h.x, y: h.y });
      return;
    }
    const scale = h.role === 'digger' ? 4 : 8;
    if (c.ny < -0.3 && c.hit > 6.4 && !h.soft) {
      this.hurt(h, Math.min(60, (c.hit - 6.4) * scale + 3));
      this.emit('thud', { x: h.x, y: h.y });
    }
    if (c.ny < -0.3) h.soft = false;
    const rest = this.slip(h, R);
    if (rest || (c.ny < -0.45 && (!h.tumble || top === ICE || len(h.vx, h.vy) < 1.1))) { h.ground = true; h.tumble = false; h.slide = top === ICE ? clamp(h.vx, -4, 4) : 0; h.vx = h.vy = 0; h.boing = 0; h.jam = null; }
  }

  swing(h) {
    const s = this.s; const rope = s.rope;
    rope.len = clamp(rope.len - s.inp.v * 2.2, 22, 340);
    h.vy += this.gravity;
    h.vx += s.inp.m * 0.09;
    h.vx *= 0.997; h.vy *= 0.997;
    this.fly(h, R, 0.45, 0.95);
    const dx = h.x - rope.x; const dy = h.y - rope.y; const d = len(dx, dy);
    if (d > rope.len) {
      const ux = dx / d; const uy = dy / d;
      const x = rope.x + ux * rope.len; const y = rope.y + uy * rope.len;
      if (this.T.fits(x, y, R)) { h.x = x; h.y = y; } else rope.len = Math.min(340, d);
      const vr = h.vx * ux + h.vy * uy;
      if (vr > 0) { h.vx -= vr * ux; h.vy -= vr * uy; }
    }
    if (s.inp.m) h.face = s.inp.m;
  }

  kill(h, drowned) {
    const s = this.s;
    if (h.in) eject(this, h);
    h.dead = true; h.hp = 0; h.ground = true;
    this.emit('die', { id: h.id, x: h.x, y: h.y, drowned });
    if (!drowned) {
      h.items.forEach((item, i) => s.crates.push({ id: s.id++, x: h.x + (i - (h.items.length - 1) / 2) * 22, y: h.y - 6, vy: -1.5, fall: true, item, chute: false }));
      this.explode(h.x, h.y, 26, 18, -1);
    }
    h.items = [];
    if (h.id === s.active && s.phase !== 'settle') this.settle();
  }

  stepShot(p) {
    const s = this.s; const W = WEAPONS[p.w];
    p.age++;
    if (p.y > s.water + 8 || p.x < -500 || p.x > this.T.w + 500) { p.gone = true; if (p.y > s.water) this.emit('splash', { x: p.x }); return; }
    W.step(this, p);
  }
  /** The first hamster or vehicle within r of a projectile, skipping whoever just fired it. */
  near(p, r) {
    return this.s.hams.find((h) => !h.dead && !h.in && (h.id !== p.by || p.age > 14) && len(h.x - p.x, h.y - p.y) < R + r)
      || this.s.cars.find((c) => !c.gone && ((c.by !== p.by && p.age > 3) || p.age > 14) && len(c.x - p.x, c.y - p.y) < CARS[c.kind].r + 2 + r);
  }
  /** Sets a projectile off. */
  blow(p) {
    const W = WEAPONS[p.w];
    p.gone = true;
    if (W.hit) W.hit(this, p); else this.explode(p.x, p.y, W.r, W.dmg, p.by, W.push);
    W.done?.(this, p);
  }

  stepProp(p) {
    const s = this.s;
    if (p.y > s.water) { p.gone = true; this.emit('splash', { x: p.x }); return; }
    const W = WEAPONS[p.kind]; const r = W?.prop ? W.propSize || 8 : p.kind === 'trap' ? 5 : 10;
    if (p.ground && this.T.fits(p.x, p.y + 1, r) && this.T.fits(p.x, p.y + 2, r)) p.ground = false;
    if (!p.ground) {
      p.vy += this.gravity;
      const c = this.fly(p, r, 0.2, 0.7);
      if (c && (this.slip(p, r) || (c.ny < -0.4 && len(p.vx, p.vy) < 0.8))) { p.ground = true; p.vx = p.vy = 0; }
    }
    if (W?.prop) { W.prop(this, p); if (p.trig && !p.gone && --p.trig <= 0) { p.gone = true; if (W.propBlow) W.propBlow(this, p); else this.explode(p.x, p.y, W.r, W.dmg, -1); } return; }
    if (p.kind === 'sentry') { if (p.hp <= 0) { p.gone = true; this.explode(p.x, p.y, 28, 15, -1); } return; }
    if (p.kind === 'trap') {
      if (p.arm > 0) p.arm--;
      else if (!p.trig && s.hams.some((h) => !h.dead && len(h.x - p.x, h.y - p.y) < 34)) { p.trig = 50; this.emit('beep', { x: p.x, y: p.y }); }
    }
    if (p.trig && --p.trig <= 0) { p.gone = true; if (p.kind === 'trap') this.explode(p.x, p.y, WEAPONS.trap.r, WEAPONS.trap.dmg, -1); else this.explode(p.x, p.y, 58, 45, -1); }
  }

  stepCrate(c) {
    if (c.y > this.s.water) { c.gone = true; this.emit('splash', { x: c.x }); return; }
    if (this.T.fits(c.x, c.y + 1, 9)) {
      c.fall = true;
      c.vy = c.chute ? 1.6 : Math.min(6, c.vy + this.gravity);
      for (let k = 0; k < Math.abs(c.vy); k++) if (this.T.fits(c.x, c.y + (c.vy > 0 ? 1 : -1), 9)) c.y += c.vy > 0 ? 1 : -1; else { c.vy = 0.1; break; }
    } else { c.fall = false; c.chute = false; c.vy = 0; }
    for (const h of this.alive()) {
      if (h.hp <= 0 || len(h.x - c.x, h.y - c.y) > 24) continue;
      if (c.item === 'heal') this.healHam(h, 30);
      else if (this.room(h) > 0) { h.items.push(c.item); this.emit('gain', { x: h.x, y: h.y, item: c.item }); } else continue;
      c.gone = true;
      this.emit('grab', { x: c.x, y: c.y });
      return;
    }
  }

  fireSentries() {
    const s = this.s; let any = false;
    for (const p of s.props) {
      if (p.kind !== 'sentry' || p.team !== s.team) continue;
      let best = null; let bd = 380;
      for (const h of this.alive(1 - s.team)) {
        const d = len(h.x - p.x, h.y - p.y + 8);
        if (d < bd && this.T.ray(p.x, p.y - 12, (h.x - p.x) / d, (h.y - p.y + 12) / d, d - 6) < 0) { bd = d; best = h; }
      }
      if (!best) continue;
      any = true;
      for (const k of [0, -5, 5]) this.emit('shot', { x: p.x + (best.x > p.x ? 16 : -16), y: p.y - 7, x2: best.x + k, y2: best.y + k, w: 'sentry', still: k !== 0 });
      this.hurt(best, 18);
      this.push(best, best.x > p.x ? 1.6 : -1.6, -1.8);
    }
    return any;
  }

  // ---- one tick (1/60 s) -------------------------------------------------------

  step(cmds) {
    const s = this.s;
    if (s.phase === 'over') return;
    this.map.step?.(this);
    if (cmds) for (const c of cmds) this.command(c);
    s.tick++;
    if (s.phase === 'play' || s.phase === 'retreat') if (--s.timer <= 0) this.settle();
    for (const c of s.cars.slice()) if (!c.gone) stepCar(this, c);
    for (const h of s.hams) this.stepHam(h);
    if (s.burst) this.stepBurst();
    // Shots added during the loop (cluster bits) start on the next tick.
    for (const p of s.shotsFlying.slice()) if (!p.gone) this.stepShot(p);
    for (const p of s.props.slice()) if (!p.gone) this.stepProp(p);
    for (const c of s.crates.slice()) if (!c.gone) this.stepCrate(c);
    for (const b of s.bowls) if (this.T.fits(b.x, b.y + 1, R)) { b.y += 2; if (b.y > s.water) b.gone = true; }
    for (const f of s.flames) this.stepFlame(f);
    for (const q of s.pops.slice()) this.stepPop(q);
    for (const f of s.foams) this.stepFoam(f);
    for (const g of s.gear) GEAR[g.kind].step?.(this, g);
    this.town.step(); this.loose.step();
    if (this.T.boxes.length || s.gear.some((g) => GEAR[g.kind].box)) this.boxes();
    this.heat();
    for (const k of ['shotsFlying', 'props', 'crates', 'bowls', 'flames', 'pops', 'foams', 'gear', 'cars']) if (s[k].some((p) => p.gone)) s[k] = s[k].filter((p) => !p.gone);
    if (s.pilot && !s.shotsFlying.some((p) => p.id === s.pilot)) { s.pilot = 0; s.inp = { m: 0, v: 0 }; s.timer = RULES.retreat; }
    if (s.phase === 'settle') this.settling();
  }

  settling() {
    const s = this.s;
    s.wait--;
    s.still++;
    const busy = s.burst || s.falls.length || s.loose.length || s.cuts.length || s.shotsFlying.length || s.pops.length || s.foams.length || s.flames.some((f) => !f.ground) || s.props.some((p) => p.trig) || s.hams.some((h) => !h.dead && (!h.ground || Math.abs(h.slide) > 0.05)) || s.gear.some((g) => GEAR[g.kind].busy?.(g)) || s.cars.some(carBusy);
    if (s.wait > 0 || (busy && s.still < 900)) return;
    const faint = s.hams.find((h) => !h.dead && h.hp <= 0);
    if (faint) { this.kill(faint, false); s.wait = 35; return; }
    if (!s.sentried) { s.sentried = true; if (this.fireSentries()) { s.wait = 45; return; } }
    if (!s.hazard) {
      s.hazard = true;
      let any = false;
      for (const h of this.alive()) if (h.hot && h.burnt !== s.turn) { this.burn(h); any = true; }
      for (const g of s.gear) if (GEAR[g.kind].between?.(this, g)) any = true;
      for (const p of s.props) if (WEAPONS[p.kind]?.turn?.(this, p)) any = true;
      if (this.stepGas()) any = true;
      if (this.map.between?.(this)) any = true;
      if (any) { s.wait = 50; return; }
    }
    const a = this.alive(0).length; const b = this.alive(1).length;
    if (!a || !b) {
      s.phase = 'over';
      s.winner = a ? 0 : b ? 1 : 2;
      this.emit('over', { winner: s.winner });
      return;
    }
    this.endTurn();
  }
}
