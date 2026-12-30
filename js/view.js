import { makeMap, MAPS } from './sim/maps.js';
import { WEAPONS } from './sim/data.js';
import { GEAR } from './sim/gear/index.js';
import { CARS } from './sim/vehicles/index.js';
import { dsin, dcos } from './sim/core.js';
import { TEAM, ICON, THEMES, drawHamster, paintTerrain, plankPaint, paintSky, Land, ell, box, poly } from './art.js';
import { paintRooms, paintFalling, Rooms } from './rooms.js';
import { SFX } from './sound.js';
import { Renderer } from './gfx/renderer.js';
import { CLOSE, leash, Shaker, humming } from './camera.js';

const INK = '#2b1a14';
const FONT = '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif';
const rand = (a, b) => a + Math.random() * (b - a);

/** 'auto', 'high', 'medium', 'low' or 'classic' (the flat drawing, also used where WebGL2 is missing). */
export const GRAPHICS = ['auto', 'high', 'medium', 'low', 'classic'];
const LEVEL = { auto: 3, high: 3, medium: 2, low: 1 };
const setting = { get() { try { const v = localStorage.getItem('hh.graphics'); return GRAPHICS.includes(v) ? v : 'auto'; } catch { return 'auto'; } }, set(v) { try { localStorage.setItem('hh.graphics', v); } catch { /* storage is optional */ } }, slow() { try { return Number(localStorage.getItem('hh.level')) || 3; } catch { return 3; } }, setSlow(v) { try { localStorage.setItem('hh.level', v); } catch { /* same */ } } };
export const graphics = setting.get;
let engine; // the one Renderer, made when the first match starts; null when this device cannot
let level; // what 'auto' uses now; each visit tries one step better than the last one needed
/** Gets the renderer ready while the players are still choosing, so the match starts at once. */
export function warm() { if (engine === undefined && graphics() !== 'classic') engine = Renderer.make(document.getElementById('world')); }
const sheet = () => { const cv = document.createElement('canvas'); return { cv, c: cv.getContext('2d') }; };

/** Draws a match. Reads the simulation, never changes it. */
export class View {
  constructor(canvas, sim) {
    // The visible canvas takes the fingers. It holds the whole picture in classic drawing, and only text and guides above the WebGL one.
    this.cv = canvas; this.top = this.c = canvas.getContext('2d');
    this.glcv = document.getElementById('world'); this.back = sheet(); this.front = sheet(); this.slow = 0; this.frames = 0;
    this.cam = { x: sim.active.x, y: sim.active.y - 60, z: 1 };
    this.user = 1; this.manual = 0; this.shaker = new Shaker(); this.time = 0; this.breath = 1; this.linger = null;
    this.close = !!sim.cfg.close; if (this.close) this.user = CLOSE.zoom;
    this.parts = []; this.floats = []; this.shown = new Map(); this.target = null;
    this.setSim(sim);
    this.setGraphics(graphics());
  }
  /** Weapons that are aimed by tapping a far spot must be able to look there, also in close-up. */
  get roam() { const s = this.sim.s; const W = WEAPONS[s.weapon]; return !this.close || (s.phase === 'play' && W?.kind === 'target' && !W.reachRing); }
  /** 1 for something on screen, less the farther away it is. */
  near(x, y) { if (x === undefined) return 1; const d = Math.hypot(x - this.cam.x, y - this.cam.y) / Math.hypot(this.w, this.h) * 2 * this.zoom; return d < 1 ? 1 : Math.max(0.15, 1 - (d - 1) * 0.5); }
  /** Changes how the world is drawn, at any time. */
  setGraphics(v) {
    setting.set(v); if (v !== 'classic' && engine === undefined) engine = Renderer.make(this.glcv);
    this.R = v !== 'classic' && engine && !engine.lost ? engine : null; this.auto = v === 'auto'; this.slow = this.frames = 0;
    this.glcv.hidden = !this.R;
    if (this.R) { this.R.quality = this.auto ? (level ??= Math.min(3, setting.slow() + 1)) : LEVEL[v]; this.fill(); }
    this.resize();
  }
  /** Hands the match's map to the renderer. */
  fill() { const { sim } = this; const { map, seed } = sim.cfg; this.R.setMap({ id: map, map: this.map, colors: THEMES[this.theme], sim, fresh: makeMap(map, seed), land: this.land }); }

  setSim(sim) {
    this.sim = sim;
    const { map, seed } = sim.cfg; this.theme = MAPS[map].theme;
    this.map = MAPS[map];
    this.land = new Land(makeMap(map, seed), this.theme);
    for (const op of sim.s.ops) this.land.op(op, sim.T);
    this.mini = null; this.miniAt = 0; this.rooms = new Rooms(sim); this.pieces = new Map();
    this.sky = paintSky(this.theme, 1280, 720);
    if (this.R) this.fill();
  }

  resize() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth || innerWidth; const h = this.cv.clientHeight || innerHeight;
    this.w = w; this.h = h; this.d = d;
    this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
    this.base = Math.max(h / 680, w / 1150);
    // Zooming all the way out always shows the whole map.
    this.least = Math.min(0.42, w / (this.sim.T.w + 200) / this.base);
    this.gd = d; this.bd = d;
    if (this.R) { this.gd = this.R.resize(w, h, d); this.bd = Math.min(this.gd, 1.25); for (const [q, k] of [[this.front, this.gd], [this.back, this.bd]]) { q.cv.width = Math.round(w * k); q.cv.height = Math.round(h * k); } }
  }
  /** Lowers the quality when the tablet cannot keep up. */
  pace(dt) {
    if (!this.auto || document.hidden || dt > 0.09) return;
    if (++this.frames < 90) return; // the first frames load things
    this.slow += dt; if (this.frames < 210) return;
    const mean = this.slow / (this.frames - 89); this.frames = 60; this.slow = 0;
    if (mean < 1 / 42) return;
    if (this.R.quality > 1) { this.R.quality--; level = this.R.quality; setting.setSlow(level); this.resize(); }
  }
  get zoom() { return this.base * this.user * this.breath; }
  toWorld(px, py) { return [(px - this.w / 2) / this.zoom + this.cam.x, (py - this.h / 2) / this.zoom + this.cam.y]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.zoom + this.w / 2, (y - this.cam.y) * this.zoom + this.h / 2]; }
  look(x, y) { this.cam.x = x; this.cam.y = y; this.manual = 1; }
  pan(dx, dy) { this.cam.x -= dx / this.zoom; this.cam.y -= dy / this.zoom; this.manual = 1; }
  pinch(k, px, py) {
    const [x, y] = this.toWorld(px, py);
    this.user = this.close ? Math.min(CLOSE.max, Math.max(CLOSE.min, this.user * k)) : Math.min(2, Math.max(this.least, this.user * k));
    const [a, b] = this.toWorld(px, py); this.cam.x += x - a; this.cam.y += y - b; this.manual = 1;
  }

  puff(n, x, y, o) { if (this.R) { this.R.particles.puff(n, x, y, o); return; } for (let i = 0; i < n && this.parts.length < 420; i++) { const a = Math.random() * 6.3; const v = rand(o.v[0], o.v[1]); this.parts.push({ x: x + rand(-3, 3), y: y + rand(-3, 3), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g || 0, r: rand(o.r[0], o.r[1]), life: 1, k: 1 / rand(o.t[0], o.t[1]), col: o.col[Math.floor(Math.random() * o.col.length)], grow: o.grow || 0 }); } }
  say(x, y, text, col, size = 20) { this.floats.push({ x, y, text, col, size, life: 1 }); }

  events(list) {
    const soil = THEMES[this.theme].soil.concat(THEMES[this.theme].top);
    for (const e of list) {
      if (SFX[e.t]) SFX[e.t](e);
      if (this.R) this.R.particles.event(e, this);
      switch (e.t) {
        case 'carve': this.land.op(['c', e.x, e.y, e.r], this.sim.T); this.R?.changed(e.x, e.y, e.r, true); this.mini = null; this.puff(Math.min(16, e.r / 3), e.x, e.y, { v: [1, 4], up: 2, g: 0.18, r: [2, 5], t: [30, 60], col: soil }); break;
        case 'clear': this.land.op(['w', e.x, e.y, e.w, e.h], this.sim.T); this.R?.changed(e.x + e.w / 2, e.y + e.h / 2, Math.max(e.w, e.h) / 2 + 3); this.mini = null; break;
        case 'loose': { this.pieces.set(e.id, this.land.piece(e)); this.land.op(['l', e.runs], this.sim.T); this.R?.changed(e.x + e.w / 2, e.y + e.h / 2, Math.max(e.w, e.h) / 2 + 6); this.mini = null; if (e.n > 1500) this.shaker.hit(3, this.near(e.x + e.w / 2, e.y + e.h)); this.puff(8, e.x + e.w / 2, e.y + e.h / 2, { v: [0.4, 2], up: 0.3, g: 0.1, r: [3, 8], t: [30, 60], col: ['rgba(150,136,120,.6)', 'rgba(110,98,86,.55)'], grow: 0.2 }); break; }
        case 'collapse': this.shaker.hit(3 + e.n, this.near(e.x, e.y)); this.shaker.tremble(1.2, this.near(e.x, e.y)); break;
        case 'breakup': this.puff(7, e.x, e.y, { v: [0.4, 2], up: 0.4, r: [5, 13], t: [40, 80], col: ['rgba(150,136,120,.6)', 'rgba(120,106,94,.55)'], grow: 0.22 }); this.puff(9, e.x, e.y, { v: [1, 4], up: 1.5, g: 0.2, r: [2, 5], t: [40, 70], col: ['#a4614a', '#8a7464', '#9a958a'] }); break;
        case 'rubble': this.land.op(['r', e.x, e.y, e.w], this.sim.T); this.R?.changed(e.x, e.y + 60, 170); this.mini = null; this.shaker.hit(3, this.near(e.x, e.y)); this.puff(12, e.x, e.y - 8, { v: [0.6, 3], up: 0.5, r: [8, 18], t: [50, 110], col: ['rgba(160,146,128,.6)', 'rgba(126,112,98,.55)'], grow: 0.3 }); this.puff(10, e.x, e.y - 6, { v: [1, 4.5], up: 2, g: 0.2, r: [2, 5], t: [30, 60], col: ['#a4614a', '#8a7464', '#6d5b4e'] }); break;
        case 'plank': this.land.plank(e.x, e.y, e.ang); this.R?.changed(e.x, e.y, 60); this.mini = null; break;
        case 'coat': this.land.coat(this.sim.T, e.x, e.y, e.r, e.v); this.R?.changed(e.x, e.y, e.r + 2); this.mini = null; break;
        case 'boing': this.puff(6, e.x, e.y + 10, { v: [0.6, 2], r: [2, 4], t: [12, 24], col: ['#fff', '#ffd0e4'] }); break;
        case 'fx': this.puff(e.n || 10, e.x, e.y, { v: e.v || [0.5, 2.5], up: e.up ?? 1, g: e.g || 0, r: e.r || [2, 6], t: e.life || [20, 44], col: e.col || ['#fff'], grow: e.grow || 0 }); if (e.shake) this.shaker.hit(e.shake, this.near(e.x, e.y)); if (e.say) this.say(e.x, e.y - 40, e.say, '#ffd23f'); break;
        case 'foam': this.land.foam(e.x, e.y, e.r, e.holes); this.R?.changed(e.x, e.y, e.r + 2); this.mini = null; this.puff(4, e.x, e.y, { v: [1, 2.6], up: 1.5, g: 0.12, r: [2, 5], t: [20, 40], col: ['#fff', '#fff3cf', '#ffd76a'] }); break;
        case 'ignite': this.puff(16, e.x, e.y, { v: [0.6, 2.6], up: 1.6, r: [4, 9], t: [20, 44], col: ['#ffd23f', '#ff8a2a', '#ff5d3b'], grow: -0.1 }); break;
        case 'burn': this.puff(8, e.x, e.y, { v: [0.4, 1.6], up: 1.4, r: [3, 6], t: [20, 40], col: ['#ff8a2a', '#ffd23f', 'rgba(90,74,70,.6)'] }); break;
        case 'toast': this.puff(12, e.x, e.y, { v: [0.6, 2.4], up: 1.6, r: [3, 7], t: [20, 40], col: ['#fff', '#d9a35c'] }); break;
        case 'boom':
          this.shaker.hit(e.r * 0.16, this.near(e.x, e.y)); if (e.r > 55) this.shaker.tremble(e.r / 80, this.near(e.x, e.y));
          if (this.close) this.linger = { x: e.x, y: e.y - 20, till: this.time + CLOSE.linger };
          if (this.R) break; // particles.js draws its own explosion
          this.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, g: 0, r: e.r * 1.15, life: 1, k: 1 / 9, col: '#fffbe0', grow: 0.5 }, { x: e.x, y: e.y, vx: 0, vy: 0, g: 0, r: e.r * 0.5, life: 1, k: 1 / 20, col: 'ring', grow: e.r * 0.06 });
          this.puff(e.r / 4, e.x, e.y, { v: [0.5, 3], up: 0.6, r: [e.r * 0.16, e.r * 0.34], t: [18, 34], col: ['#ffd23f', '#ff8a2a', '#ff5d3b'], grow: -0.1 });
          this.puff(e.r / 6, e.x, e.y, { v: [0.3, 1.4], up: 1, r: [e.r * 0.16, e.r * 0.3], t: [40, 75], col: ['rgba(90,74,70,.55)', 'rgba(140,122,114,.5)'], grow: 0.2 }); break;
        case 'thud': this.shaker.hit(2.5, this.near(e.x, e.y)); break;
        case 'flood': this.shaker.hit(4); this.shaker.tremble(1.4); break;
        case 'hurt': this.say(e.x, e.y - 40, `-${e.n}`, '#ff4b55', 20 + Math.min(16, e.n / 4)); break;
        case 'dent': this.shaker.hit(3, this.near(e.x, e.y)); this.say(e.x, e.y - 44, `-${e.n}`, '#cfd6da', 18 + Math.min(12, e.n / 5)); this.puff(6, e.x, e.y, { v: [1, 3], g: 0.15, r: [1.5, 3], t: [14, 28], col: ['#ffd23f', '#fff', '#8d99a3'] }); break;
        case 'wreck': this.shaker.hit(9, this.near(e.x, e.y)); this.shaker.tremble(1, this.near(e.x, e.y)); this.say(e.x, e.y - 60, 'Wrecked!', '#ffd23f', 24); this.puff(22, e.x, e.y, { v: [2, 6], up: 3, g: 0.2, r: [2, 6], t: [40, 80], col: ['#4a5258', '#8d99a3', '#2a2622', '#7d8357'] }); break;
        case 'board': this.manual = 0; this.target = null; break;
        case 'heal': this.say(e.x, e.y - 40, `+${e.n}`, '#3ddc84'); this.puff(6, e.x, e.y, { v: [0.3, 1], up: 1, r: [2, 4], t: [30, 50], col: ['#3ddc84', '#bff5cf'] }); break;
        case 'gain': this.say(e.x, e.y - 58, WEAPONS[e.item].name, '#ffd23f', 17); break;
        case 'grab': this.puff(12, e.x, e.y, { v: [1, 3], r: [2, 4], t: [16, 30], col: ['#ffd23f', '#fff'] }); break;
        case 'die': this.say(e.x, e.y - 50, e.drowned ? 'Splash!' : 'Bye bye!', '#fff', 22); this.puff(18, e.x, e.y, { v: [0.5, 2.5], up: 1.5, r: [4, 9], t: [30, 60], col: ['#fff', '#ffe9c4'] }); break;
        case 'splash': this.puff(12, e.x, this.sim.s.water, { v: [1, 3], up: 3, g: 0.2, r: [2, 5], t: [24, 44], col: ['#fff', THEMES[this.theme].water] }); break;
        case 'shot': if (e.still) { if (!this.R) this.parts.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, vx: 0, vy: 0, g: 0, r: 2, life: 1, k: 1 / 7, col: 'line', grow: 0 }); break; } { const n = Math.hypot(e.x2 - e.x, e.y2 - e.y) || 1; this.shaker.kick((e.x - e.x2) / n, (e.y - e.y2) / n, ({ shotgun: 16, atrifle: 18, rifle: 12, sentry: 3 }[e.w] || 7) * this.near(e.x, e.y)); } if (this.R) break; this.parts.push({ x: e.x, y: e.y, x2: e.x2, y2: e.y2, vx: 0, vy: 0, g: 0, r: 3, life: 1, k: 1 / 8, col: 'line', grow: 0 }); this.puff(4, e.x2, e.y2, { v: [1, 2.4], r: [1.5, 3], t: [10, 22], col: ['#fff3b0', '#ffb52e'] }); break;
        case 'shards': for (let i = 0; i < 14 && !this.R; i++) { const a = i * 0.449; this.parts.push({ x: e.x, y: e.y, x2: e.x + Math.cos(a) * e.r * rand(0.6, 1), y2: e.y + Math.sin(a) * e.r * rand(0.6, 1), vx: 0, vy: 0, g: 0, r: 1.6, life: 1, k: 1 / 9, col: 'line', grow: 0 }); } break;
        case 'gas': this.puff(18, e.x, e.y, { v: [0.6, 3], r: [8, 18], t: [40, 80], col: ['rgba(176,196,60,.5)', 'rgba(140,160,44,.5)'], grow: 0.2 }); break;
        case 'cloud': case 'shield': if (this.R) break; this.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, g: 0, r: e.r, life: 1, k: 1 / 45, col: e.t === 'cloud' ? '#7df0a5' : '#6fc0ff', grow: 0, soft: 1 }); break;
        case 'tube': for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) this.puff(14, x, y, { v: [1, 3], r: [3, 6], t: [18, 34], col: ['#ffd23f', '#fff', '#9be8ff'] }); break;
        case 'turn': case 'pick': this.linger = null; this.manual = 0; this.target = null; break;
        case 'throw': { const s = this.sim.s; const big = this.sim.active.in ? 16 : 8; if (WEAPONS[e.w]?.kind === 'throw') this.shaker.kick(-dcos(s.aim), dsin(s.aim), big); } // falls through
        case 'whistle': case 'tube': case 'toast': this.manual = 0; this.target = null; break;
        case 'swing': this.swingAt = this.time; break;
      }
    }
  }

  focus() {
    const s = this.sim.s; const p = s.shotsFlying.filter((q) => q.w !== 'keg').at(-1); const f = s.foams[0] || s.pops[0]; if (f) return [f.x, f.y];
    if (p && p.y > -300) return [p.x, p.y];
    const hit = s.phase === 'settle' && s.hams.find((h) => !h.dead && !h.ground);
    if (hit) return [hit.x, hit.y];
    const fall = s.phase === 'settle' && s.cars.find((q) => !q.ground); if (fall) return [fall.x, fall.y];
    if (this.linger && this.time < this.linger.till) return [this.linger.x, this.linger.y];
    const h = this.sim.active; return [h.x + (this.close && s.phase === 'play' ? h.face * CLOSE.ahead : 0), h.y - 30];
  }

  draw(dt, ui) {
    const { sim } = this; const s = sim.s; const f = Math.min(3, dt * 60); this.time += dt;
    // In close-up the camera steps back a little while something flies.
    const wide = this.close && (s.shotsFlying.some((q) => q.w !== 'keg') || (this.linger && this.time < this.linger.till)); this.breath += ((wide ? 0.78 : 1) - this.breath) * (1 - Math.pow(0.94, f));
    const [fx, fy] = this.focus();
    if (!this.manual) { const k = 1 - Math.pow(this.close ? 0.86 : 0.9, f); this.cam.x += (fx - this.cam.x) * k; this.cam.y += (fy - this.cam.y) * k; } else if (!this.roam) {
      const [x, y] = leash(this.cam.x, this.cam.y, fx, fy); const k = 1 - Math.pow(0.7, f); this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k;
    }
    const z = this.zoom; const hw = this.w / 2 / z; const hh = this.h / 2 / z; const T = sim.T;
    const lim = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
    this.cam.x = lim(this.cam.x, hw - 260, T.w + 260 - hw); this.cam.y = lim(this.cam.y, hh - 700, T.h + 30 - hh);
    const sh = this.shaker; sh.hum = humming(sim, (x, y) => this.near(x, y)); sh.step(dt);
    const pt = this.h / 680 / z; const cx = this.cam.x + sh.x * pt; const cy = this.cam.y + sh.y * pt; this.tilt(sh.roll);

    const cover = Math.max(this.w / 1280, this.h / 720);
    const far = this.sky.map((img, i) => {
      const k = cover * (1 + i * 0.12); const w = 1280 * k; const h = 720 * k;
      return [(this.w - w) * Math.min(1, Math.max(0, cx / T.w)), (this.h - h) * Math.min(1, Math.max(0, cy / T.h)), w, h];
    });
    /** Starts painting on a canvas, in world units. */
    const on = (q, d, clear) => { this.c = q; q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; if (clear) q.clearRect(0, 0, q.canvas.width, q.canvas.height); const k = d * z; q.setTransform(k, 0, 0, k, d * (this.w / 2 - cx * z), d * (this.h / 2 - cy * z)); return q; };
    const { R } = this;
    if (R?.lost) { this.R = null; this.glcv.hidden = true; this.resize(); return this.draw(0, ui); }
    if (!R && engine?.restored && graphics() !== 'classic') { engine = Renderer.make(this.glcv); this.setGraphics(graphics()); return this.draw(0, ui); }
    if (R) {
      this.pace(dt); R.begin(this, dt, cx, cy);
      // The backdrop stands at the back of the ground, so it is drawn a little smaller, and a little more of it is in view.
      const [ex, ey, ek] = R.eye; const past = Object.create(this, { w: { value: this.w / (1 - ek) + 40 * z } });
      const back = (clear) => { const q = on(this.back.c, this.bd, clear); q.translate(ex, ey); q.scale(1 - ek, 1 - ek); q.translate(-ex, -ey); return q; };
      this.map.back?.(back(true), past); paintRooms(back(), past); R.scenery.paint(back(), [R.box[0] - 60, R.box[1] - 60, R.box[2] + 120, R.box[3] + 120], T);
      const q = on(this.front.c, this.gd, true); on(this.top, this.d, true); this.c = q;
      this.things(q, cx, cy, hw, hh); this.actors(q);
      this.c = this.top; this.guides(this.top, ui); this.notes(this.top, f);
      R.draw(this, this.back.cv, this.front.cv, far.map(([x, y, w, h], i) => [(i ? (this.w - w) / 2 - (cx - T.w / 2) * z * [0, 0.05, 0.13][i] : x) / this.w, 1 - (y + h) / this.h, w / this.w, h / this.h]));
      return;
    }
    const c = on(this.top, this.d, true); c.save(); c.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.sky.forEach((img, i) => c.drawImage(img, ...far[i])); c.restore();
    this.waves(c, s.water - 6, 0.5, cx, hw);
    this.map.back?.(c, this); paintRooms(c, this);
    this.land.draw(c, cx - hw, cy - hh, cx + hw, cy + hh);
    this.things(c, cx, cy, hw, hh); this.guides(c, ui); this.actors(c);
    for (const q of s.flames) this.flame(q);
    this.particles(c, f);
    this.waves(c, s.water, 0.78, cx, hw);
    this.notes(c, f);
  }
  /** Tips the finished picture, and enlarges it just enough that no corner shows. */
  tilt(a) {
    const k = Math.abs(a) < 0.0003 ? '' : `rotate(${a.toFixed(5)}rad) scale(${(1 + Math.abs(a) * Math.max(this.w / this.h, this.h / this.w)).toFixed(5)})`;
    if (k !== this.tip) { this.tip = k; this.cv.style.transform = this.glcv.style.transform = k; }
  }
  /** Working parts, bowls, props and crates. */
  things(c, cx, cy, hw, hh) {
    const s = this.sim.s; paintFalling(c, this);
    for (const g of s.gear) if (Math.abs(g.x - cx) < hw + 80 && Math.abs(g.y - cy) < hh + 80) this.gear(g);
    for (const b of s.bowls) this.bowl(b);
    for (const p of s.props) this.prop(p);
    for (const q of s.crates) this.crate(q);
  }
  /** Hamsters, the rope and everything in the air. */
  actors(c) {
    const { sim } = this; const s = sim.s;
    if (s.rope) { const h = sim.active; poly(c, [[s.rope.x, s.rope.y], [h.x, h.y - 6]], null, INK, 5, false); poly(c, [[s.rope.x, s.rope.y], [h.x, h.y - 6]], null, '#5fa845', 2.6, false); ell(c, s.rope.x, s.rope.y, 5, 5, '#8fdc62'); }
    for (const q of s.cars) this.car(q);
    for (const h of s.hams) if (!h.dead) this.ham(h);
    this.map.front?.(c, this);
    for (const g of s.gas) this.gas(c, g);
    for (const p of s.shotsFlying) this.flying(p);
  }
  /** A cloud of poison: puffs that roll over each other, with a rim that shows how far it reaches. */
  gas(c, g) {
    const r = WEAPONS.gas.r; const seen = this.shown.get(`g${g.id}`) || { x: g.x, n: 0 }; seen.x += (g.x - seen.x) * 0.03; seen.n = Math.min(1, seen.n + 0.03); this.shown.set(`g${g.id}`, seen);
    if (Math.abs(seen.x - this.cam.x) > this.w / 2 / this.zoom + r * 1.4) return;
    const t = this.time; const thick = (0.13 + 0.045 * g.ttl) * seen.n; c.save(); c.translate(seen.x, g.y);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 0.12 * (i % 2 ? 1 : -1); const d = r * 0.86 * Math.sqrt((i + 0.5) / 16); const q = r * (0.42 + 0.1 * Math.sin(t * 0.8 + i * 1.9)); const x = Math.cos(a) * d; const y = Math.sin(a) * d * 0.8;
      const o = c.createRadialGradient(x, y, 0, x, y, q); const col = i % 3 ? '178,190,52' : '132,148,38'; o.addColorStop(0, `rgba(${col},${thick * 1.5})`); o.addColorStop(0.6, `rgba(${col},${thick})`); o.addColorStop(1, `rgba(${col},0)`); ell(c, x, y, q, q, o, null);
    }
    c.setLineDash([4, 8]); ell(c, 0, 0, r, r, null, 'rgba(226,238,110,.8)', 2); c.setLineDash([]); c.restore(); this.text(String(g.ttl), seen.x, g.y - r * 0.72, 15, '#dfe87a');
  }
  /** Health bars and floating words. */
  notes(c, f) {
    for (const q of this.sim.s.cars) this.carLabel(q);
    for (const h of this.sim.s.hams) if (!h.dead && !h.in) this.label(h);
    for (const t of this.floats) { t.life -= 0.013 * f; t.y -= 0.6 * f; c.globalAlpha = Math.max(0, Math.min(1, t.life * 2.4)); this.text(t.text, t.x, t.y, t.size, t.col); }
    c.globalAlpha = 1; this.floats = this.floats.filter((t) => t.life > 0);
  }

  text(t, x, y, size, col) {
    let c = this.c; if (c === this.front.c) { const m = c.getTransform(); const k = this.d / this.gd; c = this.top; c.save(); c.setTransform(m.a * k, m.b * k, m.c * k, m.d * k, m.e * k, m.f * k); this.c = c; this.text(t, x, y, size, col); this.c = this.front.c; c.restore(); return; }
    c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size * 0.26; c.strokeStyle = INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }

  waves(c, y, alpha, cx, hw) {
    const t = this.time; c.globalAlpha = alpha; c.fillStyle = THEMES[this.theme].water; c.beginPath(); const a = cx - hw - 20; const b = cx + hw + 20; c.moveTo(a, y + 900);
    for (let x = a; x <= b; x += 14) c.lineTo(x, y + Math.sin(x * 0.02 + t * 1.6 + alpha * 9) * 5 + Math.sin(x * 0.047 - t) * 2.5);
    c.lineTo(b, y + 900); c.fill(); c.globalAlpha = 1;
  }

  ham(h) {
    const { c, sim } = this; const s = sim.s; const act = h.id === s.active && s.phase !== 'over';
    const seen = this.shown.get(h.id) || { x: h.x, hp: h.hp, hurt: 0 };
    if (h.hp < seen.hp) seen.hurt = 40;
    if (seen.hurt > 0) seen.hurt--;
    const walk = h.ground && Math.abs(h.x - seen.x) > 0.3; seen.x = h.x; seen.hp = h.hp; this.shown.set(h.id, seen);
    c.save(); c.translate(h.x, h.y);
    if (h.in) { c.restore(); if (act && s.phase === 'play' && !s.moved) this.pointer(h); return; }
    if (h.shield) { c.globalAlpha = 0.3 + Math.sin(this.time * 4) * 0.08; ell(c, 0, -5, 25, 25, '#6fc0ff', '#1f8fff', 2); c.globalAlpha = 1; }
    if (h.tumble && !h.ground) c.rotate((h.x + h.y) * 0.06);
    let aim = 0; let weapon = null;
    if (act && s.phase === 'play') { weapon = s.weapon; aim = (s.aim * Math.PI) / 1800; if (aim > Math.PI) aim -= 2 * Math.PI; if (h.face < 0) { aim = Math.PI - aim; if (aim > Math.PI) aim -= 2 * Math.PI; } if (this.swingAt && this.time - this.swingAt < 0.3) { weapon = 'bat'; } }
    drawHamster(c, { sun: this.R ? Math.sign(this.R.look.sun[0]) : -1, role: h.role, team: h.team, face: h.face, t: this.time, k: h.id, walk, items: h.items.length, hurt: seen.hurt > 0, weapon, aim, air: !h.ground, blink: (this.time + h.id * 0.7) % 3.4 < 0.13 });
    c.restore();
    if (act && s.ride) { c.save(); c.translate(h.x, h.y); c.scale(h.face, 1); WEAPONS[s.ride.w].drawRide?.(c, h, this); c.restore(); }
    if (act && s.phase === 'play' && !s.moved) this.pointer(h);
  }
  pointer(h) { const y = h.y - (h.in ? 78 : 66) + Math.sin(this.time * 6) * 4; poly(this.c, [[h.x - 9, y - 9], [h.x + 9, y - 9], [h.x, y + 3]], TEAM[h.team].main, '#fff', 2.4); }
  /** A vehicle with whoever drives it. */
  car(q) {
    const { c, sim } = this; const s = sim.s; const K = CARS[q.kind]; const h = s.hams[q.by]; const T = sim.T;
    if (Math.abs(q.x - this.cam.x) > this.w / 2 / this.zoom + 90) return;
    const mine = h && h.id === s.active && s.phase !== 'over'; const seen = this.shown.get(`c${q.id}`) || { hp: q.hp, hurt: 0, lean: 0, x: q.x };
    if (q.hp < seen.hp) seen.hurt = 14; if (seen.hurt > 0) seen.hurt--; seen.hp = q.hp;
    // Lean with the ground, the waves or the wind.
    let lean = 0;
    if (K.floats && q.ground) lean = Math.sin(this.time * 1.5 + q.id) * 0.035 - q.v * 0.03; else if (K.flies) lean = q.ground ? 0 : q.vx * 0.07; else if (q.ground) {
      const foot = (x) => { const d = T.ray(x, q.y - K.r, 0, 1, K.r * 2 + 22); return d < 0 ? K.r * 2 + 6 : d; }; const w = K.half * 0.62; lean = Math.max(-0.8, Math.min(0.8, Math.atan2(foot(q.x + w) - foot(q.x - w), w * 2)));
    } else lean = Math.max(-0.5, Math.min(0.5, q.vy * 0.05 * (q.vx < 0 ? -1 : 1)));
    seen.lean += (lean - seen.lean) * 0.25; const moving = Math.abs(q.x - seen.x) > 0.2; seen.x = q.x; this.shown.set(`c${q.id}`, seen);
    let aim = q.kind === 'heli' ? -0.2 : 0.15; if (mine && s.phase === 'play') { aim = (s.aim * Math.PI) / 1800; if (q.face < 0) aim = Math.PI - aim; aim += seen.lean * q.face; }
    const o = { car: q, aim, on: !!h, col: h ? TEAM[h.team] : null, t: this.time };
    c.save(); c.translate(q.x + (seen.hurt ? rand(-2, 2) : 0), q.y + (h && moving && !K.flies ? Math.sin(this.time * 40) * 0.4 : 0) + (K.floats ? Math.sin(this.time * 1.9 + q.id) * 1.2 : 0)); c.rotate(seen.lean); c.scale(q.face, 1);
    K.under(c, o, this);
    if (h) { const [x, y, k] = K.head; c.save(); c.translate(x, y); drawHamster(c, { sun: this.R ? Math.sign(this.R.look.sun[0]) : -1, role: h.role, team: h.team, t: this.time, k: h.id, items: h.items.length, hurt: seen.hurt > 0, blink: (this.time + h.id * 0.7) % 3.4 < 0.13, scale: k }); c.restore(); }
    K.draw(c, o, this); c.restore();
    if (h && this.R && q.kind === 'car') this.R.light(q.x + q.face * 60, q.y - 6, 130, '#ffe9b0', 0.6);
    if (q.hp < K.hp * 0.4 && Math.random() < 0.12) this.puff(1, q.x - q.face * 10, q.y - K.r, { v: [0.1, 0.5], up: 1, r: [3, 6], t: [30, 60], col: ['rgba(60,52,48,.6)'], grow: 0.12 });
  }
  /** Health of a vehicle, and fuel while it is being driven. */
  carLabel(q) {
    const s = this.sim.s; const K = CARS[q.kind]; const c = this.c; const y = q.y - K.r - (q.kind === 'boat' ? 34 : 28) - (q.by >= 0 ? 8 : 0); const h = s.hams[q.by];
    if (h) this.text(`${h.name} ${h.hp}`, q.x, y - 7, 12, '#fff'); else if (q.hp === K.hp) return;
    box(c, q.x - 26, y, 52, 7, 3.5, 'rgba(43,26,20,.85)', null); box(c, q.x - 24.5, y + 1.5, Math.max(3, 49 * (q.hp / K.hp)), 4, 2, h ? TEAM[h.team].main : '#cfd6da', null);
    if (h && h.id === s.active) { box(c, q.x - 26, y + 8.5, 52, 5, 2.5, 'rgba(43,26,20,.85)', null); if (q.fuel > 0) box(c, q.x - 25, y + 9.5, Math.max(1, 50 * (q.fuel / K.fuel)), 3, 1.5, '#ffc629', null); }
  }
  label(h) {
    const c = this.c; const y = h.y - 42; const w = 40; const col = TEAM[h.team];
    box(c, h.x - w / 2, y, w, 7, 3.5, 'rgba(43,26,20,.85)', null); if (h.hp > 0) box(c, h.x - w / 2 + 1.5, y + 1.5, Math.max(3, (w - 3) * (h.hp / h.max)), 4, 2, col.main, null);
    if (this.user > 0.6) this.text(`${h.name} ${h.hp}`, h.x, y - 5, 12, '#fff');
  }

  gear(g) { const c = this.c; c.save(); c.translate(g.x, g.y); GEAR[g.kind].draw(c, g, this); c.restore(); }
  flame(f) {
    const c = this.c; const h = (f.ttl > 1 ? 21 : 14) + Math.sin(this.time * 14 + f.id * 2) * 4; const x = f.x + Math.sin(this.time * 9 + f.id) * 1.5;
    ell(c, x, f.y - h / 2 + 2, 8, h / 2 + 2, 'rgba(255,93,43,.85)', null); ell(c, x, f.y - h / 3 + 1, 5, h / 3, '#ffb52e', null); ell(c, x, f.y - 3, 2.8, 4, '#fff3a8', null);
  }
  /** The mini-map: ground, water, gear, hamsters and what the camera sees. */
  drawMini(cv) {
    const T = this.sim.T; const s = this.sim.s; const k = 16;
    if (!this.mini && this.time > this.miniAt) { this.mini = paintTerrain(T, this.theme, k); this.miniAt = this.time + 0.4; this.miniOld = this.mini; }
    const land = this.mini || this.miniOld; if (!land) return;
    const W = cv.width; const H = cv.height; const z = W / T.w; const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = THEMES[this.theme].sky[0]; c.fillRect(0, 0, W, H); c.imageSmoothingEnabled = false; c.drawImage(land, 0, 0, W, H);
    c.fillStyle = THEMES[this.theme].water; c.fillRect(0, s.water * z, W, H);
    for (const q of s.crates) { c.fillStyle = '#7a4a22'; c.fillRect(q.x * z - 2, q.y * z - 2, 5, 5); }
    for (const q of s.cars) { c.fillStyle = q.by < 0 ? '#e9e4d2' : TEAM[s.hams[q.by].team].light; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.roundRect(q.x * z - 7, q.y * z - 4, 14, 8, 2); c.fill(); c.stroke(); }
    for (const b of s.bowls) if (!b.rest) { c.fillStyle = b.big ? '#ffc629' : '#ff7eb6'; c.beginPath(); c.arc(b.x * z, b.y * z, 4, 0, 7); c.fill(); }
    for (const h of s.hams) if (!h.dead) { const me = h.id === s.active; c.beginPath(); c.arc(h.x * z, h.y * z, me ? 7 : 5, 0, 7); c.fillStyle = TEAM[h.team].main; c.fill(); c.lineWidth = me ? 3 : 1.5; c.strokeStyle = me ? '#fff' : INK; c.stroke(); }
    const w = this.w / this.zoom; const h = this.h / this.zoom; c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect((this.cam.x - w / 2) * z, (this.cam.y - h / 2) * z, w * z, h * z);
  }

  bowl(b) {
    const c = this.c; c.save(); c.translate(b.x, b.y + 11); const col = b.big ? '#ffc629' : '#ff7eb6';
    if (!b.rest) { c.globalAlpha = 0.24 + Math.sin(this.time * 3) * 0.08; ell(c, 0, -8, 34, 30, b.big ? '#ffe98a' : '#ffd0e6', null); c.globalAlpha = 1; for (const [x, y] of [[-7, -13], [0, -16], [7, -13], [-2, -12], [4, -12]]) ell(c, x, y, 3.6, 5, x ? '#e8d6b0' : '#c47a2c', INK, 1, x * 0.1); }
    poly(c, [[-17, -12], [17, -12], [12, 0], [-12, 0]], col); ell(c, 0, -6, 3, 3, '#fff', null);
    if (b.rest) this.text(String(b.rest), 0, -18, 15, '#fff');
    c.restore();
  }
  prop(p) {
    const c = this.c; c.save(); c.translate(p.x, p.y);
    const W = WEAPONS[p.kind]; if (W?.prop) { if (W.drawProp) W.drawProp(c, p, this); else { c.scale(0.7, 0.7); W.icon(c); } c.restore(); return; }
    if (p.kind === 'trap') { c.translate(0, -3); c.scale(0.72, 0.72); ICON.trap(c); if (p.trig ? this.time * 12 % 2 < 1 : p.arm > 0 && this.time * 4 % 2 < 1) ell(c, -12, 0, 3, 3, '#ff2d3b'); if (p.team >= 0) ell(c, 14, 6, 3, 3, TEAM[p.team].main); } else if (p.kind === 'barrel') {
      if (p.trig) c.translate(rand(-1.5, 1.5), 0);
      box(c, -10, -13, 20, 23, 5, '#e2392f', INK, 1.8); box(c, -10, -7, 20, 3, 0, '#8d99a3', INK, 1); box(c, -10, 3, 20, 3, 0, '#8d99a3', INK, 1); poly(c, [[1, -4], [-4, 1], [0, 1], [-1, 4], [4, -1], [0, -1]], '#ffd23f', null);
      box(c, -8.4, -11.6, 2.4, 20, 1.2, 'rgba(255,255,255,.35)', null); box(c, 5.6, -12, 3.2, 21, 1.4, 'rgba(60,6,4,.35)', null); for (const [x, y, a, b] of [[-5, -10, 1.6, 0.9], [6, 7, 2, 1.1], [-7, 7.6, 1.8, 1], [3.6, -9.5, 1.1, 0.7]]) ell(c, x, y, a, b, 'rgba(84,44,26,.8)', null); poly(c, [[-3, -10.5], [2, -11.2]], null, 'rgba(255,230,220,.6)', 0.5, false);
    } else { c.translate(0, -4); if (p.id) { const f = this.sim.s.hams.find((h) => !h.dead && h.team !== p.team); if (f && f.x < p.x) c.scale(-1, 1); } ICON.sentry(c); ell(c, -2, -2, 2.6, 2.6, TEAM[p.team].main); }
    c.restore();
  }
  crate(q) {
    const c = this.c; c.save(); c.translate(q.x, q.y);
    if (q.chute) { for (const x of [-16, 0, 16]) poly(c, [[x, -34], [0, -8]], null, INK, 1, false); c.beginPath(); c.ellipse(0, -34, 22, 17, 0, Math.PI, 0); c.quadraticCurveTo(14, -38, 7, -34); c.quadraticCurveTo(0, -38, -7, -34); c.quadraticCurveTo(-14, -38, -22, -34); c.fillStyle = '#ff7eb6'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); } else c.translate(0, Math.sin(this.time * 3 + q.id) * 0.8);
    box(c, -11, -11, 22, 20, 3, q.item === 'heal' ? '#fff' : '#d49a56', INK, 1.8);
    // Planks, corner irons and nails.
    for (const y of [-4.5, 2.2]) { poly(c, [[-10, y], [10, y]], null, 'rgba(60,34,16,.5)', 0.8, false); poly(c, [[-10, y + 0.8], [10, y + 0.8]], null, 'rgba(255,240,210,.35)', 0.5, false); } for (const x of [-9.8, 6.2]) { box(c, x, -9.8, 3.6, 17.6, 0.6, 'rgba(70,52,38,.4)', null); for (const y of [-7.6, -1.2, 5.4]) ell(c, x + 1.8, y, 0.7, 0.7, '#2b1a14', null); } box(c, -10, 5.6, 20, 2.4, 1, 'rgba(50,30,16,.3)', null);
    if (q.item === 'heal') { c.scale(0.55, 0.55); c.translate(0, -1); ICON.heart(c); } else { c.scale(0.5, 0.5); ICON[q.item](c); }
    c.restore();
  }
  flying(p) {
    const c = this.c; c.save(); c.translate(p.x, p.y);
    {
      const W = WEAPONS[p.w]; const k = W.size || 0.7;
      c.save(); if (W.draw) W.draw(c, p, this); else { c.scale(k, k); if (W.upright) c.translate(0, -6); else c.rotate(p.rest ? 0 : (p.x + p.age * p.dir * 2) * 0.09); ICON[W.face || p.w](c); } c.restore();
      if (p.fuse > 0 && !W.hideFuse) this.text(String(Math.ceil(p.fuse / 60)), 0, -18, 17, p.fuse < 70 ? '#ff4b55' : '#fff');
    }
    c.restore();
  }

  /** Aim line, blast preview and targets, for whoever's turn it is. */
  guides(c, ui) {
    const { sim } = this; const s = sim.s; const h = sim.active; const W = WEAPONS[s.weapon];
    if (s.phase !== 'play' || s.pilot || !h || h.dead || s.rope || s.drill || s.ride || !W) return;
    const dx = dcos(s.aim); const dy = -dsin(s.aim); const ok = sim.canUse(s.weapon);
    c.globalAlpha = ok ? 1 : 0.35;
    if (W.kind === 'throw') {
      const long = h.role === 'gunner' ? 62 : 24; const p = ui.power || s.power || 70; const v = (W.speed * (this.map.throw || 1) * p) / 100;
      const mz = W.muzzle || 16; let x = h.x + dx * mz; let y = h.y - 3 + dy * mz; let vx = dx * v; let vy = dy * v;
      const wind = W.wind ? sim.wind * 0.0042 * (h.role === 'sniper' ? 0.5 : 1) : 0;
      for (let i = 1; i <= long; i++) { vy += sim.gravity; vx += wind; x += vx; y += vy; if (i % 3 === 0) ell(c, x, y, 4 - (i / long) * 2, 4 - (i / long) * 2, '#fff', INK, 1.2); }
      if (s.power > 0) { c.save(); c.translate(h.x, h.y - 3); c.rotate(-(s.aim * Math.PI) / 1800); const q = s.power / 100; const g = c.createLinearGradient(20, 0, 110, 0); g.addColorStop(0, '#ffe14d'); g.addColorStop(1, '#ff3b30'); poly(c, [[20, -2], [20 + 90 * q, -2 - 9 * q], [20 + 90 * q, 2 + 9 * q], [20, 2]], g, INK, 1.6); c.restore(); }
    } else if (W.kind === 'aim') {
      const n = W.reach || (h.role === 'gunner' ? 460 : 190);
      const d = sim.T.ray(h.x + dx * 16, h.y + dy * 16, dx, dy, n); const e = d < 0 || W.through ? n : d;
      for (let i = W.muzzle ? W.muzzle + 8 : 24; i < e; i += 14) ell(c, h.x + dx * i, h.y - 3 + dy * i, 2.6, 2.6, '#fff', INK, 1.1);
      if (s.weapon === 'rope' && d >= 0) ell(c, h.x + dx * (d + 16), h.y + dy * (d + 16), 7, 7, '#8fdc62', INK, 2);
    } else if (W.kind === 'use') {
      const r = W.ring; if (r) { c.setLineDash([8, 8]); ell(c, h.x, h.y, r, r, 'rgba(255,255,255,.14)', '#fff', 2.4); c.setLineDash([]); }
    } else if (W.reachRing) { c.setLineDash([8, 8]); ell(c, h.x, h.y, W.reachRing, W.reachRing, 'rgba(255,255,255,.1)', '#fff', 2); c.setLineDash([]); }
    c.globalAlpha = 1;
    const t = this.target;
    if (t && W.kind === 'target' && ui.mine) {
      if (s.weapon === 'plank') { const good = sim.plankOk(t.x, t.y, ui.angle); c.globalAlpha = 0.75; plankPaint(c, t.x, t.y, ui.angle); c.globalAlpha = 1; if (!good) { c.save(); c.translate(t.x, t.y); c.rotate((-ui.angle * Math.PI) / 1800); box(c, -48, -6, 96, 12, 2, 'rgba(255,45,59,.6)', null); c.restore(); } } else {
        const good = !W.fits || W.fits(sim, t.x, t.y); const col = good ? '#fff' : '#ff4b55'; const r = 17 + Math.sin(this.time * 6) * 2; ell(c, t.x, t.y, r, r, null, INK, 6); ell(c, t.x, t.y, r, r, null, col, 3);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly(c, [[t.x + a * 9, t.y + b * 9], [t.x + a * 26, t.y + b * 26]], null, col, 3, false);
      }
    }
  }

  particles(c, f) {
    for (const p of this.parts) {
      p.life -= p.k * f; if (p.life <= 0) continue;
      p.vy += p.g * f; p.x += p.vx * f; p.y += p.vy * f; p.r = Math.max(0.2, p.r + p.grow * f);
      c.globalAlpha = p.soft ? p.life * 0.35 : Math.min(1, p.life * 2);
      if (p.col === 'line') poly(c, [[p.x, p.y], [p.x2, p.y2]], null, '#fff7b0', 3, false);
      else if (p.col === 'ring') { c.beginPath(); c.arc(p.x, p.y, p.r * 1.6, 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 6 * p.life; c.stroke(); } else { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1; this.parts = this.parts.filter((p) => p.life > 0);
  }
}
