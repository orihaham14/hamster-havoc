import { len } from './core.js';

// Buildings that fall apart. A building is a list of panels (walls, floors, roofs, stairs), each made of ordinary
// ground cells. A panel falls when too little of it is left, or when what carries it is gone. Falling pieces hurt
// whoever they hit and end as heaps of rubble that can be walked on.

/** Cell values. Every map may use them; THEMES can recolour them. */
export const BRICKS = 23; export const CONCRETE = 24; export const TILES = 25; export const RUBBLE = 26; export const BEAM = 27;
export const isBuilt = (v) => v >= BRICKS && v !== RUBBLE && v <= BEAM;

export const BAY = 166; export const STOREY = 106; const SLAB = 12; const WALL = 14; const DOOR = 62;

/**
 * Works out the panels of a building. spec: { x, y, f, kind, chimney }
 *   x, y   left edge and ground level     f  storeys of each bay from left to right, for example [2, 3, 1]
 *   kind   'house' (brick, pitched roof), 'flats' (brick, flat roof), 'works' (concrete, chimney) or 'bunker' (thick and low)
 * A panel: { x, y, w, h, lv: height rank, draw: [[x, y, w, h, value]...], ramp, on: [panels that carry it], ground, keep }
 */
export function plan(spec) {
  const { x, y, f, kind = 'flats' } = spec; const P = []; const hard = kind === 'works' || kind === 'bunker';
  const wallV = hard ? CONCRETE : BRICKS; const keep = kind === 'bunker' ? 0.36 : 0.56; const n = f.length; const top = Math.max(...f);
  const wide = kind === 'bunker' ? 22 : WALL; const walls = {}; const slabs = {};
  const add = (p) => { P.push({ on: [], keep, ...p }); return P.length - 1; };
    for (let k = 0; k < top; k++) {
    const y0 = y - k * STOREY; const yt = y0 - STOREY + SLAB; // floor and ceiling of this storey
    for (let j = 0; j <= n; j++) {
      const l = f[j - 1] || 0; const r = f[j] || 0; if (k >= Math.max(l, r)) continue;
      const wx = j === n ? x + n * BAY : x + j * BAY; const outer = k >= l || k >= r; const w = outer ? wide : WALL; const h = y0 - yt;
      const terrace = outer && k > 0 && j > 0 && j < n; // leads out onto the roof of the lower part
      const cut = !outer || k === 0 || terrace ? [y0 - DOOR, DOOR] : [y0 - 74, 46];
      walls[`${k},${j}`] = add({ wall: 1, x: wx, y: yt, w, h, lv: k * 2, on: k ? [walls[`${k - 1},${j}`]] : [], ground: !k, draw: [[wx, yt, w, cut[0] - yt, wallV], [wx, cut[0] + cut[1], w, y0 - cut[0] - cut[1], wallV]] });
    }
    // One stair per storey, swapping sides. Its foot hangs, so that one can walk under it.
    const open = []; for (let i = 0; i < n; i++) if (f[i] > k) open.push(i);
    const s = open[(k + (spec.flip ? 1 : 0)) % open.length]; const up = (k + (spec.flip ? 1 : 0)) % 2 ? -1 : 1;
    const x0 = x + s * BAY + (up > 0 ? 88 : BAY - 74); const x1 = x0 + up * 72; const foot = y0 - 44; const lift = yt - SLAB; const hole = Math.round((48 * 72) / (foot - lift)) + 12;
    const gap = [up > 0 ? x1 - hole : x1, hole];
    for (let i = 0; i < n; i++) {
      if (f[i] <= k) continue;
      const sx = x + i * BAY; const sw = BAY + (i === n - 1 || f[i + 1] <= k ? wide : 0); const v = hard || k === f[i] - 1 ? CONCRETE : BEAM;
      const draw = i === s ? [[sx, lift, gap[0] - sx, SLAB, v], [gap[0] + gap[1], lift, sx + sw - gap[0] - gap[1], SLAB, v]] : [[sx, lift, sw, SLAB, v]];
      slabs[`${k},${i}`] = add({ x: sx, y: lift, w: sw, h: SLAB, lv: k * 2 + 1, on: [walls[`${k},${i}`], walls[`${k},${i + 1}`]], draw, room: [sx + WALL, yt, BAY - WALL, y0 - yt], k, i });
    }
    add({ x: Math.min(x0 - (up > 0 ? 30 : 0), x1), y: lift, w: Math.abs(x1 - x0) + 30, h: foot + 12 - lift, lv: k * 2 + 1, on: [slabs[`${k},${s}`]], keep: 0.3, draw: [[up > 0 ? x0 - 30 : x0, foot, 30, 11, BEAM]], ramp: [x0, foot, x1, lift, BEAM], below: SLAB });
  }
  // Low walls around flat roofs, broken in places.
  for (let i = 0; i < n; i++) {
    const k = f[i] - 1; const yt = y - f[i] * STOREY; const sx = x + i * BAY; const on = [slabs[`${k},${i}`]];
    if (kind !== 'house' && (i === 0 || f[i - 1] < f[i])) add({ x: sx, y: yt - 14, w: 26, h: 14, lv: k * 2 + 2, on, draw: [[sx, yt - 14, 26, 14, wallV]] });
    if (kind !== 'house' && (i === n - 1 || f[i + 1] < f[i])) { const e = sx + BAY + wide; add({ x: e - 26, y: yt - 14, w: 26, h: 14, lv: k * 2 + 2, on, draw: [[e - 26, yt - 14, 26, 14, wallV]] }); }
  }
  if (kind === 'house') {
    // A pitched roof over the tallest part, with a stair out through a hole beside the ridge.
    let a = 0; while (f[a] < top) a++; let b = a; while (b + 1 < n && f[b + 1] === top) b++;
    const l = x + a * BAY - 16; const r = x + (b + 1) * BAY + wide + 16; const mid = (l + r) / 2; const base = y - top * STOREY; const rise = Math.min(124, (r - l) * 0.36); const half = (r - l) / 2;
    const over = []; for (let i = a; i <= b; i++) over.push(slabs[`${top - 1},${i}`]);
    add({ x: l, y: base - rise, w: half, h: rise, lv: top * 2, on: [over[0]], roof: 1, slope: [l, base - 2, mid, base - rise, TILES], draw: [] });
    add({ x: mid, y: base - rise, w: half, h: rise, lv: top * 2, on: [over[over.length - 1]], roof: 1, slope: [mid, base - rise, r, base - 2, TILES], hole: [mid + 4, mid + 122], draw: [] });
    if (rise > 90) add({ x: mid, y: base - rise, w: 112, h: rise - 30, lv: top * 2 + 1, on: [P.length - 2], keep: 0.3, draw: [[mid + 82, base - 44, 28, 11, BEAM]], ramp: [mid + 84, base - 44, mid - 2, base - rise + 2, BEAM] });
  }
  if (spec.chimney) {
    let i = f.indexOf(top); if (spec.flip) i = f.lastIndexOf(top); const cx = x + i * BAY + (spec.flip ? BAY - 34 : 8); const base = y - top * STOREY; let on = [slabs[`${top - 1},${i}`]];
    for (let q = 0; q < spec.chimney; q++) { const w = 40 - q * 3; on = [add({ x: cx + q * 1.5 | 0, y: base - (q + 1) * 64, w, h: 64, lv: top * 2 + q, on, draw: [[cx + q * 1.5 | 0, base - (q + 1) * 64, w, 64, BRICKS], [(cx + q * 1.5 | 0) - 3, base - (q + 1) * 64, w + 6, 8, CONCRETE]] })]; }
  }
  // The upper part of a wall hangs above its doorway, so it goes when no floor above holds it any more.
  P.forEach((p, k) => { if (p.wall) p.held = P.flatMap((q, i) => (q.room && q.on.includes(k) ? [i] : [])); });
  return P;
}
/** The ground a building covers: [left, top, right, bottom]. */
export const extent = (P) => P.reduce((b, p) => [Math.min(b[0], p.x), Math.min(b[1], p.y), Math.max(b[2], p.x + p.w), Math.max(b[3], p.y + p.h)], [1e9, 1e9, 0, 0]);

/** Puts the cells of a building into the ground, on a level plot. */
export function raise(T, P, spec) {
  const [l, t, r] = extent(P);
  T.rect(l - 4, t - 40, r - l + 8, spec.y - t + 40, 0);
  T.rect(l + 6, spec.y, r - l - 12, 8, CONCRETE);
  // Level the way in, where the ground around the plot is a bit higher or lower.
  for (let i = 0; i < 44; i++) for (const x of [l - 4 - i, r + 3 + i]) { const d = i >> 1; T.rect(x, spec.y - 34, 1, 34 - d, 0); for (let y = spec.y + d; y < spec.y + d + 26 && !T.solid(x, y); y++) T.rect(x, y, 1, 1, 1); }
  const line = ([x0, y0, x1, y1, v], thick, skip) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))); for (let i = 0; i <= n; i++) { const px = x0 + ((x1 - x0) * i) / n; if (!skip || px < skip[0] || px > skip[1]) T.circle(px, y0 + ((y1 - y0) * i) / n + thick / 2, thick / 2, v); } };
  for (const p of P) {
    for (const [x, y, w, h, v] of p.draw) if (w > 0 && h > 0) T.rect(x, y, w, h, v);
    if (p.slope) line(p.slope, 12, p.hole); if (p.ramp) line(p.ramp, 10);
  }
}
const amount = (T, p) => { let n = 0; for (let y = Math.max(0, p.y); y < Math.min(T.h, p.y + p.h); y++) for (let x = Math.max(0, p.x | 0); x < Math.min(T.w, p.x + p.w); x++) { const v = T.mask[y * T.w + x]; if (v && v !== RUBBLE && v !== 2 && v !== 3) n++; } return n; };
const firm = (T, p) => { let n = 0; for (let y = p.y + p.h; y < p.y + p.h + 14; y++) for (let x = p.x; x < p.x + p.w; x++) if (y < T.h && T.mask[y * T.w + x]) n++; return n / (p.w * 14) > 0.35; };

/** The buildings of one match. `sim.s.blds` says which panels still stand, `sim.s.falls` holds the pieces in the air. */
export class Town {
  constructor(sim) {
    this.sim = sim; this.plans = sim.map.plans || [];
    this.full = this.plans.map((P) => P.map((p) => amount(sim.T, p))); this.at = this.plans.map(extent);
  }
  fresh() { return this.plans.map((P) => ({ up: P.map(() => 1), chk: 0 })); }
  /** The ground changed inside a circle: look at the buildings there at the end of this tick. */
  shake(x, y, r) { this.at.forEach(([a, b, c, d], i) => { if (x + r > a && x - r < c && y + r > b && y - r < d + 20) this.sim.s.blds[i].chk = 1; }); }

  /** The biggest blasts knock over every wall near them, even where the crater does not reach. */
  blast(x, y, r) {
    const { s } = this.sim;
    this.plans.forEach((P, i) => { const b = s.blds[i]; P.forEach((p, k) => { const dx = Math.max(p.x - x, 0, x - p.x - p.w); const dy = Math.max(p.y - y, 0, y - p.y - p.h); if (b.up[k] && !p.slope && p.h > p.w && dx * dx + dy * dy < r * r) { (b.hit ??= []).push(k); b.chk = 1; } }); });
  }
  /** Finds panels that can no longer stand, and everything they carried. */
  check(i) {
    const { T, s } = this.sim; const P = this.plans[i]; const b = s.blds[i]; b.chk = 0; let fell = 0;
    const weak = P.map((p, k) => b.up[k] && (b.hit?.includes(k) || amount(T, p) < this.full[i][k] * p.keep || (p.ground && !firm(T, p))));
    for (let more = true; more;) {
      more = false;
      P.forEach((p, k) => {
        if (!b.up[k] || !(weak[k] || p.on.some((q) => !b.up[q]) || (p.held?.length && p.held.every((q) => !b.up[q])))) return;
        b.up[k] = 0; more = true; fell++;
        s.falls.push({ b: i, p: k, t: 1 + p.lv * 6, x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.w), h: Math.round(p.h), vy: 0, hit: [] });
      });
    }
    delete b.hit;
    if (fell) { const [l, , r, d] = this.at[i]; this.sim.emit('collapse', { x: (l + r) / 2, y: d, n: fell }); }
  }

  step() {
    const { sim } = this; const { s, T } = sim;
    s.blds.forEach((b, i) => { if (b.chk) this.check(i); });
    if (!s.falls.length) { if (s.dust) { s.dust--; this.free(); } return; }
    s.dust = 90;
    for (const f of s.falls) {
      if (f.t > 0) {
        if (--f.t) continue;
        const p = this.plans[f.b][f.p]; const m = p.slope || p.ramp ? 9 : 0; // sloping pieces have round ends
        sim.change(['w', f.x - m, f.y - (p.slope ? m : 0), f.w + m * 2, f.h]);
        if (p.slope) { const [ax, ay, bx, by] = p.slope; const low = Math.max(ay, by); sim.change(['w', Math.round(ay > by ? ax - 9 : bx - 26), Math.round(low - 10), 35, 30]); } // the eaves
        sim.emit('clear', { x: f.x - m, y: f.y - m, w: f.w + m * 2, h: f.h + m * 2 + 14 });
        sim.emit('breakup', { x: f.x + f.w / 2, y: f.y + f.h / 2, w: f.w, h: f.h });
      }
      f.vy = Math.min(9, f.vy + sim.gravity * 1.3); let land = false;
      for (let k = 0; k < f.vy; k++) {
        const y = f.y + f.h + 1; if (y > s.water + 10) { f.gone = true; sim.emit('splash', { x: f.x + f.w / 2 }); break; }
        if ([0.25, 0.5, 0.75].some((q) => T.solid(f.x + f.w * q, y))) { land = true; break; }
        f.y++;
      }
      if (f.gone) continue;
      if (f.vy > 1.4) this.strike(f);
      if (land) this.land(f);
    }
    s.falls = s.falls.filter((f) => !f.gone); this.free();
  }
  /** Nobody may stay wedged in the wreckage: a small nudge if that is enough, otherwise the rubble gives way. */
  free() {
    const { sim } = this; const { T } = sim;
    for (const h of sim.alive()) {
      if (h.in || T.fits(h.x, h.y, 10)) continue;
      let spot = null; for (let k = 1; k < 26 && !spot; k++) for (const [a, b] of [[0, -1], [-0.7, -0.7], [0.7, -0.7], [-1, 0], [1, 0]]) if (T.fits(h.x + a * k, h.y + b * k, 11)) { spot = [h.x + a * k, h.y + b * k]; break; }
      if (spot) [h.x, h.y] = spot; else sim.crater(h.x, h.y, 14);
    }
  }
  /** A piece hits what is under it, each thing once. One hamster takes at most 27 from falling pieces in a turn. */
  strike(f, under, times = 1) {
    const { sim } = this; const { s } = sim; const inside = under || ((o, m) => o.x > f.x - m && o.x < f.x + f.w + m && o.y > f.y - 6 && o.y < f.y + f.h + 14);
    for (const h of sim.alive()) {
      if (f.hit.includes(h.id) || !inside(h, 8)) continue;
      f.hit.push(h.id); if (h.crushT !== s.turn) { h.crushT = s.turn; h.crush = 0; }
      if (h.crush >= 3) continue;
      const k = Math.min(times, 3 - h.crush); h.crush += k; sim.hurt(h, 9 * k); sim.push(h, h.x < f.x + f.w / 2 ? -1.6 : 1.6, 1);
    }
    for (const p of s.props) if (inside(p, 6) && p.kind !== 'sentry' && !p.trig) p.trig = 12; else if (inside(p, 6) && p.kind === 'sentry' && !f.hit.includes(`p${p.id}`)) { f.hit.push(`p${p.id}`); p.hp -= 15; }
    if (sim.hitCar) for (const c of s.cars || []) if (inside(c, 14) && !f.hit.includes(`c${c.id}`)) { f.hit.push(`c${c.id}`); sim.hitCar(c, 12); }
  }
  land(f) {
    f.gone = true; const { s } = this.sim;
    const wide = Math.round(Math.max(66, f.w * 1.1)); const x = Math.round(f.x + f.w / 2); const y = Math.round(f.y + f.h);
    const size = Math.round(Math.min(2100, this.full[f.b][f.p] * 0.62)); this.heap(x, y, wide, size, (s.tick * 31 + f.p * 7) % 997);
  }
  /** Rubble comes to rest around x,y, and lifts whoever it would bury. */
  heap(x, y, wide, size, seed) {
    const { sim } = this; const { s, T } = sim;
    sim.change(['r', x, y, wide, size, seed]); sim.emit('rubble', { x, y, w: wide }); sim.town.shake(x, y, wide / 2);
    // Whoever the heap would bury ends up on top of it.
    const lift = (o, r) => { if (T.fits(o.x, o.y, r)) return true; for (let k = 1; k < 90; k++) if (T.fits(o.x, o.y - k, r)) { o.y -= k; return true; } return false; };
    const near = (o) => Math.abs(o.x - x) < wide / 2 + 14 && len(0, o.y - y) < 120;
    for (const h of sim.alive()) if (!h.in && near(h) && !lift(h, 11)) sim.crater(h.x, h.y, 15);
    for (const c of s.cars || []) if (near(c) && !lift(c, c.r || 18)) sim.crater(c.x, c.y, (c.r || 18) + 4);
    for (const p of s.props) if (near(p)) lift(p, 10);
    for (const c of s.crates) if (near(c)) lift(c, 9);
    for (const b of s.bowls) if (near(b)) lift(b, 11);
  }
}

/** Ground change 'w': takes the building out of a box and leaves everything else. */
export function clearCells(T, x, y, w, h) { for (let j = Math.max(0, y); j < Math.min(T.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(T.w, x + w); i++) { const q = j * T.w + i; const v = T.mask[q]; if (isBuilt(v) || v === 20 || v === 21 || v === 22) T.mask[q] = 0; } }
/** Ground change 'r': a heap of rubble on whatever lies below. */
export function heapCells(T, cx, y, wide, size, seed) {
  const high = size / (wide * 0.6); const half = wide >> 1;
  for (let i = -half; i <= half; i++) {
    const x = cx + i; if (x < 0 || x >= T.w) continue;
    const u = (i * i) / (half * half); const j = i + half + seed; const a = j >> 4; const e = (j & 15) / 16; const q = (n) => ((Math.imul(n + 71, 1103515245) >>> 16) & 255) / 255;
    let n = Math.round(high * (1 - u) * (0.75 + 0.5 * (q(a) * (1 - e) + q(a + 1) * e))); if (n < 1) continue;
    let t = Math.max(1, Math.min(T.h - 1, y - 24));
    if (T.mask[t * T.w + x]) { let k = 0; while (k < 60 && t > 1 && T.mask[t * T.w + x]) { t--; k++; } if (T.mask[t * T.w + x]) continue; t++; } else { let k = 0; while (t < T.h && k < 260 && !T.mask[t * T.w + x]) { t++; k++; } if (t >= T.h || k >= 260) continue; }
    while (n-- > 0 && --t > 0 && !T.mask[t * T.w + x]) T.mask[t * T.w + x] = RUBBLE;
  }
}
