// What lies behind the ground: a war-time sky, burning ruins on the horizon, wreckage in the field,
// and the map's own painted backdrop with dirt, relief and shell holes. Settings per map are in war.js.
import { COMMON } from './gl.js';
import { lin } from './renderer.js';
import { brazier, house, tower, tree, sandbags, wire, hedgehog, gun, heap, tufts, skyline, rng } from './ruins.js';

/** Painted once per match. Colours as seen on the screen. */
const SKY = `${COMMON}
in vec2 vUv; out vec4 o; uniform vec3 uHi, uLo, uSunC; uniform vec4 uSunAt, uCfg; // sun: x, y (from the top), 1 if there is one, seed. cfg: cloud, stars, fire, cave
float wide(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 7; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; } return s; }
float cover(vec2 p) { vec2 q = p + (vec2(wide(p * 1.3 + 3.0), wide(p * 1.3 + 11.0)) - 0.5) * 0.9; return wide(q); }
void main() {
  float y = 1.0 - vUv.y; vec2 s = vec2(vUv.x * 1.78, y); vec2 sun = vec2(uSunAt.x * 1.78, uSunAt.y);
  if (uCfg.w > 0.5) { // underground: rock fading into the dark
    vec2 p = s * vec2(5.0, 4.0); float n = wide(p + wide(p * 2.0)), e = wide(p + vec2(0.05, 0.07) + wide(p * 2.0 + 0.1));
    vec3 c = mix(uHi, uLo, smoothstep(0.3, 0.7, n)) * (1.0 + (n - e) * 9.0); o = vec4(c * (0.75 + 0.5 * wide(s * 1.5 + 4.0)), 1); return; }
  float up = clamp((0.72 - y) / 0.72, 0.0, 1.0); vec3 c = mix(uLo, uHi, pow(up, 0.62));
  float near = length((s - sun) * vec2(1.0, 1.15)) * (uSunAt.z > 0.5 ? 1.0 : 99.0);
  c += uSunC * (exp(-near * 7.0) * 0.5 + exp(-near * 2.2) * 0.22) * (1.0 - uCfg.y * 0.6);
  c = mix(c, uSunC, smoothstep(0.047, 0.041, near));
  vec2 g = floor(s * 260.0); float st = hash(g + 5.0); c += step(0.9965, st) * uCfg.y * up * (0.35 + 0.65 * hash(g)) * smoothstep(0.7, 0.2, length(fract(s * 260.0) - 0.5) * 1.6);
  // Clouds: flatter and closer together towards the horizon, bright on the side of the sun.
  vec2 p = vec2((s.x - 0.89) / (0.3 + up * 0.85), 1.25 / (0.24 + up)) * vec2(1.5, 1.9) + uSunAt.w;
  vec2 to = normalize(sun - s + 0.001) * vec2(0.16, -0.16);
  float a = cover(p), b = cover(p + to), thick = smoothstep(0.68 - uCfg.x * 0.42, 0.95 - uCfg.x * 0.3, a);
  float lit = clamp(0.5 + (a - b) * 3.2, 0.0, 1.0);
  vec3 dark = mix(uHi, uLo, 0.22) * 0.62, pale = mix(mix(uHi, uLo, 0.75) * 1.1, uSunC, 0.3 + 0.4 * exp(-near * 2.0));
  vec3 cloud = mix(dark, pale, lit * (0.5 + 0.5 * exp(-near * 1.1)) + 0.12); cloud += uSunC * exp(-near * 5.0) * (1.0 - thick) * 0.4;
  c = mix(c, cloud, thick * smoothstep(-0.02, 0.12, up));
  c = mix(c, uLo * 0.96, exp(-up * 11.0) * 0.75); c += vec3(0.75, 0.24, 0.05) * uCfg.z * exp(-up * 7.0) * (0.25 + 0.5 * noise(vec2(s.x * 3.0, 2.0)));
  o = vec4(c, 1);
}`;

/** Every frame at half size: sky, two skylines, smoke columns, fires and gun flashes behind them. */
const FAR = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSky, uFar1, uFar2; uniform vec4 uAt[3]; uniform vec3 uLo; uniform vec4 uCfg; // haze, fire, plume, cave
/** The skylines slide past at their own speed. They go on for ever, every other one mirrored. */
vec2 spot(vec4 r) { vec2 q = (vUv - r.xy) / r.zw; q.x = 1.0 - abs(mod(q.x, 2.0) - 1.0); return q; }
vec4 layer(sampler2D t, vec4 r) { return texture(t, spot(r)); }
/** A column of smoke, bent by the wind. x: how thick, y: how lit. */
vec2 plume(vec2 p, float x, float foot, float size, float seed) {
  float h = p.y - foot; if (h < 0.0 || h > 0.75) return vec2(0);
  float wide = size * (0.35 + h * 1.7), mid = x + (h * h * 0.4 + h * 0.06) * (0.4 + uTime.z) + sin(h * 9.0 + seed) * 0.012;
  float u = (p.x - mid) / wide; if (abs(u) > 1.3) return vec2(0);
  vec2 q = vec2(u * 1.3 + seed, h * 7.0 / (0.5 + h) - uTime.x * 0.1); float n = noise(q * 2.0 + noise(q * 1.1) * 1.4) * 0.6 + noise(q * 5.0 - uTime.x * 0.04) * 0.3 + noise(q * 11.0) * 0.12;
  return vec2(smoothstep(0.22, 0.62, n + 0.38 - abs(u) * 0.62) * exp(-h * 2.6) * smoothstep(0.0, 0.03, h), n - u * 0.3);
}
void main() {
  vec3 c = texture(uSky, (vUv - uAt[0].xy) / uAt[0].zw).rgb;
  if (uCfg.w > 0.5) { o = vec4(c, 1); return; }
  float t = uTime.x; vec2 p = spot(uAt[1]), q = spot(uAt[2]);
  // Distant guns: soft swells of light behind the ruins, never quick or bright.
  for (int i = 0; i < 2; i++) { float per = 5.3 + float(i) * 3.1, k = floor(t / per), f = fract(t / per) * per; float x = hash(vec2(k, float(i) * 7.0 + 1.0)); vec2 d = (p - vec2(x, 0.37)) * vec2(1.78, 1.3); c += vec3(1.0, 0.68, 0.34) * uCfg.y * 0.34 * exp(-dot(d, d) * 55.0) * smoothstep(0.0, 0.3, f) * exp(-f * 1.6); }
  if (uCfg.z > 0.0) { vec2 s = plume(p, 0.2, 0.36, 0.05, 1.0) + plume(p, 0.77, 0.37, 0.065, 5.0); s.x = min(s.x, 1.0) * min(1.0, uCfg.z); c = mix(c, mix(uLo * 0.2 + 0.03, uLo * 0.72, clamp(s.y, 0.0, 1.0)) + vec3(0.5, 0.16, 0.03) * uCfg.y * exp(-(p.y - 0.36) * 16.0), s.x * 0.82); }
  vec4 a = layer(uFar1, uAt[1]); float far = uCfg.x; vec3 air = uLo * 0.93;
  c = c * (1.0 - a.a) + mix(a.rgb, air * a.a, 0.42 + far * 0.55);
  c += vec3(1.0, 0.42, 0.1) * uCfg.y * 0.5 * exp(-abs(p.y - 0.385) * 26.0) * smoothstep(0.55, 0.85, noise(vec2(p.x * 9.0, 4.0))) * (0.8 + 0.2 * sin(t * 1.7 + p.x * 40.0));
  c = mix(c, air, 0.42 * far * exp(-abs(q.y - 0.27) * 9.0)); // mist between the ridges
  if (uCfg.z > 0.0) { vec2 s = plume(q, 0.52, 0.25, 0.075, 9.0); c = mix(c, mix(uLo * 0.12 + 0.02, uLo * 0.6, clamp(s.y, 0.0, 1.0)), min(s.x, 1.0) * min(1.0, uCfg.z) * 0.86); }
  a = layer(uFar2, uAt[2]); c = c * (1.0 - a.a) + mix(a.rgb, air * a.a, 0.14 + far * 0.42);
  o = vec4(c, 1);
}`;

/** Full size: the far picture, then the map's own backdrop, weathered and torn. */
const BACKDROP = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uFar, uScene, uRow; uniform sampler2DArray uAlb; uniform vec3 uField; uniform vec4 uRowAt, uWear, uHouse[6]; // uWear: lost colour, torn, y of the floor; uHouse: left, top, right, bottom of buildings in view, whose rooms are torn less
void main() {
  vec2 w = deep(world(vUv), 1.0); float low = max(0.0, w.y - uMap.y + 4.0); // the paint ends with the map, and goes on below it
  vec3 c = texture(uFar, vUv).rgb; vec4 a = texture(uScene, vUv + vec2(0, low * (1.0 - uLights.w) / uView.w)); a.rgb *= mix(1.0, 1.0 / max(a.a, 0.01), smoothstep(0.55, 0.75, a.a)); a.a = mix(a.a, 1.0, smoothstep(0.55, 0.75, a.a)); vec2 k = (w - vec2((uLights.y - uMap.x * 0.5) * 0.22, 0) - uRowAt.xy) / max(uRowAt.zw, 1.0); float back = 0.0; // the ruins stand farther away and move less
  if (k.x > 0.0 && k.x < 1.0 && k.y > 0.0 && k.y < 1.0) { vec4 h = texture(uRow, vec2(k.x, 1.0 - k.y)); c = c * (1.0 - h.a) + h.rgb; back = h.a * 0.4; }
  if (uRowAt.z > 0.0 && k.y >= 0.985 && k.y < 1.5) { float e = noise(w * vec2(0.02, 0.09)) * 0.6 + noise(w * vec2(0.07, 0.3)) * 0.4, t = smoothstep(1.5, 1.1, k.y); c = mix(c, uField * (0.72 + 0.5 * e), t); back = max(back, 0.4 * t); } // the field they stand in
  if (a.a > 0.003) {
    vec3 s = a.rgb / a.a; bool two = uTime.w > 1.5;
    float n = noise(w * 0.0062 + 3.0) * 0.58 + noise(w * 0.019) * 0.27 + noise(w * 0.075) * 0.1 + noise(w * 0.24) * 0.05;
    vec4 g = texture(uAlb, vec3(w / 170.0, 6.0)), h = texture(uAlb, vec3(w / 61.0 + 0.3, 1.0));
    float l = luma(s), dirt = smoothstep(0.42, 0.72, noise(w * vec2(0.031, 0.012)) * 0.6 + g.r * 0.5);
    // Paint loses its colour, gets stained and streaked, and stands out a little where it changes.
    s = mix(s, l * vec3(1.03, 0.98, 0.9), uWear.x); s *= 1.0 + (g.r - 0.5) * 0.62 + (h.r - 0.5) * 0.42; s = mix(s, s * vec3(0.5, 0.42, 0.34), dirt * 0.62);
    s *= 0.86; if (two) { vec2 e = vec2(1.6, 1.6) * uRes.zw; vec4 q = texture(uScene, vUv + e * vec2(-1, 1) * sign(uSun.x) * -1.0); s *= 1.0 + clamp((l - luma(q.rgb)) * 0.9, -0.32, 0.4) + (g.a - h.a) * 0.2; }
    if (two && uMap.w > 0.8) { vec4 f = texture(uAlb, vec3(w / 27.0 + 0.7, 6.0)); s *= 1.0 + (f.r - 0.5) * 0.45; float cr = abs(noise(w * 0.028 + 40.0) + noise(w * 0.11) * 0.3 - 0.65); s *= 1.0 - 0.3 * smoothstep(0.008, 0.002, cr) * smoothstep(0.45, 0.6, noise(w * 0.009 + 21.0)); } // grain and cracks
    if (uWear.y > 0.0) {
      float up = uWear.z - w.y, t = mix(0.2, 0.46, uWear.y) * smoothstep(4.0, 90.0, up) + uWear.y * 0.23 * smoothstep(60.0, 260.0, up), rim; // the higher, the more is gone
      for (int i = 0; i < 6; i++) if (w.x > uHouse[i].x && w.x < uHouse[i].z && w.y > uHouse[i].y && w.y < uHouse[i].w) t = min(t, uWear.y * 0.42);
      rim = n - t; a.a *= smoothstep(-0.003, 0.003, rim); float burnt = 1.0 - smoothstep(0.0, 0.055, rim);
      s = mix(s, vec3(0.42, 0.25, 0.18) * (0.55 + g.r * 0.7), (1.0 - smoothstep(0.004, 0.017, rim)) * 0.85 * step(0.001, t)); s *= 1.0 - burnt * 0.55 * step(0.001, t);
    }
    c = mix(c, clamp(s, 0.0, 1.0), a.a);
  }
  o = vec4(c, max(a.a, back));
}`;

// The same noise as in the shader, to know where the backdrop is torn.
const fr = (v) => v - Math.floor(v); const hash = (x, y) => { let a = fr(x * 0.1031); let b = fr(y * 0.1031); let c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
const noise = (x, y) => { const i = Math.floor(x); const j = Math.floor(y); let f = x - i; let g = y - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };
const ramp = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Is the backdrop whole at this spot? Keep in step with BACKDROP. */
const whole = (war, x, y) => { const up = war.floor - y; const t = (0.2 + 0.26 * war.torn) * ramp(4, 90, up) + war.torn * 0.23 * ramp(60, 260, up); return !war.torn || noise(x * 0.0062 + 3, y * 0.0062 + 3) * 0.58 + noise(x * 0.019, y * 0.019) * 0.27 + 0.075 > t + 0.05; };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export class Scenery {
  constructor(R) { this.R = R; const { kit } = R; this.sky = kit.program(SKY); this.far = kit.program(FAR); this.p = kit.program(BACKDROP); }
  setMap(R) {
    const { kit, war, seed } = R; const { gl } = kit; const id = war.kind || ''; for (const t of [this.still, ...(this.lines || [])]) kit.free(t);
    this.still = kit.target(1536, 864, ['rgba8']); gl.disable(gl.BLEND); const p = this.sky; kit.begin(p, this.still); const s = war.sun;
    gl.uniform3fv(p.u.uHi, rgb(war.sky[0])); gl.uniform3fv(p.u.uLo, rgb(war.sky[1])); gl.uniform3fv(p.u.uSunC, rgb(s ? s[2] : war.sky[1])); gl.uniform4f(p.u.uSunAt, s ? s[0] : 0, s ? s[1] * 0.9 : 0, s ? 1 : 0, seed % 40); gl.uniform4f(p.u.uCfg, war.cloud, war.stars, war.fire, id === 'cave' ? 1 : 0); kit.fill();
    this.lines = (id === 'cave' ? [1, 1] : [1, 2]).map((n) => { if (id === 'cave') return kit.texture({ w: 1, h: 1, data: new Uint8Array(4) }); const cv = skyline(seed % 9999, n, war.style, id); const t = kit.texture({ w: cv.width, h: cv.height }); R.sendCanvas(t, cv, 0, 0, true); return t; });
    this.disc = { at: [0, 0, 0, 1], col: s ? lin(s[2]) : [0, 0, 0] }; this.lo = rgb(war.sky[1]); const earth = rgb(war.mud); const mist = 0.25 + war.haze * 0.3; this.field = earth.map((v, i) => v * 0.8 * (1 - mist) + this.lo[i] * mist * 0.8); this.cave = id === 'cave' ? 1 : 0; this.place(R);
  }
  /** Chooses where wreckage stands: on level ground, big things only on thick ground under the open sky. */
  place(R) {
    const { war, sim } = R; const T = sim.T; const look = war.style; const seed = R.seed % 9999; const r = rng(seed + 3); const k = 1.25; const grass = [war.top[0], war.top[1], '#8d8352'];
    const make = (n, f) => Array.from({ length: n }, (_, i) => f(seed + i * 31)); const wild = !this.cave && R.mapId !== 'moon';
    const big = [...(look.town ? make(4, (q) => house(q, 150 + (q % 5) * 32, 170 + (q % 4) * 45, look, k)) : []), ...(wild ? make(4, (q) => tree(q, 150 + (q % 4) * 40, look, k)) : [])];
    const small = [...make(3, (q) => sandbags(q, 3 + (q % 3), 2 + (q % 2), look, k)), ...(war.solid ? [] : [...make(2, (q) => wire(q, 150 + (q % 3) * 40, look, k)), hedgehog(seed, look, k)]), gun(seed, look, k), ...make(2, (q) => heap(q, 80 + (q % 3) * 25, look, k)), ...(wild ? make(3, (q) => tufts(q, 70, grass, k)) : [])];
    this.near = []; const m = T.mask; const spots = [];
    for (let x = 40; x < T.w - 40; x += 26) { let air = 0; for (let y = 60; y < Math.min(T.h - 30, sim.s.water - 8); y++) { if (!m[y * T.w + x]) { air++; continue; } if (air > 58) { let d = 0; while (d < 70 && m[(y + d) * T.w + x]) d++; spots.push([x, y, air, d]); } air = 0; } }
    const flat = (x, y, w, tall) => { if (![0.15, 0.5, 0.85].every((u) => whole(war, x + w * u, y - 8) && whole(war, x + w * u, y - 30))) return false; for (let i = 0; i <= 6; i++) { const q = Math.round(x + (w * i) / 6); if (q < 1 || q >= T.w - 1) return false; let ok = false; for (let j = -tall; j <= tall; j++) if (m[(y + j) * T.w + q] && !m[(y + j - 2) * T.w + q]) ok = true; if (!ok) return false; } return true; };
    const taken = []; const free = (x, w, y, gap) => !taken.some(([a, b, c]) => x < b + gap && x + w > a - gap && Math.abs(c - y) < 90);
    const put = (list, out, chance, gap, thick, air, tall) => { for (const [x, y, a, d] of spots) { if (d < thick || a < air || r() > chance) continue; const s = list[(r() * list.length) | 0]; if (!s || !free(x, s.w, y, gap) || !flat(x, y, s.w, tall)) continue; taken.push([x, x + s.w, y]); out.push({ s, x, y, flip: r() < 0.5 }); } };
    // One long strip of houses and trees stands behind the map's own backdrop, on its floor.
    R.kit.free(this.strip); this.row = [0, 0, 0, 0]; let cv = null;
    if (war.floor < 5000 && big.length) {
      const H = 460; const z = Math.min(1, 4096 / T.w); cv = document.createElement('canvas'); cv.width = Math.round(T.w * z); cv.height = Math.round(H * z); const c = cv.getContext('2d'); c.scale(z, z);
      for (let x = -60, i = 0; x < T.w; i++) { const s = big[(r() * (i % 3 === 2 ? big.length : Math.min(4, big.length))) | 0]; const q = r(0.85, 1.1); c.save(); c.translate(x + (i % 2 ? s.w * q : 0), H - (s.h - s.sink) * q); c.scale(i % 2 ? -q : q, q); c.drawImage(s.cv, 0, 0, s.w, s.h); c.restore(); x += s.w * r(0.75, 1) + r(0, 110) / war.decor; }
      c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.1 + war.haze * 0.24; c.fillStyle = war.sky[1]; c.fillRect(0, 0, T.w, H); this.row = [0, (war.row || war.floor) + 16 - H, T.w, H];
    }
    this.strip = R.kit.texture(cv ? { w: cv.width, h: cv.height } : { w: 1, h: 1, data: new Uint8Array(4) }); if (cv) R.sendCanvas(this.strip, cv, 0, 0, true);
    taken.length = 0; this.fires = []; const pot = brazier(seed, look, k);
    if (war.fires) for (const [x, y, a, d] of spots) if (d >= 10 && a > 70 && r() < 0.2 * war.fires && flat(x, y, pot.w, 5) && this.fires.every((f) => Math.hypot(f[0] - x, f[2] - y) > 720 + 160 * R.dusk) && ![...sim.s.hams, ...sim.s.gear, ...(sim.s.crates || [])].some((h) => Math.abs(h.x - x - pot.w / 2) < 52 && Math.abs(h.y - y) < 80)) { taken.push([x, x + pot.w, y]); this.near.push({ s: pot, x, y, flip: false }); this.fires.push([x + pot.w / 2, y - pot.h + pot.sink + 7, y]); }
    put(small, this.near, 0.13 * war.decor, 34, 10, 58, 5);
  }
  /** Paints the small wreckage in world units, in front of the map's own backdrop. */
  paint(c, box, T) {
    for (const d of this.near) {
      const { s } = d; if (d.x > box[0] + box[2] || d.x + s.w < box[0] || d.y - s.h > box[1] + box[3] || d.y < box[1]) continue;
      if (!T.solid(d.x + s.w * 0.5, d.y + 6) || !T.solid(d.x + s.w * 0.2, d.y + 8)) continue; // blown up
      c.save(); c.translate(d.x + (d.flip ? s.w : 0), d.y - s.h + s.sink); if (d.flip) c.scale(-1, 1); c.drawImage(s.cv, 0, 0, s.w, s.h); c.restore();
    }
  }
  resize(R) { const { kit } = R; kit.free(this.half); const k = R.quality > 2 ? 2 : 3; this.half = kit.target(R.w / k, R.h / k, ['rgba8']); }
  /** The buildings nearest to the camera, six at most. */
  houses(R) {
    const [x, , w] = R.box; const m = x + w / 2; const out = new Float32Array(24); const at = R.sim.town ? [...R.sim.town.at] : [];
    at.sort((a, b) => Math.abs(a[0] + a[2] - 2 * m) - Math.abs(b[0] + b[2] - 2 * m)).slice(0, 6).forEach((b, i) => out.set(b, i * 4)); return out;
  }
  render(R, dst, at) {
    const { kit, war } = R; const { gl } = kit; let p = this.far; const s = war.sun; const [ax, ay, aw, ah] = at[0];
    if (s && !this.cave) this.disc.at = [ax + s[0] * aw, ay + (1 - s[1] * 0.9) * ah, 1, ah];
    kit.begin(p, this.half); kit.bind(p, 'uSky', this.still.tex[0]); kit.bind(p, 'uFar1', this.lines[0]); kit.bind(p, 'uFar2', this.lines[1]); gl.uniform4fv(p.u.uAt, at.flat()); gl.uniform3fv(p.u.uLo, this.lo); gl.uniform4f(p.u.uCfg, war.haze, war.fire, war.plume, this.cave); kit.fill();
    p = this.p; kit.begin(p, dst); kit.bind(p, 'uFar', this.half.tex[0]); kit.bind(p, 'uScene', R.scene); kit.bind(p, 'uRow', this.strip); gl.uniform4fv(p.u.uRowAt, this.row); gl.uniform3fv(p.u.uField, this.field); kit.bind(p, 'uAlb', R.materials.surfaces.albedo); gl.uniform4f(p.u.uWear, war.fade, war.torn, war.floor, 0); gl.uniform4fv(p.u.uHouse, this.houses(R)); kit.fill();
  }
}
