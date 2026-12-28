import { dsin, dcos, rnd, rint, clamp, hashString } from './core.js';
import { MAPS, makeMap, standing, spread } from './maps.js';
import { WEAPONS, ROLES, CORE, LOOT, NAMES, RULES } from './data.js';

const R = RULES.radius;
const len = (x, y) => Math.sqrt(x * x + y * y);

/**
 * One match. `s` is plain JSON (it is what gets sent to a player who
 * reconnects); the terrain is rebuilt from the map seed plus `s.ops`.
 */
export class Sim {
  /** cfg: {map, seed, size, time, teams:[{name, roles:[]},{…}]} */
  constructor(cfg, saved) {
    this.cfg = cfg;
    this.map = MAPS[cfg.map];
    this.T = makeMap(cfg.map, cfg.seed);
    this.ev = [];
    if (saved) {
      this.s = saved;
      for (const op of saved.ops) this.T.apply(op);
    } else {
      this.s = this.setup();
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
    };
    this.s = s;
    s.team = rnd(s) < 0.5 ? 0 : 1;
    for (let i = 0; i < 4; i++) s.winds.push(this.newWind());
    const spots = standing(T, s.water);
    const n = cfg.size;
    const at = spread(s, spots, n * 2);
    const first = rint(s, 0, 1);
    for (let i = 0; i < n * 2; i++) {
      const t = (i + first) % 2;
      const k = Math.floor(i / 2);
      const role = cfg.teams[t].roles[k];
      const hp = ROLES[role].hp;
      s.hams.push({
        id: i, team: t, k, role, name: NAMES[t][k], hp, max: hp, x: at[i][0], y: at[i][1], vx: 0, vy: 0, face: at[i][0] < T.w / 2 ? 1 : -1,
        ground: true, tumble: false, items: [], cd: 0, shield: false, dead: false,
      });
    }
    // Both teams start with the same items.
    for (let k = 0; k < n; k++) {
      const it = this.loot();
      for (const h of s.hams) if (h.k === k) h.items.push(it);
    }
    const free = spots.filter(([x, y]) => s.hams.every((h) => len(h.x - x, h.y - y) > 90));
    const mid = free.filter(([x]) => Math.abs(x - T.w / 2) < T.w * 0.13);
    if (mid.length) s.bowls.push({ x: 0, y: 0, rest: 0, big: true });
    s.bowls.push({ x: 0, y: 0, rest: 0, big: false }, { x: 0, y: 0, rest: 0, big: false });
    const sides = [free.filter(([x]) => x < T.w * 0.36), free.filter(([x]) => x > T.w * 0.64)];
    let side = 0;
    for (const b of s.bowls) {
      const from = b.big ? mid : sides[side++];
      const p = (from.length ? from : free)[Math.floor(rnd(s) * (from.length || free.length))];
      b.x = p[0]; b.y = p[1];
    }
    const spare = free.filter(([x, y]) => s.bowls.every((b) => len(b.x - x, b.y - y) > 80));
    spread(s, spare, 7).forEach(([x, y], i) => this.addProp(i < 4 ? 'barrel' : 'trap', x, y, -1));
    return s;
  }

  newWind() { return rint(this.s, -10, 10); }
  get wind() { return this.s.winds[0]; }
  get gravity() { return this.map.gravity || RULES.gravity; }
  get active() { return this.s.hams[this.s.active]; }
  alive(t) { return this.s.hams.filter((h) => !h.dead && (t === undefined || h.team === t)); }
  emit(t, o) { this.ev.push({ t, ...o }); }
  takeEvents() { const e = this.ev; this.ev = []; return e; }

  loot(big) {
    const list = big ? LOOT.map(([k, w]) => [k, k === 'golden' ? 5 : w]) : LOOT;
    let r = rnd(this.s) * list.reduce((a, b) => a + b[1], 0);
    for (const [k, w] of list) { r -= w; if (r < 0) return k; }
    return 'pea';
  }
  room(h) { return (h.role === 'scout' ? RULES.scoutCheeks : RULES.cheeks) - h.items.length; }
  addProp(kind, x, y, team) { this.s.props.push({ id: this.s.id++, kind, x, y, vx: 0, vy: 0, team, hp: kind === 'sentry' ? 40 : 1, arm: 120, trig: 0, ground: false }); }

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
    s.inp = { m: 0, v: 0 };
    s.power = 0;
    s.rope = s.drill = s.burst = null;
    s.weapon = 'bazooka';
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
    s.digs = order[0].role === 'digger' ? RULES.diggerDigs : RULES.digs;
    s.aim = this.active.face > 0 ? 300 : 1500;
    if (s.turn > 1 && s.crates.length < 6 && rnd(s) < 0.6) this.dropCrate();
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
    if (s.turn % 2 === 0) {
      s.round++;
      for (const b of s.bowls) if (b.rest > 0) b.rest--;
      if (s.round >= RULES.suddenRound) {
        s.water -= RULES.waterStep;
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
    s.sentried = false;
    if (s.rope) this.release();
    s.drill = null;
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
      case 'm': s.inp.m = num(c[1], -1, 1); if (s.inp.m) s.moved = true; break;
      case 'v': s.inp.v = num(c[1], -1, 1); break;
      case 's': if (this.canPick(c[1])) {
        s.active = c[1];
        s.weapon = 'bazooka';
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
      case 'j': this.jump(h); break;
      case 'f': this.fire(h, num(c[1], 0, 3599), num(c[2], 5, 100), num(c[3], 1, 5), num(c[4], 0, this.T.w), num(c[5], -200, this.T.h)); break;
      case 'e': this.settle(); break;
    }
  }

  jump(h) {
    const s = this.s;
    if (s.rope) { this.release(); return; }
    if (!h.ground || s.drill) return;
    s.moved = true;
    const k = h.role === 'scout' ? 1.2 : 1;
    if (s.inp.m) { h.vx = s.inp.m * 2.1 * k; h.vy = -3.9 * k; } else { h.vx = 0; h.vy = -5 * k; }
    h.ground = false;
    h.tumble = false;
    this.emit('jump', { x: h.x, y: h.y });
  }

  has(h, w) {
    if (!Object.prototype.hasOwnProperty.call(WEAPONS, w)) return false;
    if (CORE.includes(w) || h.items.includes(w)) return true;
    if (w === 'plank' && h.role === 'engineer') return this.s.planks > 0;
    return ROLES[h.role].sig === w && h.cd === 0;
  }
  /** Can the active hamster use this right now? */
  canUse(w) {
    const s = this.s;
    const h = this.active;
    if (s.phase !== 'play' || !h || h.dead || !this.has(h, w) || s.drill || s.burst) return false;
    if (s.locked) return s.locked === w;
    if (w === 'rope') return s.grabs > 0;
    if (s.rope) return false;
    if (w === 'shovel') return s.digs > 0 && h.ground;
    if (w === 'drill') return true;
    if (s.acted) return false;
    return h.ground || WEAPONS[w].kind === 'throw' || WEAPONS[w].kind === 'aim';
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
      const i = h.items.indexOf(w);
      if (ROLES[h.role].sig === w) h.cd = W.cd + (W.cd > 1 ? 1 : 0);
      else if (w === 'plank' && h.role === 'engineer' && s.planks > 0) s.planks--;
      else if (i >= 0) h.items.splice(i, 1);
    };
    const act = () => { s.acted = true; s.moved = true; s.phase = 'retreat'; s.timer = RULES.retreat; };
    const mx = h.x + dx * 16;
    const my = h.y - 3 + dy * 16;

    if (W.kind === 'throw') {
      const v = (W.speed * p) / 100;
      const f = w === 'bazooka' ? 0 : w === 'golden' ? 180 : fuse * 60;
      const clear = this.T.fits(mx, my, 3);
      s.shotsFlying.push({ id: s.id++, w, x: clear ? mx : h.x, y: clear ? my : h.y - 3, vx: dx * v, vy: dy * v, fuse: f, by: h.id, age: 0, dir: h.face });
      spend(); act();
      this.emit('throw', { w, x: h.x, y: h.y });
      return;
    }
    switch (w) {
      case 'bat':
        for (const o of this.alive()) {
          const ox = o.x - h.x; const oy = o.y - h.y; const d = len(ox, oy);
          if (o === h || d > 44 || (d > 1 && (ox * dx + oy * dy) / d < 0.35)) continue;
          this.hurt(o, W.dmg, h);
          this.push(o, dx * 7.5, dy * 7.5 - 2.2);
          this.emit('whack', { x: o.x, y: o.y });
        }
        for (const o of s.props) if (len(o.x - h.x, o.y - h.y) < 44) { o.vx = dx * 7; o.vy = dy * 7 - 2; o.ground = false; }
        this.emit('swing', { id: h.id }); act(); break;
      case 'shovel':
        s.moved = true; s.digs--;
        this.crater(h.x + dx * 13, h.y - 2 + dy * 13, 17);
        this.emit('dig', { x: h.x + dx * 18, y: h.y + dy * 18 }); break;
      case 'pea':
        this.hitscan(h, a, 620, W.dmg, 14, 3.2);
        s.shots++; s.locked = 'pea'; s.moved = true;
        if (s.shots >= W.shots) { s.locked = ''; spend(); act(); }
        break;
      case 'rifle': this.hitscan(h, a, 1900, W.dmg, 9, 3.4); spend(); act(); break;
      case 'storm': s.burst = { n: 10, a, by: h.id }; spend(); act(); break;
      case 'ball': s.shotsFlying.push({ id: s.id++, w, x: h.x, y: h.y, vx: dx * 3, vy: dy * 3, fuse: 420, by: h.id, age: 0, dir: h.face }); spend(); act(); this.emit('throw', { w, x: h.x, y: h.y }); break;
      case 'trap': this.addProp('trap', h.x + h.face * 6, h.y, h.team); spend(); act(); this.emit('place', { x: h.x, y: h.y }); break;
      case 'keg': s.shotsFlying.push({ id: s.id++, w, x: h.x, y: h.y, vx: h.face * 0.8, vy: -1, fuse: 240, by: h.id, age: 0, dir: h.face }); spend(); act(); this.emit('place', { x: h.x, y: h.y }); break;
      case 'sentry': this.addProp('sentry', h.x, h.y - 2, h.team); spend(); act(); this.emit('build', { x: h.x, y: h.y }); break;
      case 'medkit': this.healHam(h, 40); spend(); act(); break;
      case 'heal':
        for (const o of this.alive(h.team)) if (len(o.x - h.x, o.y - h.y) < 150) this.healHam(o, 35);
        this.emit('cloud', { x: h.x, y: h.y, r: 150 }); spend(); act(); break;
      case 'shield':
        for (const o of this.alive(h.team)) if (len(o.x - h.x, o.y - h.y) < 130) o.shield = true;
        this.emit('shield', { x: h.x, y: h.y, r: 130 }); spend(); act(); break;
      case 'rain':
        for (let i = 0; i < 6; i++) s.shotsFlying.push({ id: s.id++, w, x: tx + (i - 2.5) * 34, y: -40 - i * 46, vx: 0, vy: 3, fuse: 0, by: h.id, age: 0, dir: 1 });
        spend(); act(); this.emit('whistle', {}); break;
      case 'plank': {
        const ang = Math.round(a / 450) * 450 % 1800;
        if (!this.plankOk(tx, ty, ang)) { this.emit('nope', {}); return; }
        const free = h.role === 'engineer' && s.planks > 0;
        const op = ['p', tx, ty, ang];
        s.ops.push(op); this.T.apply(op);
        this.emit('plank', { x: tx, y: ty, ang });
        spend(); s.moved = true;
        if (!free) act();
        break;
      }
      case 'tube':
        if (!this.T.fits(tx, ty, R) || ty > s.water - 20) { this.emit('nope', {}); return; }
        this.emit('tube', { x: h.x, y: h.y, x2: tx, y2: ty });
        h.x = tx; h.y = ty; h.vx = h.vy = 0; h.ground = false; h.tumble = false;
        spend(); act(); break;
      case 'drill': s.drill = { n: 62, dx, dy }; s.moved = true; spend(); this.emit('drill', {}); break;
      case 'rope': {
        const d = this.T.ray(h.x, h.y, dx, dy, 340);
        s.grabs--; s.moved = true;
        this.emit('rope', { hit: d >= 0 });
        if (d < 24) break;
        s.rope = { x: h.x + dx * d, y: h.y + dy * d, len: d };
        h.ground = false; h.tumble = false;
        break;
      }
    }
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

  crater(x, y, r) {
    const op = ['c', Math.round(x), Math.round(y), Math.round(r)];
    this.s.ops.push(op);
    this.T.apply(op);
    this.emit('carve', { x: op[1], y: op[2], r: op[3] });
  }
  push(h, vx, vy) {
    const k = h.role === 'guard' ? 0.55 : 1;
    h.vx += vx * k; h.vy += vy * k;
    h.ground = false; h.tumble = true;
  }
  hurt(h, dmg) {
    if (h.dead) return;
    dmg = Math.round(h.shield ? dmg / 2 : dmg);
    if (dmg <= 0) return;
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
  explode(x, y, r, dmg, by) {
    const s = this.s;
    const from = s.hams[by];
    if (from && from.role === 'bomber') dmg = Math.round(dmg * 1.2);
    this.emit('boom', { x, y, r });
    this.crater(x, y, r);
    const reach = r + R + 16;
    for (const h of this.alive()) {
      const dx = h.x - x; const dy = h.y - y; const d = len(dx, dy);
      if (d >= reach) continue;
      const k = Math.min(1, (reach - d) / (reach - 14));
      const u = d < 1 ? [0, -1] : [dx / d, dy / d];
      const v = (3 + r * 0.075) * (0.35 + 0.65 * k);
      this.hurt(h, dmg * k);
      this.push(h, u[0] * v, u[1] * v - 1.6);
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
  /** A straight shot: hurts the first hamster or prop, or chips the ground. */
  hitscan(h, a, range, dmg, hole, force) {
    const dx = dcos(a); const dy = -dsin(a);
    const x0 = h.x; const y0 = h.y - 3;
    let d = 12; let hit = null;
    for (; d < range; d += 2) {
      const x = x0 + dx * d; const y = y0 + dy * d;
      hit = this.s.hams.find((o) => !o.dead && o !== h && len(o.x - x, o.y - y) < R + 2) || this.s.props.find((o) => len(o.x - x, o.y - y) < 12);
      if (hit || this.T.solid(x, y)) break;
    }
    const x = x0 + dx * d; const y = y0 + dy * d;
    this.emit('shot', { x: x0 + dx * 16, y: y0 + dy * 16, x2: x, y2: y });
    if (d >= range) return;
    if (hit && hit.kind) { hit.hp -= dmg; if (hit.hp <= 0 && hit.kind !== 'sentry') hit.trig = hit.trig || 6; } else if (hit) { this.hurt(hit, dmg); this.push(hit, dx * force, dy * force - 1.2); } else if (hole) this.crater(x, y, hole);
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
      return { nx, ny, hit: vn < 0 ? -vn : 0 };
    }
    return null;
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
    if (h.dead) return;
    if (h.y > s.water + 6) { this.kill(h, true); return; }
    const mine = h.id === s.active && (s.phase === 'play' || s.phase === 'retreat');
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
    if (h.ground) {
      if (T.fits(h.x, h.y + 1, R) && T.fits(h.x, h.y + 2, R)) { h.ground = false; h.vx = 0; h.vy = 0; } else if (mine && s.inp.m) {
        const base = h.role === 'scout' ? 1.5 : h.role === 'guard' ? 1 : 1.2;
        const load = h.role === 'scout' ? 1 : 1 - 0.1 * h.items.length;
        h.face = s.inp.m;
        this.walk(h, R, s.inp.m * base * load, 5);
        return;
      } else return;
    }
    h.vy += this.gravity;
    if (mine && !h.tumble && s.inp.m) h.vx = clamp(h.vx + s.inp.m * 0.035, -2.6, 2.6);
    const c = this.fly(h, R, h.tumble ? 0.42 : 0, h.tumble ? 0.8 : 0.9);
    if (!c) return;
    const scale = h.role === 'digger' ? 4 : 8;
    if (c.ny < -0.3 && c.hit > 6.4) {
      this.hurt(h, Math.min(60, (c.hit - 6.4) * scale + 3));
      this.emit('thud', { x: h.x, y: h.y });
    }
    if (c.ny < -0.45 && (!h.tumble || len(h.vx, h.vy) < 1.1)) { h.ground = true; h.tumble = false; h.vx = h.vy = 0; }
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
    const near = (r) => s.hams.find((h) => !h.dead && (h.id !== p.by || p.age > 14) && len(h.x - p.x, h.y - p.y) < R + r);
    const boom = () => { p.gone = true; this.explode(p.x, p.y, W.r, W.dmg, p.by); };
    if (p.w === 'bazooka' || p.w === 'rain' || p.w === 'bit') {
      p.vy += this.gravity;
      if (p.w === 'bazooka') p.vx += this.wind * 0.0042 * (s.hams[p.by].role === 'sniper' ? 0.5 : 1);
      const n = Math.ceil(len(p.vx, p.vy) / 3) || 1;
      for (let i = 0; i < n; i++) {
        p.x += p.vx / n; p.y += p.vy / n;
        if (this.T.solid(p.x, p.y) || near(3) || s.props.some((o) => p.age > 6 && len(o.x - p.x, o.y - p.y) < 13)) {
          if (p.w === 'bit') { p.gone = true; this.explode(p.x, p.y, WEAPONS.walnut.r, WEAPONS.walnut.dmg, p.by); } else boom();
          return;
        }
      }
      return;
    }
    p.fuse--;
    if (p.w === 'ball') {
      if (p.fuse <= 0 || near(9)) { boom(); return; }
      if (p.ground) {
        if (!this.walk(p, 9, p.dir * 2.6, 8)) p.stuck = (p.stuck || 0) + 1;
        if (p.stuck > 40) boom();
      } else { p.vy += this.gravity; const c = this.fly(p, 9, 0.2, 0.95); if (c && c.ny < -0.3) { p.ground = true; p.vx = p.vy = 0; } }
      return;
    }
    if (!p.rest || this.T.fits(p.x, p.y + 2, 5)) {
      p.rest = false;
      p.vy += this.gravity;
      const c = this.fly(p, 5, p.w === 'keg' ? 0.1 : 0.5, p.w === 'keg' ? 0.6 : 0.82);
      if (c && c.hit > 1) this.emit('tick', { x: p.x, y: p.y });
      if (c && c.ny < -0.5 && len(p.vx, p.vy) < 0.5) { p.rest = true; p.vx = p.vy = 0; }
    }
    if (p.fuse > 0) return;
    boom();
    if (p.w === 'walnut') {
      for (let i = 0; i < 5; i++) s.shotsFlying.push({ id: s.id++, w: 'bit', x: p.x, y: p.y - 6, vx: (i - 2) * 1.5 + rnd(s) * 0.6 - 0.3, vy: -4.2 - rnd(s) * 1.4, fuse: 0, by: p.by, age: 0, dir: 1 });
    }
  }

  stepProp(p) {
    const s = this.s;
    if (p.y > s.water) { p.gone = true; this.emit('splash', { x: p.x }); return; }
    const r = p.kind === 'trap' ? 5 : 10;
    if (p.ground && this.T.fits(p.x, p.y + 1, r) && this.T.fits(p.x, p.y + 2, r)) p.ground = false;
    if (!p.ground) {
      p.vy += this.gravity;
      const c = this.fly(p, r, 0.2, 0.7);
      if (c && c.ny < -0.4 && len(p.vx, p.vy) < 0.8) { p.ground = true; p.vx = p.vy = 0; }
    }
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
      this.emit('shot', { x: p.x, y: p.y - 12, x2: best.x, y2: best.y });
      this.hurt(best, 18);
      this.push(best, best.x > p.x ? 1.6 : -1.6, -1.8);
    }
    return any;
  }

  // ---- one tick (1/60 s) -------------------------------------------------------

  step(cmds) {
    const s = this.s;
    if (s.phase === 'over') return;
    if (cmds) for (const c of cmds) this.command(c);
    s.tick++;
    if (s.phase === 'play' || s.phase === 'retreat') if (--s.timer <= 0) this.settle();
    for (const h of s.hams) this.stepHam(h);
    if (s.burst) {
      const b = s.burst; const h = s.hams[b.by];
      if (h.dead) s.burst = null;
      else if (s.tick % 5 === 0) {
        this.hitscan(h, b.a + rint(s, -45, 45) + 3600, 560, WEAPONS.storm.dmg, 8, 1);
        if (--b.n <= 0) s.burst = null;
      }
    }
    // Shots added during the loop (cluster bits) start on the next tick.
    for (const p of s.shotsFlying.slice()) if (!p.gone) this.stepShot(p);
    for (const p of s.props.slice()) if (!p.gone) this.stepProp(p);
    for (const c of s.crates.slice()) if (!c.gone) this.stepCrate(c);
    for (const b of s.bowls) if (this.T.fits(b.x, b.y + 1, R)) { b.y += 2; if (b.y > s.water) b.gone = true; }
    for (const k of ['shotsFlying', 'props', 'crates', 'bowls']) if (s[k].some((p) => p.gone)) s[k] = s[k].filter((p) => !p.gone);
    if (s.phase === 'settle') this.settling();
  }

  settling() {
    const s = this.s;
    s.wait--;
    s.still++;
    const busy = s.burst || s.shotsFlying.length || s.props.some((p) => p.trig) || s.hams.some((h) => !h.dead && !h.ground);
    if (s.wait > 0 || (busy && s.still < 1500)) return;
    const faint = s.hams.find((h) => !h.dead && h.hp <= 0);
    if (faint) { this.kill(faint, false); s.wait = 35; return; }
    if (!s.sentried) { s.sentried = true; if (this.fireSentries()) { s.wait = 45; return; } }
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
