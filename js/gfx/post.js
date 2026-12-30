// Last pass: glow around bright things, exposure and the colours of each map. Draws to the screen.
import { COMMON, MAX_LIGHTS } from './gl.js';
import { RULES } from '../sim/rules.js';
import { GRADES, film, sudden } from './grades.js';

// First step down: keeps only what is bright. Averaging by 1 / brightness stops single hot pixels from flickering.
const BRIGHT = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform float uHdr;
vec4 take(float x, float y) {
  vec3 c = min(texture(uSrc, vUv + vec2(x, y) * uRes.zw).rgb, 12.0); float m = max(c.r, max(c.g, c.b)), k;
  if (uHdr > 0.5) { float s = clamp(m - 0.85, 0.0, 0.4); k = max(s * s / 0.8, m - 1.05) / max(m, 1e-4); }
  else { float sat = (m - min(c.r, min(c.g, c.b))) / max(m, 1e-4); k = smoothstep(0.82, 1.0, m) * smoothstep(0.3, 0.9, sat) * 0.6; } // white paint stays quiet
  float w = 1.0 / (1.0 + m * k); return vec4(c * k * w, w);
}
void main() { vec4 s = take(-1.0, -1.0) + take(1.0, -1.0) + take(-1.0, 1.0) + take(1.0, 1.0); o = vec4(s.rgb / s.a, 1); }`;

// Further steps down (5 taps). One of them also adds a soft halo around every light of the frame.
const DOWN = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uHalo;
vec3 at(float x, float y) { return texture(uSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 c = at(0.0, 0.0) * 0.5 + (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.125;
  if (uHalo > 0.0) {
    vec2 w = world(vUv); vec3 h = vec3(0); int n = int(uLights.x);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= n) break;
      vec2 d = (w - uLightPos[i].xy) / max(uLightPos[i].w * 0.52, 1.0); float f = max(0.0, 1.0 - dot(d, d));
      h += uLightCol[i].rgb * min(uLightCol[i].a, 5.0) * f * f * f;
    }
    c += h * uHalo;
  }
  o = vec4(c, 1);
}`;

// Steps back up: four taps that together make a tent filter, blended into the next bigger level.
const UP = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uTexel;
vec3 at(float x, float y) { return texture(uSrc, vUv + vec2(x, y) * uTexel).rgb; }
void main() { o = vec4((at(-0.75, -0.75) + at(0.75, -0.75) + at(-0.75, 0.75) + at(0.75, 0.75)) * 0.25, 1); }`;

const FINAL = `${COMMON}precision mediump sampler3D;
in vec2 vUv; out vec4 o; uniform sampler2D uSrc, uBloom, uObjects; uniform sampler3D uLut, uLut2;
uniform vec3 uGain; uniform vec4 uFx; // bloom strength, vignette, sharpening, how far into the second mood
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  if (uFx.z > 0.0) {
    vec3 a = texture(uSrc, vUv + vec2(uRes.z, 0)).rgb, b = texture(uSrc, vUv - vec2(uRes.z, 0)).rgb, d = texture(uSrc, vUv + vec2(0, uRes.w)).rgb, e = texture(uSrc, vUv - vec2(0, uRes.w)).rgb;
    c = clamp(c + (c - (a + b + d + e) * 0.25) * uFx.z, min(c, min(min(a, b), min(d, e))), max(c, max(max(a, b), max(d, e))));
  }
  c = (c + texture(uBloom, vUv).rgb * uFx.x) * uGain;
  // Untouched up to 0.8, then a soft shoulder. Hot orange turns to yellow like real fire; only the very hottest goes white.
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.8) { float t = 0.8 + 0.2 * (1.0 - exp((0.8 - m) * 5.0)); vec3 each = mix(c, 0.8 + 0.2 * (1.0 - exp((0.8 - c) * 5.0)), step(0.8, c)); c = mix(c * (t / m), each, smoothstep(1.0, 2.2, m)); c = mix(c, vec3(t), smoothstep(3.5, 12.0, m) * 0.7); }
  vec3 q = sqrt(clamp(c, 0.0, 1.0)) * ((LUT - 1.0) / LUT) + 0.5 / LUT; // the tables are looked up by square root of the light
  vec3 g = texture(uLut, q).rgb; if (uFx.w > 0.0) g = mix(g, texture(uLut2, q).rgb, uFx.w);
  g = mix(g, toSrgb(min(c, 1.0)), texture(uObjects, vUv).a * 0.72); // hamsters keep their own cheerful colours
  vec2 v = (vUv - 0.5) * vec2(1.45, 1.25); g *= 1.0 - (uFx.y + uFx.w * 0.2) * smoothstep(0.25, 1.0, dot(v, v));
  vec2 px = gl_FragCoord.xy + fract(uTime.x * 7.13) * 61.0; // fine film grain, hides banding
  o = vec4(g + (hash(px) - 0.5) / 255.0, 1);
}`;

const N = 24; // size of the colour tables
const TEAMS = [[1, 0.365, 0.231], [0.122, 0.561, 1]];
const screen = (i) => { const v = (i / (N - 1)) ** 2; return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; };
/** One grade as a table from the square root of linear light to screen colour. */
function bake(g) {
  const data = new Uint8Array(N * N * N * 4); const c = [0, 0, 0]; const x = [0, 0, 0]; const lum = () => x[0] * 0.2126 + x[1] * 0.7152 + x[2] * 0.0722;
  for (let i = 0; i < N * N * N; i++) {
    c[0] = screen(i % N); c[1] = screen(Math.floor(i / N) % N); c[2] = screen(Math.floor(i / (N * N)));
    for (let k = 0; k < 3; k++) { const v = Math.min(1, Math.max(0, c[k] * g.gain[k] + g.lift[k] * (1 - c[k]))) ** (1 / g.gamma); x[k] = v + (v * v * (3 - 2 * v) - v) * g.con; }
    let l = lum(); const dk = (1 - l) ** 2 * Math.min(1, 0.3 + l * 4); const lt = l * l * (1 - l * l * 0.4); // black and white stay put
    for (let k = 0; k < 3; k++) x[k] += g.dark[k] * dk + g.light[k] * lt * 1.4;
    l = lum(); const s = g.sat * (1 + g.vib * (1 - (Math.max(...x) - Math.min(...x))));
    // Team colours keep most of their own look on every map.
    const team = 0.7 * Math.max(...TEAMS.map((t) => Math.exp(-((c[0] - t[0]) ** 2 + (c[1] - t[1]) ** 2 + (c[2] - t[2]) ** 2) / 0.05)));
    for (let k = 0; k < 3; k++) { const v = l + (x[k] - l) * s; data[i * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, v + (c[k] - v) * team))); }
    data[i * 4 + 3] = 255;
  }
  return data;
}

export class Post {
  constructor(R) {
    this.R = R; const { kit } = R; this.bright = kit.program(BRIGHT); this.down = kit.program(DOWN); this.up = kit.program(UP); this.p = kit.program(FINAL.replaceAll('LUT', `${N}.0`));
    this.chain = []; this.grade = GRADES.meadow; this.mood = this.flash = this.wait = 0; this.usual = -1;
  }
  setMap(R) {
    const { gl, kit } = R; this.grade = film(GRADES[R.mapId] || GRADES.meadow, R.war.mute); this.mood = this.flash = this.wait = 0; this.usual = -1;
    for (const t of this.luts || []) kit.free(t);
    this.luts = [this.grade, sudden(this.grade)].map((g) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, N, N, N); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RGBA, gl.UNSIGNED_BYTE, bake(g));
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE);
      return { t };
    });
  }
  /** The glow is built from half size down (quarter size at low quality), each level half the one before. */
  resize(R) {
    const { kit, quality: q } = R; for (const t of this.chain) kit.free(t); this.chain = [];
    let w = R.w / (q > 1 ? 2 : 4); let h = R.h / (q > 1 ? 2 : 4);
    for (let i = 0; i < [0, 4, 5, 6][q] && (i < 3 || Math.min(w, h) >= 6); i++, w /= 2, h /= 2) this.chain.push(kit.target(w, h));
  }
  /** A short warm lift when a lot of new light appears. Slow to rise, at most one a second, never more than a few percent. */
  burst(R) {
    const dt = Math.min(0.05, R.dt || 0); let sum = 0;
    for (let i = 0; i < R.count; i++) sum += R.data[39 + MAX_LIGHTS * 4 + i * 4] * R.data[39 + i * 4] / 300;
    if (this.usual < 0) this.usual = sum;
    const jump = Math.min(1, Math.max(0, (sum - this.usual - 1.2) / 3)); this.usual += (sum - this.usual) * Math.min(1, dt * 2);
    this.wait = Math.max(0, this.wait - dt); if (jump > 0.1 && !this.wait) { this.peak = jump; this.wait = 1; }
    const to = this.wait > 0.8 ? this.peak : 0; this.flash += Math.max(-1.6 * dt, Math.min(6 * dt, to - this.flash));
    return this.flash;
  }
  render(R, src) {
    const { gl, kit } = R; const { chain } = this; const hdr = kit.hdr ? 1 : 0; const g = this.grade;
    let p = this.bright; kit.begin(p, chain[0]); kit.bind(p, 'uSrc', src.tex[0]); gl.uniform1f(p.u.uHdr, hdr); kit.fill();
    p = this.down;
    for (let i = 1; i < chain.length; i++) {
      kit.begin(p, chain[i]); kit.bind(p, 'uSrc', chain[i - 1].tex[0]); gl.uniform2f(p.u.uTexel, 1 / chain[i - 1].w, 1 / chain[i - 1].h);
      gl.uniform1f(p.u.uHalo, i === 1 ? 0.07 : 0); kit.fill();
    }
    p = this.up; gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 0.68);
    for (let i = chain.length - 2; i >= 0; i--) { kit.begin(p, chain[i]); kit.bind(p, 'uSrc', chain[i + 1].tex[0]); gl.uniform2f(p.u.uTexel, 1 / chain[i + 1].w, 1 / chain[i + 1].h); kit.fill(); }
    gl.disable(gl.BLEND);

    if (R.sim.s.round >= RULES.suddenRound) this.mood = Math.min(1, this.mood + Math.min(0.05, R.dt || 0) / 5);
    const f = this.burst(R); const e = g.exp * (1 - 0.07 * this.mood);
    p = this.p; kit.begin(p, null); kit.bind(p, 'uSrc', src.tex[0]); kit.bind(p, 'uBloom', chain[0].tex[0]); kit.bind(p, 'uObjects', R.objects);
    ['uLut', 'uLut2'].forEach((name, i) => { const n = p.units++; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_3D, this.luts[i].t); gl.uniform1i(p.u[name], n); });
    gl.uniform3f(p.u.uGain, e * (1 + g.temp * 0.6 + g.tint * 0.3 + f * 0.09), e * (1 - g.tint * 0.5 + f * 0.05), e * (1 - g.temp * 0.6 + g.tint * 0.3));
    const small = R.quality === 3 && R.w < R.cv.clientWidth * Math.min(devicePixelRatio || 1, 2) * 0.93;
    gl.uniform4f(p.u.uFx, g.bloom * (hdr ? 1.6 : 1.1), g.vig, small ? 0.3 : 0, this.mood);
    kit.fill();
  }
}
