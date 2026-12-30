// Pieces of any map that are shot loose fall down. After the ground changes, everything around the hole is followed outward on a
// coarse grid: what no longer hangs on the ground, or on something big, comes down, hurts what is below and turns into rubble.
import { isBuilt } from './buildings.js';

const C = 4; // a coarse cell is C x C world pixels; it counts as solid when half full, so a thread does not hold a wall
const BIG = 9000; // coarse cells. Anything larger stays where it is, also when it floats: islands, long walkways
const HOUSE = 300; // the same for parts of buildings, which have rules of their own in buildings.js

/** Ground change 'l': takes a loose piece away. `runs` holds [row, first, last, ...] in coarse cells. */
export function liftCells(T, runs) {
  for (let i = 0; i < runs.length; i += 3) { const x = runs[i + 1] * C; const n = Math.min(T.w, (runs[i + 2] + 1) * C); for (let y = runs[i] * C; y < Math.min(T.h, (runs[i] + 1) * C); y++) T.mask.fill(0, y * T.w + x, y * T.w + n); }
}
/** Calls fn(x, y, w, h) for every stretch of a piece. */
export const eachRun = (runs, fn) => { for (let i = 0; i < runs.length; i += 3) fn(runs[i + 1] * C, runs[i] * C, (runs[i + 2] - runs[i + 1] + 1) * C, C); };

/** `sim.s.cuts` lists the holes still to look at, `sim.s.loose` the pieces in the air. */
export class Loose {
  constructor(sim) { this.sim = sim; const { T } = sim; this.w = Math.ceil(T.w / C); this.h = Math.ceil(T.h / C); this.seen = new Int32Array(this.w * this.h); this.mark = 0; }
  /** Something was removed here. `house` only looks for bits of buildings. */
  cut(x, y, w, h, r, house = 0) { this.sim.s.cuts.push([x, y, w, h, r, house]); }
  full(cx, cy) {
    const { T } = this.sim; let n = 0;
    for (let y = cy * C; y < cy * C + C && y < T.h; y++) for (let x = cx * C; x < cx * C + C && x < T.w; x++) if (T.mask[y * T.w + x]) n++;
    return n >= (C * C) / 2;
  }
  /** Follows one piece. Returns its cells, or null when it is held. */
  follow(start, first) {
    const { w, h, seen } = this; const { T } = this.sim; const id = ++this.mark; const list = [start]; seen[start] = id; let built = 0; let held = false;
    for (let i = 0; i < list.length; i++) {
      const q = list[i]; const x = q % w; const y = (q - x) / w; if (isBuilt(T.at(x * C + 2, y * C + 2))) built++;
      if (y >= h - 2 || x <= 0 || x >= w - 1 || list.length > BIG || (built && list.length > HOUSE)) { held = true; break; }
      for (let dy = -1; dy <= 1 && !held; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx; const b = y + dy; if (b < 0 || a < 0 || a >= w) continue; const k = b * w + a; if (seen[k] === id) continue;
        if (seen[k] > first) { held = true; break; } // joins a piece that was already found to be held
        if (this.full(a, b)) { seen[k] = id; list.push(k); }
      }
      if (held) break;
    }
    return held ? null : { list, built };
  }
  look([x, y, bw, bh, r, house]) {
    const { w, h, seen } = this; const first = this.mark; const parts = []; let held = false;
    const cx = x + bw / 2; const cy = y + bh / 2;
    for (let b = Math.max(0, Math.floor((y - 6) / C)); b <= Math.min(h - 1, Math.floor((y + bh + 6) / C)); b++) for (let a = Math.max(0, Math.floor((x - 6) / C)); a <= Math.min(w - 1, Math.floor((x + bw + 6) / C)); a++) {
      const px = a * C + 2 - cx; const py = b * C + 2 - cy; if (r && px * px + py * py > (r + 7) * (r + 7)) continue;
      if (seen[b * w + a] > first || !this.full(a, b)) continue;
      const p = this.follow(b * w + a, first); if (p) parts.push(p); else held = true;
    }
    // A thing that never touched the ground, such as a shelf, keeps its largest part.
    if (!held && parts.length) parts.splice(parts.reduce((m, p, i) => (p.list.length > parts[m].list.length ? i : m), 0), 1);
    for (const p of parts) if (!house || p.built > p.list.length * 0.8) this.drop(p.list);
  }
  drop(list) {
    const { sim, w, h } = this; const { s, T } = sim; const own = new Set(list); const all = new Set(list);
    // The ragged edge goes along, unless it belongs to a neighbour.
    for (const q of list) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = (q % w) + dx; const b = Math.floor(q / w) + dy; if (a >= 0 && a < w && b >= 0 && b < h && !own.has(b * w + a) && !this.full(a, b)) all.add(b * w + a); }
    const cells = [...all].sort((a, b) => a - b); const runs = [];
    for (let i = 0; i < cells.length; i++) { const j = i; while (cells[i + 1] === cells[i] + 1 && cells[i + 1] % w) i++; runs.push(Math.floor(cells[j] / w), cells[j] % w, cells[i] % w); }
    const low = new Map(); let l = 1e9; let t = 1e9; let r = 0; let d = 0;
    for (const q of list) { const x = (q % w) * C; const y = Math.floor(q / w) * C; low.set(x, Math.max(low.get(x) || 0, y + C)); l = Math.min(l, x); r = Math.max(r, x + C); t = Math.min(t, y); d = Math.max(d, y + C); }
    const n = list.length * C * C; const id = s.id++; const mid = list[list.length >> 1]; const v = T.at((mid % w) * C + 2, Math.floor(mid / w) * C + 2);
    sim.change(['l', runs]); sim.emit('loose', { id, runs, x: l, y: t, w: r - l, h: d - t, n });
    sim.town.shake((l + r) / 2, (t + d) / 2, Math.max(r - l, d - t) / 2);
    if (n >= 160) s.loose.push({ id, runs, x: l, y: t, w: r - l, h: d - t, n, v, d: 0, vy: 0, hit: [], feet: [...low].sort((a, b) => a[0] - b[0]).filter((_, i, a) => a.length < 40 || i % 2 === 0) });
  }
  step() {
    const { sim } = this; const { s, T } = sim;
    if (s.cuts.length && !s.falls.some((f) => f.t > 0)) { const todo = s.cuts; s.cuts = []; for (const c of todo) this.look(c); }
    if (!s.loose.length) return;
    s.dust = 90;
    for (const f of s.loose) {
      f.vy = Math.min(10, f.vy + sim.gravity * 1.3); let land = false; const need = Math.max(1, f.feet.length * 0.15);
      for (let k = 0; k < f.vy && !land; k++) { let on = 0; for (const [x, y] of f.feet) if (T.solid(x + 2, y + f.d)) on++; if (on >= need) land = true; else f.d++; }
      if (f.y + f.d > s.water + 10) { f.gone = true; sim.emit('splash', { x: f.x + f.w / 2 }); continue; }
      if (f.vy > 1.4) { const heavy = f.n > 9000 ? 2 : 1; sim.town.strike(f, (o, m) => o.x > f.x - m && o.x < f.x + f.w + m && f.feet.some(([x, y]) => Math.abs(x + 2 - o.x) < m + 5 && o.y > y + f.d - 26 && o.y < y + f.d + 14), heavy); }
      if (land) { f.gone = true; const size = Math.round(Math.min(4200, f.n * 0.45)); sim.town.heap(Math.round(f.x + f.w / 2), Math.round(f.y + f.h + f.d), Math.round(Math.max(40, Math.min(f.w * 1.1, 420), Math.sqrt(size) * 2.2)), size, (s.tick * 31 + f.id * 7) % 997); }
    }
    s.loose = s.loose.filter((f) => !f.gone); sim.town.free();
  }
}
