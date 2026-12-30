// What the camera adds on its own: the close-up setting, and how the picture shakes and rattles.
// Only for the eye. Nothing here touches the simulation, so each tablet can choose for itself.
import { CARS } from './sim/vehicles/index.js';

const saved = (key, all) => ({
  get() { try { const v = localStorage.getItem(key); return all.includes(v) ? v : all[0]; } catch { return all[0]; } },
  set(v) { try { localStorage.setItem(key, v); } catch { /* storage is optional */ } },
});
export const closeUp = saved('hh.close', ['off', 'on']);
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches;
export const SHAKES = calm ? ['gentle', 'full', 'off'] : ['full', 'gentle', 'off'];
export const shakes = saved('hh.shakes', SHAKES);

/** Close-up numbers: zoom when it starts, nearest and farthest zoom, and how far the view may be dragged (world units). */
export const CLOSE = { zoom: 1.8, min: 1.55, max: 2, x: 130, y: 85, ahead: 45, linger: 1.1 };

/** Moves (x, y) into the oval around (fx, fy) that a close-up may show. */
export function leash(x, y, fx, fy) {
  const d = Math.hypot((x - fx) / CLOSE.x, (y - fy) / CLOSE.y);
  return d <= 1 ? [x, y] : [fx + (x - fx) / d, fy + (y - fy) / d];
}

const POWER = { full: 1, gentle: 0.4, off: 0 };
/** Two slow-and-fast waves that never line up: smooth, and the same at any frame rate. */
const wave = (t, k) => Math.sin(t * 53 + k * 2.1) * 0.6 + Math.sin(t * 83.7 + k * 4.7) * 0.4;

/** Three layers: a jolt (blasts), a kick (recoil, in one direction) and a rattle (engines, falling walls, quakes). */
export class Shaker {
  constructor() { this.t = 0; this.jolt = 0; this.rattle = 0; this.hum = 0; this.kx = this.ky = this.vx = this.vy = 0; this.x = this.y = this.roll = 0; }
  /** `n` is a strength from 0 to 18, `near` how close it was to the middle of the picture (0 to 1). */
  hit(n, near = 1) { this.jolt = Math.min(1, this.jolt + (n * near) / 16); }
  tremble(n, near = 1) { this.rattle = Math.min(1.4, Math.max(this.rattle, n * near)); }
  kick(dx, dy, n) { this.vx += dx * n * 30; this.vy += dy * n * 30; }
  /** Works out this frame: x and y in points of a screen 680 high, roll in radians. */
  step(dt) {
    dt = Math.min(0.05, dt); this.t += dt; const p = POWER[shakes.get()] ?? 1;
    this.jolt = Math.max(0, this.jolt - dt * 0.95); this.rattle = Math.max(0, this.rattle - dt * 0.8);
    // The kick springs back within about a quarter of a second.
    // Small steps: one big one on a slow tablet would make the spring grow instead of settle.
    const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) for (const [q, v] of [['kx', 'vx'], ['ky', 'vy']]) { this[v] += (-420 * this[q] - 30 * this[v]) * dt / n; this[q] += this[v] * dt / n; }
    const j = this.jolt ** 1.5; const r = Math.max(this.rattle, this.hum); const { t } = this;
    this.x = p * (j * 32 * wave(t, 1) + r * 3.4 * wave(t * 2.3, 5) + this.kx);
    this.y = p * (j * 32 * wave(t, 2) + r * 3.4 * wave(t * 2.3, 6) + this.ky);
    this.roll = p * (j * 0.026 * wave(t * 0.8, 3) + r * 0.0022 * wave(t * 1.9, 7));
  }
}

/** The steady rattle of whatever is running now, from 0 to about 1. `near(x, y)` says how close a spot is to the view. */
export function humming(sim, near) {
  const s = sim.s; let n = 0; const h = sim.active; const add = (v, x, y) => { n = Math.max(n, v * near(x, y)); };
  const c = h && sim.carOf(h);
  if (c && s.phase !== 'over') {
    const fast = Math.min(1, Math.hypot(c.vx || 0, CARS[c.kind].flies ? c.vy || 0 : 0, c.v || 0));
    add(CARS[c.kind].flies ? (c.ground ? 0.12 : 0.3) : { tank: 0.65, car: 0.4, boat: 0.25 }[c.kind] * fast, c.x, c.y);
  }
  if (h && s.drill) add(0.8, h.x, h.y);
  if (h && s.ride) add(0.3, h.x, h.y);
  for (const f of s.falls) add(0.7, f.x, f.y);
  for (const p of s.shotsFlying) if (p.w === 'stampede') add(0.9, p.x, p.y);
  return n;
}
