import { dsin, dcos } from './core.js';
import { liftCells } from './loose.js';
import { isBuilt, clearCells, heapCells } from './buildings.js';

const rings = new Map();
function ring(r) {
  let p = rings.get(r);
  if (!p) {
    p = [];
    for (let i = 0; i < 20; i++) p.push([dcos(i * 180) * r, -dsin(i * 180) * r]);
    rings.set(r, p);
  }
  return p;
}

/** What a cell is made of: 0 is air. Maps may use 4 and up for their own colours. */
export const GROUND = 1;
export const WOOD = 2;
export const FOAM = 3;

/** Slippery, springy and sticky ground. Any map or weapon may use them. */
export const ICE = 20;
export const BOUNCE = 21;
export const HONEY = 22;

/** A grid of cells, one per world pixel. */
export class Terrain {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.mask = new Uint8Array(w * h);
    /** Moving solid parts, as {x, y, w, h}. The simulation keeps these up to date. */
    this.boxes = [];
  }

  solid(x, y) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.mask[y * this.w + x] !== 0) return true;
    return this.boxes.length > 0 && this.boxes.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  }

  at(x, y) {
    x = Math.round(x);
    y = Math.round(y);
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.mask[y * this.w + x] : 0;
  }

  /** True when a circle touches nothing solid. */
  fits(x, y, r) {
    if (this.solid(x, y)) return false;
    for (const [ox, oy] of ring(r)) if (this.solid(x + ox, y + oy)) return false;
    return true;
  }

  /** Unit vector pointing away from the ground around a circle. */
  normal(x, y, r) {
    let nx = 0;
    let ny = 0;
    for (const q of [r, r + 3]) {
      for (const [ox, oy] of ring(q)) {
        if (this.solid(x + ox, y + oy)) { nx -= ox; ny -= oy; }
      }
    }
    const l = Math.sqrt(nx * nx + ny * ny);
    return l < 0.001 ? [0, -1] : [nx / l, ny / l];
  }

  circle(cx, cy, r, v) {
    cx = Math.round(cx);
    cy = Math.round(cy);
    r = Math.round(r);
    const y0 = Math.max(0, cy - r);
    const y1 = Math.min(this.h - 1, cy + r);
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const half = Math.floor(Math.sqrt(r * r - dy * dy));
      const a = Math.max(0, cx - half);
      const b = Math.min(this.w - 1, cx + half);
      if (b >= a) this.mask.fill(v, y * this.w + a, y * this.w + b + 1);
    }
  }

  /** Blows a hole. Walls of buildings are tougher than soil, so a big blast takes a smaller bite out of them. */
  crater(cx, cy, r) {
    if (r < 30) { this.circle(cx, cy, r, 0); return; }
    const m = r < 70 ? MASONRY : 1; const q = r * r * m * m;
    for (let y = Math.max(0, cy - r); y <= Math.min(this.h - 1, cy + r); y++) {
      const dy = y - cy; const half = Math.floor(Math.sqrt(r * r - dy * dy));
      for (let x = Math.max(0, cx - half); x <= Math.min(this.w - 1, cx + half); x++) { const i = y * this.w + x; if (this.mask[i] && ((x - cx) * (x - cx) + dy * dy <= q || !isBuilt(this.mask[i]))) this.mask[i] = 0; }
    }
  }

  /** Turns the surface of the ground inside a circle into another material. */
  coat(cx, cy, r, v) {
    const hit = [];
    for (let y = Math.max(8, cy - r); y <= Math.min(this.h - 9, cy + r); y++) {
      for (let x = Math.max(8, cx - r); x <= Math.min(this.w - 9, cx + r); x++) {
        const i = y * this.w + x;
        if (!this.mask[i] || (x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
        if (!this.mask[i - 8 * this.w] || !this.mask[i - 8] || !this.mask[i + 8] || !this.mask[i + 8 * this.w]) hit.push(i);
      }
    }
    for (const i of hit) this.mask[i] = v;
  }

  /** Fills the air in a circle with foam, leaving a gap around each point in `holes`. */
  foam(cx, cy, r, holes) {
    for (let y = Math.max(0, cy - r); y <= Math.min(this.h - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(this.w - 1, cx + r); x++) {
        const i = y * this.w + x;
        if (this.mask[i] || (x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue;
        if (holes.some(([a, b]) => (x - a) * (x - a) + (y - b) * (y - b) < FOAM_GAP * FOAM_GAP)) continue;
        this.mask[i] = FOAM;
      }
    }
  }

  rect(x, y, w, h, v = 1) {
    x = Math.round(x);
    y = Math.round(y);
    const a = Math.max(0, x);
    const b = Math.min(this.w, x + Math.round(w));
    for (let j = Math.max(0, y); j < Math.min(this.h, y + Math.round(h)); j++) {
      if (b > a) this.mask.fill(v, j * this.w + a, j * this.w + b);
    }
  }

  /** A beam centred on x,y at an angle in tenths of a degree. */
  beam(x, y, len, thick, ang, v = 1) {
    const c = dcos(ang);
    const s = -dsin(ang);
    const R = Math.ceil(len / 2 + thick);
    for (let j = -R; j <= R; j++) {
      for (let i = -R; i <= R; i++) {
        const u = i * c + j * s;
        const w = -i * s + j * c;
        if (Math.abs(u) > len / 2 || Math.abs(w) > thick / 2) continue;
        const px = Math.round(x) + i;
        const py = Math.round(y) + j;
        if (px >= 0 && py >= 0 && px < this.w && py < this.h) this.mask[py * this.w + px] = v;
      }
    }
  }

  /** Replays one recorded change: ['c',x,y,r] a crater, ['p',x,y,ang] a plank, ['f',x,y,r,holes] foam, ['m',x,y,r,material] a coat,
   *  ['w',x,y,w,h] a piece of building taken away, ['r',x,y,w,size,seed] a heap of rubble, ['l',runs] a loose piece taken away. */
  apply(op) {
    if (op[0] === 'c') this.crater(op[1], op[2], op[3]);
    else if (op[0] === 'w') clearCells(this, op[1], op[2], op[3], op[4]);
    else if (op[0] === 'l') liftCells(this, op[1]);
    else if (op[0] === 'r') heapCells(this, op[1], op[2], op[3], op[4], op[5]);
    else if (op[0] === 'm') this.coat(op[1], op[2], op[3], op[4]);
    else if (op[0] === 'f') this.foam(op[1], op[2], op[3], op[4]);
    else this.beam(op[1], op[2], PLANK_LEN, PLANK_THICK, op[3], WOOD);
  }

  /** Distance to the first solid cell along a direction, or -1. */
  ray(x, y, dx, dy, max) {
    for (let d = 0; d <= max; d += 1.5) if (this.solid(x + dx * d, y + dy * d)) return d;
    return -1;
  }
}

export const FOAM_GAP = 15;
export const PLANK_LEN = 96;
export const PLANK_THICK = 12;
/** How much of a middling crater goes through brick and concrete; the biggest go right through. */
export const MASONRY = 0.8;
