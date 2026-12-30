// Particles: smoke, fire, sparks, debris, splashes. Moves them here and draws them with the GPU.
// What each event looks like is in effects.js. Time is in ticks (60ths of a second), as in the game.
import { COMMON, MAX_LIGHTS } from './gl.js';
import * as FX from './effects.js';

/** Most particles alive, and how many of an effect's particles are made, at each quality. */
const CAP = [0, 350, 800, 1500];
const SHARE = [0, 0.35, 0.65, 1];
/** Fields of one particle. */
export const X = 0, Y = 1, VX = 2, VY = 3, GRAV = 4, DRAG = 5, AGE = 6, LIFE = 7, S0 = 8, S1 = 9, ROT = 10, SPIN = 11, SPR = 12,
  RED = 13, GRN = 14, BLU = 15, ALPHA = 16, COVER = 17, LIT = 18, ERODE = 19, LAYER = 20, FLAGS = 21, ASPECT = 22, KIND = 23, WOB = 24;
const N = 25;
/** FLAGS: bounces off the ground, points along its flight, drifts with the wind, ends in the water. */
export const HITS = 1, ALONG = 2, WINDY = 4, SINKS = 8;
/** KIND: how the colour changes with age. */
export const PLAIN = 0, FIREBALL = 1, SPARK = 2, FLICKER = 3;
/** Sprites in the atlas, 4 by 4. */
export const PUFF = 0, FLAME = 4, STREAK = 6, GLOW = 7, RING = 8, CHIP = 9, DROP = 10, STAR = 11, LEAF = 12, BUBBLE = 13, FLUFF = 14, BIT = 15;
/** Floats per drawn sprite: x, y, half width, half height | turn, sprite, lit, cover | colour, alpha | erode, wobble. */
const F = 14;

const VERT = `${COMMON}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec4 aMisc; layout(location = 2) in vec4 aCol; layout(location = 3) in vec2 aMore;
out vec2 vQ; out vec3 vCol; flat out vec4 vAt; // sprite, erode, wobble, cover
out float vAlpha;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec2 p = c * aPos.zw;
  float co = cos(aMisc.x), si = sin(aMisc.x); vec2 off = vec2(p.x * co - p.y * si, p.x * si + p.y * co); vec2 w = aPos.xy + off;
  vec3 light = vec3(1);
  if (aMisc.z > 0.0) {
    vec3 n = normalize(vec3(off / max(abs(aPos.z), abs(aPos.w)), 0.8));
    light = mix(uGroundAmb.rgb, uSkyAmb.rgb, 0.5 - 0.5 * n.y) + uSunCol.rgb * uSun.w * 0.3 * max(0.0, dot(n, uSun.xyz)) + 0.06;
    int count = int(uLights.x);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= count) break;
      vec3 d = vec3(uLightPos[i].xy - w, uLightPos[i].z); float a = max(0.0, 1.0 - length(d.xy) / uLightPos[i].w);
      light += uLightCol[i].rgb * (uLightCol[i].w * a * a * (0.6 + 0.4 * dot(n, normalize(d))));
    }
    light = mix(vec3(1), light, aMisc.z);
  }
  vQ = c * 0.5 + 0.5; vCol = aCol.rgb * light; vAlpha = aCol.a; vAt = vec4(aMisc.y, aMore.x, aMore.y, aMisc.w);
  gl_Position = vec4(screen(w) * 2.0 - 1.0, 0.0, 1.0);
}`;
const FRAG = `${COMMON}
in vec2 vQ; in vec3 vCol; flat in vec4 vAt; in float vAlpha; out vec4 o; uniform sampler2D uAtlas, uObjects;
void main() {
  vec2 q = vQ; float wob = abs(vAt.z);
  if (wob > 0.0) q.x = clamp(q.x + sin(q.y * 8.0 + uTime.x * 14.0 + wob * 90.0) * wob * (1.0 - q.y), 0.0, 1.0);
  float i = vAt.x; vec2 t = texture(uAtlas, (q * 0.96 + 0.02 + vec2(mod(i, 4.0), floor(i / 4.0))) * 0.25).rg;
  float a = (vAt.y > 0.0 ? smoothstep(vAt.y, vAt.y + 0.3, t.g) * min(1.0, t.g * 1.5) : t.g) * vAlpha;
  if (vAt.z < 0.0) a *= 1.0 - texture(uObjects, gl_FragCoord.xy * uRes.zw).a; // negative wobble: burns behind the hamsters
  o = vec4(vCol * (t.r * 2.0) * a, a * vAt.w);
}`;

// ---- the atlas, drawn in code ------------------------------------------------

const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x); const j = Math.floor(y); let u = x - i; let v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const a = hash(i, j); const b = hash(i, j + 1); return (a + (hash(i + 1, j) - a) * u) * (1 - v) + (b + (hash(i + 1, j + 1) - b) * u) * v; };
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(x * 4.3 + 11, y * 4.3 + 5) * 0.15;
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Each sprite: (x, y) in -1..1, y down, gives [brightness (1 is plain), coverage]. */
function smoke(k) {
  return (x, y) => {
    const d = Math.hypot(x, y) + (fbm(x * 2.3 + k * 9, y * 2.3) - 0.5) * 0.85;
    return [1 + (fbm(x * 3 + k * 5 + 20, y * 3) - 0.5) * 0.9, step(0.95, 0.45, d) * (0.6 + 0.6 * fbm(x * 3.6, y * 3.6 + k * 4)) * step(1, 0.8, Math.hypot(x, y))];
  };
}
function flame(k) {
  return (x, y) => {
    const u = x + Math.sin(y * 4.5 + k * 3) * 0.16 * Math.max(0, 0.4 - y);
    const w = y < 0.35 ? 0.62 * Math.max(0, (y + 0.94) / 1.29) ** 0.85 : Math.sqrt(Math.max(0, 0.3844 - (y - 0.35) ** 2));
    const a = w > 0 ? step(w, w * 0.55, Math.abs(u)) : 0;
    return [0.6 + 1.4 * Math.max(0, 1 - Math.hypot(u * 1.5, (y - 0.4) * 0.9) / 0.75), a];
  };
}
const SPRITES = [smoke(0), smoke(1), smoke(2), smoke(3), flame(0), flame(1),
  (x, y) => { const w = 0.36 * Math.sqrt(Math.max(0, 1 - x * x)); return [1 + Math.max(0, 1 - Math.abs(y) * 7), w > 0 ? step(w, 0, Math.abs(y)) * step(-1, 0.5, x) : 0]; }, // streak, head to +x
  (x, y) => { const d = Math.hypot(x, y); return [1, Math.max(0, Math.exp(-d * d * 4.5) - 0.012) * step(1, 0.7, d)]; }, // glow
  (x, y) => { const d = Math.hypot(x, y); return [1, Math.exp(-(((d - 0.8) / 0.075) ** 2)) + 0.16 * step(0.3, 0.8, d) * step(0.85, 0.75, d)]; }, // ring
  (x, y) => { const a = (Math.atan2(y, x) / 6.2832 + 0.5) * 7; const i = Math.floor(a); const r = 0.55 + 0.35 * (hash(i, 3) * (1 - a + i) + hash((i + 1) % 7, 3) * (a - i)); return [1 - 0.38 * (x + y) + (noise(x * 4, y * 4) - 0.5) * 0.4, step(r, r - 0.08, Math.hypot(x, y))]; }, // chip
  (x, y) => { const d = Math.hypot(x, y); return [0.85 + 0.35 * d * d + 1.1 * step(0.3, 0.05, Math.hypot(x + 0.22, y + 0.25)), step(0.82, 0.68, d)]; }, // drop
  (x, y) => { const s = Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y)); return [1.2, Math.min(1, step(1, 0.6, s) + 0.5 * Math.exp(-(x * x + y * y) * 30))]; }, // star
  (x, y) => { const w = 0.45 * (1 - (x * x) / 0.81); const d = Math.abs(y - x * x * 0.25); return [d < 0.06 ? 1.35 : y < x * x * 0.25 ? 1.15 : 0.82, w > 0 ? step(w, w - 0.08, d) : 0]; }, // leaf
  (x, y) => { const d = Math.hypot(x, y); return [1 + step(0.28, 0.05, Math.hypot(x + 0.3, y + 0.34)), Math.max(Math.exp(-(((d - 0.72) / 0.085) ** 2)), 0.16 * step(0.75, 0.65, d), step(0.24, 0.12, Math.hypot(x + 0.3, y + 0.34)))]; }, // bubble
  (x, y) => { const d = Math.hypot(x * 0.95, y * 1.9 + x * x * 0.5) + (noise(x * 7 + y * 9, y * 3) - 0.5) * 0.45; return [1.05 - y * 0.4, step(0.9, 0.55, d)]; }, // fluff
  (x, y) => [1 - y * 0.25, step(0.72, 0.62, Math.abs(x)) * step(0.5, 0.4, Math.abs(y))], // confetti bit
];
function atlas() {
  const T = 96; const data = new Uint8Array(T * T * 32);
  SPRITES.forEach((fn, k) => {
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const [b, a] = fn(((i + 0.5) / T) * 2 - 1, ((j + 0.5) / T) * 2 - 1); const at = ((((k >> 2) * T + j) * 4 * T) + (k % 4) * T + i) * 2;
      data[at] = Math.max(0, Math.min(255, b * 127.5)); data[at + 1] = Math.max(0, Math.min(255, a * 255));
    }
  });
  return { w: T * 4, h: T * 4, data };
}

export class Particles {
  constructor(R) {
    this.R = R; const { gl, kit } = R;
    this.p = kit.program(FRAG, VERT); this.atlas = kit.texture({ ...atlas(), format: 'rg8', mips: true }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    this.P = new Float32Array(CAP[3] * N); this.n = 0; this.steal = 0;
    this.now = new Float32Array(160 * F); this.nNow = 0; // sprites that last one frame: flame bodies, glows
    this.data = new Float32Array((CAP[3] + 160) * F);
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 4, 4], [2, 4, 8], [3, 2, 12]].forEach(([at, size, from]) => { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, F * 4, from * 4); gl.vertexAttribDivisor(at, 1); });
    gl.bindVertexArray(null);
    this.state = FX.state(); this.mute = false; this.time = 0;
  }
  setMap() { this.n = this.nNow = 0; this.state = FX.state(); }
  resize() {}
  /** How many of an effect meant to have `n` particles to make: fewer on weak devices and when very busy. */
  count(n) { const q = this.R.quality; const busy = this.n > CAP[q] * 0.6 ? 0.55 : 1; const v = n * SHARE[q] * busy; return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); }
  /** A new particle. Returns where its fields start in this.P, for the ones that are not the usual. */
  add(spr, x, y, vx, vy, life, s0, s1, col, alpha = 1, cover = 1) {
    const cap = CAP[this.R.quality]; let i;
    if (this.n < cap) i = this.n++; else i = this.steal++ % cap;
    const k = i * N; const P = this.P;
    P[k + X] = x; P[k + Y] = y; P[k + VX] = vx; P[k + VY] = vy; P[k + GRAV] = 0; P[k + DRAG] = 1; P[k + AGE] = 0; P[k + LIFE] = life; P[k + S0] = s0; P[k + S1] = s1;
    P[k + ROT] = 0; P[k + SPIN] = 0; P[k + SPR] = spr; P[k + RED] = col[0]; P[k + GRN] = col[1]; P[k + BLU] = col[2]; P[k + ALPHA] = alpha; P[k + COVER] = cover;
    P[k + LIT] = 0; P[k + ERODE] = 0; P[k + LAYER] = 1; P[k + FLAGS] = 0; P[k + ASPECT] = 1; P[k + KIND] = PLAIN; P[k + WOB] = 0;
    return k;
  }
  /** A sprite for this frame only, between the smoke and the sparks. */
  sprite(spr, x, y, hw, hh, turn, col, alpha, cover, wob = 0) {
    if (this.nNow >= 160) return;
    const d = this.now; const k = this.nNow++ * F;
    d[k] = x; d[k + 1] = y; d[k + 2] = hw; d[k + 3] = hh; d[k + 4] = turn; d[k + 5] = spr; d[k + 6] = 0; d[k + 7] = cover;
    d[k + 8] = col[0]; d[k + 9] = col[1]; d[k + 10] = col[2]; d[k + 11] = alpha; d[k + 12] = 0; d[k + 13] = wob;
  }

  /** Something happened in the game. The kinds are those in View.events (js/view.js). */
  event(e, view) { this.mute = false; FX.event(this, e, view); }
  /** View.puff's options, called by weapons and gear too. */
  puff(n, x, y, o) { if (!this.mute) FX.puff(this, n, x, y, o); }
  /** Moves everything on, and adds effects that never stop (fuses, flames, trails). Runs before anything is drawn, so R.light works here. */
  update(R, dt, view) {
    this.mute = false; const f = Math.min(3, dt * 60); this.time += dt; this.nNow = 0;
    this.move(f, view.sim); this.solidAt = (x, y) => view.sim.T.solid(x, y);
    FX.continuous(this, R, f, view);
  }
  move(f, sim) {
    const P = this.P; const T = sim.T; const water = sim.s.water; const wind = Math.max(-1, Math.min(1, (sim.wind || 0) / 10));
    let to = 0;
    for (let k = 0; k < this.n * N; k += N) {
      const age = P[k + AGE] += f;
      if (age >= P[k + LIFE]) continue;
      if (age > 0) { // a negative age is a delayed start
        const flags = P[k + FLAGS]; let vx = P[k + VX]; let vy = P[k + VY] + P[k + GRAV] * f;
        if (P[k + DRAG] < 1) { const d = P[k + DRAG] ** f; vx *= d; vy *= d; }
        if (flags & WINDY) vx += wind * 0.012 * f;
        let x = P[k + X] + vx * f; let y = P[k + Y] + vy * f;
        if (flags & HITS && T.solid(x, y)) {
          if (!T.solid(P[k + X], y)) { x = P[k + X]; vx *= -0.5; } else { y = P[k + Y]; vy = vy > 1 ? -vy * 0.42 : 0; vx *= 0.7; P[k + SPIN] *= 0.6; if (T.solid(x, y)) x = P[k + X]; }
        }
        if (flags & SINKS && y > water && vy > 0) continue;
        P[k + X] = x; P[k + Y] = y; P[k + VX] = vx; P[k + VY] = vy; P[k + ROT] += P[k + SPIN] * f;
      }
      if (to !== k) P.copyWithin(to, k, k + N);
      to += N;
    }
    this.n = Math.min(to / N, CAP[this.R.quality]);
  }
  /** Draws on top of dst, which already holds the lit scene in linear light. */
  render(R, dst) {
    const { gl, kit } = R; const P = this.P; const d = this.data; const [vx, vy, vw, vh] = R.box; let m = 0;
    for (let layer = 0; layer < 3; layer++) {
      if (layer === 1) { d.set(this.now.subarray(0, this.nNow * F), m * F); m += this.nNow; }
      for (let k = 0; k < this.n * N; k += N) {
        if (P[k + LAYER] !== layer || P[k + AGE] <= 0) continue;
        const t = P[k + AGE] / P[k + LIFE]; const x = P[k + X]; const y = P[k + Y];
        const grown = 1 - (1 - t) * (1 - t); const size = P[k + S0] + (P[k + S1] - P[k + S0]) * grown;
        let hw = size * P[k + ASPECT]; const hh = size; let turn = P[k + ROT];
        const flags = P[k + FLAGS];
        if (flags & ALONG) { const ux = P[k + VX]; const uy = P[k + VY]; turn = Math.atan2(uy, ux); hw = size * (1 + Math.hypot(ux, uy) * P[k + ASPECT]); }
        const reach = Math.max(hw, hh);
        if (x + reach < vx || x - reach > vx + vw || y + reach < vy || y - reach > vy + vh) continue;
        let r = P[k + RED]; let g = P[k + GRN]; let b = P[k + BLU]; let a = P[k + ALPHA]; let lit = P[k + LIT]; let erode = P[k + ERODE] * t; const kind = P[k + KIND]; let cover = P[k + COVER];
        if (kind === FIREBALL) {
          // White hot, then orange, then deep red, then dark smoke.
          const [c0, c1, u] = t < 0.12 ? [HOT, ORANGE, t / 0.12] : t < 0.3 ? [ORANGE, RUST, (t - 0.12) / 0.18] : [RUST, SOOT, Math.min(1, (t - 0.3) / 0.28)];
          r = c0[0] + (c1[0] - c0[0]) * u; g = c0[1] + (c1[1] - c0[1]) * u; b = c0[2] + (c1[2] - c0[2]) * u;
          lit = step(0.3, 0.55, t); a *= 1 - step(0.55, 1, t) * 0.9; erode = 0.45 * t * t; cover = 0.94;
        } else if (kind === SPARK) {
          g *= 1 - t * 0.7; b *= 1 - t * 0.9; a *= 1 - t * t * t;
        } else {
          if (kind === FLICKER) a *= 0.65 + 0.35 * Math.sin(P[k + AGE] * 0.45 + k);
          a *= Math.min(1, t * 8) * Math.min(1, (1 - t) * 2.2);
        }
        const o = m++ * F;
        d[o] = x; d[o + 1] = y; d[o + 2] = hw; d[o + 3] = hh; d[o + 4] = turn; d[o + 5] = P[k + SPR]; d[o + 6] = lit; d[o + 7] = cover;
        d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a; d[o + 12] = erode; d[o + 13] = P[k + WOB];
      }
    }
    if (!m) return;
    kit.begin(this.p, dst); kit.bind(this.p, 'uAtlas', this.atlas); kit.bind(this.p, 'uObjects', R.objects);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, m * F);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m);
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
}
const HOT = [8, 5.2, 1.8]; const ORANGE = [4.2, 1.3, 0.1]; const RUST = [0.85, 0.13, 0.02]; const SOOT = [0.1, 0.075, 0.065];
