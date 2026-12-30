import { Terrain } from '../terrain.js';
import { rnd, rint } from '../core.js';
import { plan, raise, extent, BAY } from '../buildings.js';

/**
 * Makes a map roomier. At each cut the map is pulled apart and a new stretch of battlefield goes in between.
 *   cuts: [{ at, w, y, lots, flat, clear, art, land }]  sorted by `at`
 *     at     x in the old map. The cells of that column are drawn out over the whole gap, so floors and tunnels join up
 *     w      width of the gap      y  level of the ground that buildings stand on
 *     lots   buildings: [{ f, kind, chimney, flip }], spread evenly over the gap or its part `span: [from, to]`. See buildings.js
 *     flat   true leaves the ground level (thin floors); otherwise it gets shell holes and a trench
 *     clear  [y0, y1] removes what the column would draw between these heights; `skip` lists cell values it never draws
 *     art    x in the old map whose backdrop is drawn out over the gap, when `at` looks wrong
 *     land(T, x0, x1, o)  own ground for this gap
 *     lake   { water, v }  open water that wide in the middle of the gap, with a landing on each shore and a bridge of v
 *   town: colours of the buildings, { brick, concrete, tile, beam }
 * `map.X(x)` turns an old x into the new one.
 */
export function widen(map, { cuts, town = {} }) {
  const X = (x) => { let d = 0; for (const c of cuts) if (x >= c.at) d += c.w; return x + d; };
  const starts = cuts.map((c) => X(c.at) - c.w); const W = map.w + cuts.reduce((a, c) => a + c.w, 0);
  const specs = cuts.flatMap((c, i) => {
    const [a, b] = c.span || [0, c.w]; const wide = (l) => l.f.length * BAY + 22; const lots = c.lots || []; const gap = (b - a - lots.reduce((n, l) => n + wide(l), 0)) / (lots.length + 1); let x = starts[i] + a;
    return lots.map((l) => { x += gap; const q = { kind: 'flats', y: c.y, ...l, x: Math.round(x) }; x += wide(l); return q; });
  }); const plans = specs.map(plan);
  const make = (T, o) => {
    const old = new Terrain(map.w, map.h); map.make(old, o);
    let from = 0; let to = 0;
    const strip = (a, b) => { for (let y = 0; y < T.h; y++) T.mask.set(old.mask.subarray(y * old.w + a, y * old.w + b), y * T.w + to); to += b - a; };
    for (const c of cuts) {
      strip(from, c.at); from = c.at;
      for (let y = 0; y < T.h; y++) { const v = c.clear && y >= c.clear[0] && y < c.clear[1] ? 0 : old.mask[y * old.w + c.at]; if (v && !c.skip?.includes(v)) T.mask.fill(v, y * T.w + to, y * T.w + to + c.w); }
      to += c.w;
    }
    strip(from, map.w);
    cuts.forEach((c, i) => {
      const x0 = starts[i]; c.land?.(T, x0, x0 + c.w, o);
      if (c.lake) lake(T, x0, x0 + c.w, c.y, c.lake);
      else if (!c.flat && c.y) shell(T, x0 + 20, x0 + c.w - 20, c.y, specs.map((q, k) => [extent(plans[k]), q]).filter(([, q]) => Math.abs(q.y - c.y) < 90).map(([e]) => [e[0] - 34, e[2] + 34]), o);
    });
    plans.forEach((P, k) => raise(T, P, specs[k]));
  };
  const paint = (name, stretch) => (c, view) => {
    let l = -1e9; let r = 1e9;
    if (view.cam && view.zoom) { const h = view.w / 2 / view.zoom + 30; l = view.cam.x - h; r = view.cam.x + h; }
    const part = (x0, x1, fn) => { if (x1 < l || x0 > r) return; c.save(); c.beginPath(); c.rect(x0 - 0.5, -3000, x1 - x0 + 1, 9000); c.clip(); fn(); map[name](c, view); c.restore(); };
    let from = -4000;
    for (let i = 0; i <= cuts.length; i++) {
      const d = i ? starts[i - 1] + cuts[i - 1].w - cuts[i - 1].at : 0; const end = i < cuts.length ? cuts[i].at : map.w + 4000;
      part(from + d, end + d, () => c.translate(d, 0));
      if (stretch && i < cuts.length) part(starts[i], starts[i] + cuts[i].w, () => { c.translate(starts[i], 0); c.scale(cuts[i].w, 1); c.translate(-(cuts[i].art ?? cuts[i].at), 0); });
      from = end;
    }
  };
  if (map.colors) { const m = (map.colors.mats ??= {}); for (const [v, k] of [[23, 'brick'], [24, 'concrete'], [25, 'tile'], [27, 'beam']]) if (town[k]) m[v] = town[k]; }
  return {
    ...map, w: W, make, X, cuts: cuts.map((c, i) => [starts[i], c.w]), plans, specs,
    gear: (map.gear || []).map((g) => ({ ...g, x: X(g.x) })), sides: map.sides?.map((q) => q.map(X)),
    ...(map.back && { back: paint('back', true) }), ...(map.front && { front: map.wideFront ? (c, view) => map.front(c, view) : paint('front', false) }),
  };
}

/** Shell holes and a trench in open ground, leaving the plots of buildings alone. */
function shell(T, x0, x1, y, plots, o) {
  const free = (a, b) => a > x0 && b < x1 && !plots.some(([l, r]) => a < r && b > l); const dug = [];
  const dig = (a, b, depth, side) => {
    for (let x = a; x <= b; x++) {
      const u = Math.min(1, Math.min(x - a, b - x) / side); let d = Math.round(depth * (side * 2 >= b - a ? 1 - (1 - u) * (1 - u) : u));
      for (let q = 0; q < 70 + d; q++) if (!T.solid(x, y + q)) { d = 0; break; } // never through a roof of a tunnel
      const top = y; for (let j = top - 3; j < top + d; j++) if (j > 0) T.mask[j * T.w + x] = 0;
    }
    dug.push([a - 30, b + 30]);
  };
  const spot = (w) => { for (let t = 0; t < 30; t++) { const a = rint(o, x0, x1 - w); if (free(a, a + w) && !dug.some(([l, r]) => a < r && a + w > l)) return a; } return -1; };
  if (rnd(o) < 0.8) { const a = spot(190); if (a > 0) dig(a, a + 190, 44, 60); }
  for (let i = 0; i < 5; i++) { const w = rint(o, 80, 150); const a = spot(w); if (a > 0) dig(a, a + w, Math.round(w * 0.17), w / 2); }
}

/** A lake: banks down to a landing 46 above the water on each side, open water between them, and a bridge over it all. */
function lake(T, x0, x1, y, { water, v = 2 }) {
  const level = T.h - 42; const land = level - 46; const side = (x1 - x0 - water) / 2; const bank = side - 80;
  for (let x = x0; x < x1; x++) {
    const q = Math.min(x - x0, x1 - 1 - x); const g = q >= side ? T.h : q >= bank ? land : Math.round(y + (land - y) * (q / bank));
    for (let j = Math.max(0, y - 2); j < T.h; j++) { const i = j * T.w + x; if (j < g) T.mask[i] = 0; else if (!T.mask[i] && j > g + 26 && y - 2 < j) continue; else if (!T.mask[i]) T.mask[i] = 1; }
  }
  // The bridge sags a little, and hangs from posts that stop above the water.
  const n = x1 - x0; for (let i = -8; i < n + 8; i++) { const u = Math.min(1, Math.max(0, i / n)); T.rect(x0 + i, y + Math.round(22 * 4 * u * (1 - u)), 1, 12, v); }
}
