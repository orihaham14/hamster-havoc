// Paints the wreckage of war on small canvases once per match: ruined houses, dead trees, sandbags, wire, guns, rubble.
// Everything is flat paint with grain here; the backdrop pass (scenery.js) gives it relief and light.
export const rng = (seed) => { let a = seed >>> 0 || 1; return (lo = 0, hi = 1) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return lo + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo); }; };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const shade = (h, k, a = 1) => { const c = hex(h); return `rgba(${c.map((v) => Math.max(0, Math.min(255, v * k)) | 0).join()},${a})`; };
const sheet = (w, h) => { const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h); return [cv, cv.getContext('2d')]; };

let grain;
/** Blotches and speckles to lay over paint. */
function noise() {
  if (grain) return grain;
  const S = 256; const [cv, c] = sheet(S, S); const img = c.createImageData(S, S); const r = rng(5);
  const grid = (n) => { const g = Array.from({ length: n * n }, () => r()); return (x, y) => { const u = (x / S) * n; const v = (y / S) * n; const i = u | 0; const j = v | 0; const f = u - i; const e = v - j; const at = (a, b) => g[(b % n) * n + (a % n)]; const s = f * f * (3 - 2 * f); const t = e * e * (3 - 2 * e); return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t; }; };
  const a = grid(6); const b = grid(17); const d = grid(60);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = a(x, y) * 0.45 + b(x, y) * 0.3 + d(x, y) * 0.15 + r() * 0.1; const k = (y * S + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = v > 0.5 ? 235 : 12; img.data[k + 3] = Math.min(255, Math.abs(v - 0.5) * 900); }
  c.putImageData(img, 0, 0); grain = cv; return cv;
}
/** Dirt on everything already painted. */
function weather(c, w, h, k = 0.3, low = 0.45) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = k; const p = c.createPattern(noise(), 'repeat'); c.fillStyle = p; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.globalAlpha = 1; const g = c.createLinearGradient(0, c.canvas.height * 0.4, 0, c.canvas.height); g.addColorStop(0, 'rgba(38,28,20,0)'); g.addColorStop(1, `rgba(38,28,20,${low})`); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
}
function rubble(c, r, x0, x1, base, high, cols) {
  for (let i = 0; i < (x1 - x0) * 0.55; i++) {
    const u = r(); const x = x0 + u * (x1 - x0); const top = high * Math.sin(Math.PI * u) * (0.7 + 0.3 * Math.sin(u * 17)); const y = base - r() ** 1.5 * top; const s = r(2, 8) * (1.1 - (base - y) / (high + 1) * 0.5);
    c.save(); c.translate(x, y); c.rotate(r(0, 3)); c.fillStyle = shade(cols[(r() * cols.length) | 0], r(0.45, 1.05)); c.fillRect(-s, -s * 0.5, s * 2, s); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(-s, s * 0.15, s * 2, s * 0.35); c.restore();
  }
}
/** One wall with a torn top edge. Returns its outline as x => y. */
function wall(c, r, x0, w, h, base, look, holes, dark) {
  const step = 9; const n = Math.ceil(w / step); const tops = []; const peak = r(0.1, 0.9); let y = 0;
  for (let i = 0; i <= n; i++) { const u = i / n; const want = h * (0.42 + 0.58 * Math.max(0, 1 - Math.abs(u - peak) * r(1.3, 1.9))); y = i ? y + (want - y) * 0.35 + r(-13, 13) : want; tops.push(base - Math.max(24, Math.min(h, Math.round(y / 5) * 5))); }
  c.save(); c.beginPath(); c.moveTo(x0, base); tops.forEach((t, i) => { const x = Math.min(x0 + w, x0 + i * step); c.lineTo(x, t); c.lineTo(Math.min(x0 + w, x + step), t); }); c.lineTo(x0 + w, base); c.closePath(); c.clip();
  c.fillStyle = shade(look.brick, 0.42 * dark); c.fillRect(x0, base - h, w, h);
  for (let j = 0; j * 5 < h; j++) for (let x = x0 - (j % 2) * 5; x < x0 + w; x += 10) { c.fillStyle = shade(look.brick, r(0.62, 1.08) * dark); c.fillRect(x + 0.6, base - j * 5 - 4.4, 8.8, 3.8); }
  // Plaster still hangs on in big flakes.
  for (let i = 0; i < w / 16; i++) {
    const cx = x0 + r(0, w); const cy = base - r(0.12, 1) * h; const q = r(14, 46); c.beginPath(); for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283; const l = q * r(0.55, 1.15); c.lineTo(cx + Math.cos(a) * l * 1.25, cy + Math.sin(a) * l); } c.closePath();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.save(); c.translate(1.5, 2); c.fill(); c.restore(); c.fillStyle = shade(look.plaster, r(0.78, 0.98) * dark); c.fill();
  }
  for (let i = 0; i < w / 12; i++) { const px = x0 + r(0, w); const py = base - r(0, h); const q = r(0.8, 2.6); c.fillStyle = 'rgba(20,14,10,.7)'; c.beginPath(); c.arc(px, py, q, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,240,220,.28)'; c.lineWidth = 0.8; c.beginPath(); c.arc(px, py, q + 0.8, 0, 3); c.stroke(); }
  c.restore();
  for (const [hx, hy, hw, hh] of holes) {
    if (tops[Math.max(0, Math.min(n, Math.round((hx + hw / 2 - x0) / step)))] > hy - 6) continue; // the wall no longer reaches that high
    const g = c.createLinearGradient(0, hy - hh * 1.3, 0, hy); g.addColorStop(0, 'rgba(12,9,8,0)'); g.addColorStop(1, 'rgba(12,9,8,.75)'); c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.beginPath(); c.moveTo(hx, hy + 4); c.lineTo(hx - 5, hy - hh * 1.3); c.lineTo(hx + hw + 5, hy - hh * 1.3); c.lineTo(hx + hw, hy + 4); c.fill();
    c.fillStyle = shade(look.stone, 0.9 * dark); c.fillRect(hx - 4, hy - 5, hw + 8, 6); c.fillRect(hx - 4, hy + hh, hw + 8, 5); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(hx - 4, hy + 1, hw + 8, 2); c.restore();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(hx, hy + hh); for (let k = 0; k <= 5; k++) c.lineTo(hx + r(0, 2.5), hy + hh - (hh * k) / 5); for (let k = 0; k <= 4; k++) c.lineTo(hx + (hw * k) / 4, hy + r(0, 3)); for (let k = 0; k <= 5; k++) c.lineTo(hx + hw - r(0, 2.5), hy + (hh * k) / 5); c.fill(); c.restore();
    if (r() < 0.6) { c.strokeStyle = shade(look.wood, 0.6 * dark); c.lineWidth = 2.2; c.beginPath(); c.moveTo(hx + hw / 2, hy); c.lineTo(hx + hw / 2 + r(-2, 2), hy + hh * r(0.5, 1)); c.moveTo(hx, hy + hh * 0.45); c.lineTo(hx + hw * r(0.5, 1), hy + hh * 0.45 + r(-2, 3)); c.stroke(); }
  }
  return tops;
}
/** A bombed house, seen from the front: far wall, floors, front wall, rafters, rubble. */
export function house(seed, w, h, look, k = 1) {
  const r = rng(seed); const pad = 40; const [cv, c] = sheet((w + pad * 2) * k, (h + 40) * k); c.scale(k, k); const base = h + 34; const x0 = pad;
  const rows = Math.max(1, Math.round(h / 95)); const cols = Math.max(2, Math.round(w / 62)); const holes = (dx) => { const q = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r() < 0.86) q.push([x0 + dx + (w / cols) * (i + 0.5) - 13, base - 78 - j * 92, 26, j || i % 3 !== 1 ? 42 : 78]); return q; };
  const rear = wall(c, r, x0 + 14, w - 20, h * 0.92, base, look, holes(9), 0.42);
  for (let j = 1; j <= rows; j++) for (let x = x0 + 6; x < x0 + w - 10; x += 15) if (r() < 0.7 && rear[Math.max(0, Math.min(rear.length - 1, Math.round((x - x0 - 8) / 9)))] < base - j * 92) { c.fillStyle = shade(look.wood, r(0.35, 0.6)); c.fillRect(x, base - j * 92 + 4, r(8, 26), 5); }
  const tops = wall(c, r, x0, w, h, base, look, holes(0), 1);
  const at = (x) => tops[Math.max(0, Math.min(tops.length - 1, Math.round((x - x0) / 9)))];
  c.lineCap = 'butt'; for (let i = 0; i < 7; i++) { const x = x0 + r(0.05, 0.95) * w; const y = at(x) + 6; c.strokeStyle = shade(look.wood, r(0.4, 0.75)); c.lineWidth = r(3, 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + r(-46, 46), y - r(8, 40)); c.stroke(); }
  rubble(c, r, 4, w + pad * 2 - 4, base + 5, 40, [look.brick, look.brick, look.plaster, look.stone, look.wood]); weather(c, w, h, 0.3, 0.55);
  return { cv, w: w + pad * 2, h: h + 40, sink: 6 };
}
/** A church tower with its spire shot off. */
export function tower(seed, h, look, k = 1) {
  const r = rng(seed); const w = 84; const [cv, c] = sheet((w + 60) * k, (h + 80) * k); c.scale(k, k); const base = h + 74;
  wall(c, r, 30, w, h, base, { ...look, brick: look.stone }, [[60, base - h * 0.62, 24, 58], [60, base - h * 0.3, 24, 46]], 0.9);
  c.strokeStyle = shade(look.wood, 0.45); c.lineWidth = 5; for (const [a, b, d, e] of [[34, h * 0.9, 62, h + 62], [104, h * 0.7, 66, h + 58], [48, h, 80, h + 18]]) { c.beginPath(); c.moveTo(a, base - b); c.lineTo(b === h ? 100 : d, base - e); c.stroke(); }
  rubble(c, r, 2, w + 56, base + 4, 30, [look.stone, look.brick]); weather(c, w, h, 0.3, 0.4); return { cv, w: w + 60, h: h + 80, sink: 4 };
}
/** What shelling leaves of a tree. */
export function tree(seed, h, look, k = 1) {
  const r = rng(seed); const W = h * 0.8; const [cv, c] = sheet(W * k, (h + 10) * k); c.scale(k, k); c.lineCap = 'butt'; c.lineJoin = 'round';
  const limb = (x, y, a, l, t, n) => {
    const seg = 6; for (let i = 0; i < seg; i++) { const q = t * (1 - (i / seg) * 0.4); const nx = x + (Math.cos(a) * l) / seg; const ny = y + (Math.sin(a) * l) / seg; c.strokeStyle = shade(look.bark, 0.55); c.lineWidth = q; c.beginPath(); c.moveTo(x, y); c.lineTo(nx + Math.cos(a), ny + Math.sin(a)); c.stroke(); c.strokeStyle = shade(look.bark, 1.05); c.lineWidth = q * 0.4; c.beginPath(); c.moveTo(x - q * 0.2, y); c.lineTo(nx - q * 0.2, ny); c.stroke(); x = nx; y = ny; a += r(-0.16, 0.16); if (n && i > 1 && r() < 0.5) limb(x, y, a + (r() < 0.5 ? -1 : 1) * r(0.5, 1.15), l * r(0.25, 0.5), q * 0.5, n - 1); }
    if (t > 5) for (let i = 0; i < 6; i++) { c.fillStyle = shade(look.wood, r(0.7, 1.2)); c.beginPath(); c.moveTo(x - t * 0.3 + i * t * 0.1, y + 3); c.lineTo(x - t * 0.25 + i * t * 0.1, y - r(4, 17)); c.lineTo(x - t * 0.18 + i * t * 0.1, y + 3); c.fill(); }
  };
  limb(W / 2, h + 8, -1.57 + r(-0.12, 0.12), h * r(0.62, 0.8), h * 0.075 + 4, 2); weather(c, W, h, 0.25, 0.3); return { cv, w: W, h: h + 10, sink: 5 };
}
export function sandbags(seed, n, rows, look, k = 1) {
  const r = rng(seed); const w = n * 25 + 14; const h = rows * 10 + 10; const [cv, c] = sheet(w * k, h * k); c.scale(k, k);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n - j; i++) {
    const x = 18 + i * 25 + j * 12.5 + r(-2, 2); const y = h - 6 - j * 9.5 + r(-1, 1); const g = c.createLinearGradient(0, y - 7, 0, y + 7); const q = r(0.8, 1.05); g.addColorStop(0, shade(look.bag, q * 1.12)); g.addColorStop(0.55, shade(look.bag, q * 0.8)); g.addColorStop(1, shade(look.bag, q * 0.32));
    c.fillStyle = g; c.beginPath(); c.roundRect(x - 14, y - 6.5, 28, 13, [7, 8, 6, 6]); c.fill(); c.strokeStyle = 'rgba(25,18,10,.6)'; c.lineWidth = 0.9; c.stroke(); c.strokeStyle = 'rgba(30,22,12,.45)'; c.beginPath(); c.moveTo(x + 9.5, y - 6); c.quadraticCurveTo(x + 7.5, y, x + 9.5, y + 6); c.stroke();
  }
  weather(c, w, h, 0.22, 0.4); return { cv, w, h, sink: 2 };
}
export function wire(seed, w, look, k = 1) {
  const r = rng(seed); const h = 46; const [cv, c] = sheet(w * k, h * k); c.scale(k, k);
  for (let x = 12; x < w; x += 46) { c.strokeStyle = shade(look.wood, 0.55); c.lineWidth = 4; c.beginPath(); c.moveTo(x + r(-3, 3), h); c.lineTo(x + r(-5, 5), 10); c.stroke(); c.strokeStyle = shade(look.wood, 0.9); c.lineWidth = 1.3; c.stroke(); }
  for (const [col, lw, off] of [['rgba(18,15,14,.95)', 1.5, 0], ['rgba(176,150,128,.75)', 0.6, -0.5]]) { const q = rng(seed + 9); c.strokeStyle = col; c.lineWidth = lw; for (const [cy, rad] of [[31, 12], [18, 8]]) { c.beginPath(); for (let t = 0; t < w * 0.62; t += 0.25) { const x = 4 + t * 1.6 + Math.cos(t) * rad * 0.8; const y = cy + off + Math.sin(t) * rad + Math.sin(t * 0.17) * 3; if (t) c.lineTo(x, y); else c.moveTo(x, y); if (q() < 0.05) { c.moveTo(x - 2, y - 2); c.lineTo(x + 2, y + 2); c.moveTo(x, y); } } c.stroke(); } }
  return { cv, w, h, sink: 3 };
}
export function hedgehog(seed, look, k = 1) {
  const r = rng(seed); const [cv, c] = sheet(64 * k, 58 * k); c.scale(k, k); const beam = (a, l) => { c.save(); c.translate(32, 32); c.rotate(a); for (const [y, h, q] of [[-4, 2.6, 1.15], [-1.4, 3.4, 0.5], [2, 2.4, 0.85]]) { c.fillStyle = shade(look.steel, q); c.fillRect(-l, y, l * 2, h); } c.restore(); };
  beam(0.9 + r(-0.1, 0.1), 30); beam(-0.95 + r(-0.1, 0.1), 30); beam(0.05, 22); weather(c, 64, 58, 0.4, 0.3); return { cv, w: 64, h: 58, sink: 4 };
}
/** A field gun that will not fire again. */
export function gun(seed, look, k = 1) {
  const [cv, c] = sheet(150 * k, 84 * k); c.scale(k, k); const bar = (x0, y0, x1, y1, t, q, col = look.steel) => { for (const [o, l] of [[0, q * 0.5], [-t * 0.18, q], [-t * 0.34, q * 1.35]]) { c.strokeStyle = shade(col, l); c.lineWidth = o ? t * 0.35 : t; c.beginPath(); c.moveTo(x0, y0 + o); c.lineTo(x1, y1 + o); c.stroke(); } };
  bar(12, 78, 74, 48, 7, 0.75, look.wood); bar(58, 40, 142, 22, 9, 0.8); bar(48, 43, 78, 36, 14, 0.7);
  c.fillStyle = shade(look.steel, 0.7); c.beginPath(); c.moveTo(82, 10); c.lineTo(92, 12); c.lineTo(88, 40); c.lineTo(93, 62); c.lineTo(84, 60); c.fill();
  c.strokeStyle = shade(look.wood, 0.45); c.lineWidth = 6; c.beginPath(); c.arc(76, 55, 24, 0.5, 6.1); c.stroke(); c.strokeStyle = shade(look.wood, 0.9); c.lineWidth = 2.4; c.beginPath(); c.arc(76, 55, 25, 0.5, 6.1); c.stroke();
  for (let i = 1; i < 10; i++) { const a = i * 0.628; c.lineWidth = 3; c.strokeStyle = shade(look.wood, 0.65); c.beginPath(); c.moveTo(76, 55); c.lineTo(76 + Math.cos(a) * 22, 55 + Math.sin(a) * 22); c.stroke(); } c.fillStyle = shade(look.steel, 0.9); c.beginPath(); c.arc(76, 55, 5, 0, 7); c.fill();
  weather(c, 150, 84, 0.4, 0.4); return { cv, w: 150, h: 84, sink: 5 };
}
/** An oil drum with a fire in it. The flames are particles. */
export function brazier(seed, look, k = 1) {
  const [cv, c] = sheet(26 * k, 30 * k); c.scale(k, k); const g = c.createLinearGradient(2, 0, 24, 0); g.addColorStop(0, shade(look.steel, 0.35)); g.addColorStop(0.35, shade(look.steel, 1.05)); g.addColorStop(1, shade(look.steel, 0.3));
  c.fillStyle = g; c.fillRect(3, 5, 20, 24); for (const y of [5, 13, 21, 27]) { c.fillStyle = shade(look.steel, 0.45); c.fillRect(2, y, 22, 2); }
  for (const [x, y] of [[7, 17], [13, 10], [18, 18], [12, 24]]) { c.fillStyle = '#ff9a3a'; c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill(); }
  c.fillStyle = '#1c1210'; c.beginPath(); c.ellipse(13, 5, 10, 2.6, 0, 0, 7); c.fill(); return { cv, w: 26, h: 30, sink: 2 };
}
export function heap(seed, w, look, k = 1) { const r = rng(seed); const h = 30; const [cv, c] = sheet(w * k, h * k); c.scale(k, k); rubble(c, r, 6, w - 6, h - 2, 24, [look.brick, look.stone, look.plaster, look.wood]); for (let i = 0; i < 3; i++) { c.strokeStyle = shade(look.wood, r(0.4, 0.8)); c.lineWidth = 3.5; const x = r(20, w - 30); c.beginPath(); c.moveTo(x, h - 3); c.lineTo(x + r(-22, 26), r(2, 12)); c.stroke(); } weather(c, w, h, 0.3, 0.3); return { cv, w, h, sink: 3 }; }
/** Dead and trampled grass in clumps. */
export function tufts(seed, w, cols, k = 1) { const r = rng(seed); const h = 26; const [cv, c] = sheet(w * k, h * k); c.scale(k, k); for (let i = 0; i < w * 1.1; i++) { const x = r(4, w - 4); const l = r(5, 22) * Math.sin((x / w) * 3.14); const lean = r(-9, 9); c.strokeStyle = shade(cols[(r() * cols.length) | 0], r(0.5, 1.15)); c.lineWidth = r(0.7, 1.6); c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + lean * 0.2, h - l * 0.7, x + lean, h - l); c.stroke(); } return { cv, w, h, sink: 2 }; }

/** One far layer, 2048 x 1152: a torn skyline (n = 1 far away, n = 2 nearer). */
export function skyline(seed, n, look, kind) {
  const r = rng(seed + n * 77); const W = 2048; const H = 1152; const [cv, c] = sheet(W, H); const base = H * (n === 1 ? 0.63 : 0.76); const ground = []; const p = r(0, 9);
  for (let x = 0; x <= W; x += 8) ground.push(base + Math.sin(x * 0.0061 * n + p) * 22 + Math.sin(x * 0.017 + p * 2) * 9 + r(-2, 2) + (kind === 'peaks' ? -Math.abs((((x / (n === 1 ? 620 : 430)) + p) % 1) - 0.5) * (n === 1 ? 640 : 260) + 90 : 0));
  const at = (x) => ground[Math.max(0, Math.min(ground.length - 1, Math.round(x / 8)))]; const put = (s, x, k) => c.drawImage(s.cv, x, at(x + (s.w * k) / 2) - s.h * k + s.sink * k + 7, s.w * k, s.h * k);
  if (kind !== 'peaks' || n === 2) for (let x = 20; x < W - 60; x += r(n === 1 ? 50 : 100, n === 1 ? 150 : 330)) {
    const q = r(); const k = n === 1 ? r(0.42, 0.62) : r(0.8, 1.15);
    if (q < 0.56 && look.town) put(house(seed + x, r(90, 210), r(90, 240), look), x, k); else if (q < 0.66 && look.town) put(tower(seed + x, r(200, 320), look), x, k); else put(tree(seed + x, r(110, 220), look), x, k);
  }
  const g = c.createLinearGradient(0, base - 60, 0, H); g.addColorStop(0, shade(look.mud, 1.05)); g.addColorStop(1, shade(look.mud, 0.55)); c.fillStyle = g; c.beginPath(); c.moveTo(0, H); ground.forEach((y, i) => c.lineTo(i * 8, y)); c.lineTo(W, H); c.fill();
  // Shell holes and furrows.
  for (let i = 0; i < 150; i++) { const x = r(0, W); const y = at(x) + 10 + r() ** 1.6 * 260; const s = (6 + Math.max(0, y - base) * 0.16) * r(0.6, 1.6); if (y < at(x) + 6) continue; c.fillStyle = 'rgba(0,0,0,.33)'; c.beginPath(); c.ellipse(x, y, s * 2.4, s * 0.55, 0, 0, 7); c.fill(); c.fillStyle = shade(look.mud, 1.35, 0.5); c.beginPath(); c.ellipse(x, y + s * 0.55, s * 2.5, s * 0.22, 0, 0, 7); c.fill(); if (r() < 0.35) { c.fillStyle = 'rgba(190,200,205,.4)'; c.beginPath(); c.ellipse(x, y + s * 0.1, s * 1.5, s * 0.24, 0, 0, 7); c.fill(); } }
  if (n === 2) for (let i = 0; i < 6; i++) { const s = r() < 0.6 ? wire(seed + i, r(120, 260), look) : hedgehog(seed + i, look); put(s, r(0, W - 200), 0.8); }
  weather(c, W, H, 0.16, 0.2); return cv;
}
