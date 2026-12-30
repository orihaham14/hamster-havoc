// Air pass: fog, light shafts, dust, rain and snow. What each map gets is in weather.js.
import { COMMON, TERRAIN, MAX_LIGHTS } from './gl.js';
import { WEATHER } from './weather.js';
import { lin } from './renderer.js';

// How thick the haze is at a spot. World space, drifting; thicker low down and in hollows.
const DENSITY = `
uniform vec3 uFog;    // haze, low mist, how high the mist reaches
uniform vec2 uDrift;  // how far the air has moved
vec2 centre() { return uView.xy + uView.zw * 0.5; }
float puffs(vec2 w) {
  vec2 p = (w - centre() * 0.3 - uDrift) * vec2(0.0035, 0.007);
  return noise(p) * 0.65 + noise(p * 2.3 + vec2(uDrift.x * 0.004, 7.0)) * 0.35;
}
float density(vec2 w, float n) {
  float low = exp(-max(0.0, uMap.z - w.y) / uFog.z);
  return uFog.x * (0.55 + 0.45 * low) * (0.6 + 0.8 * n) + uFog.y * low * low * smoothstep(0.15, 0.85, n) * 1.5;
}`;

const HASH3 = 'vec3 hash3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }';

// Small and soft: haze and lamp glow (rgb = sqrt(glow / 2), a = depth / 2) and the sun beams.
const AIR = `${COMMON}${TERRAIN}${DENSITY}
in vec2 vUv;
layout(location = 0) out vec4 oFog;
layout(location = 1) out vec4 oSun;
uniform float uGlow;
/** 0..1: how much of the sun reaches this spot past the ground. */
float sunlit(vec2 w) {
  vec2 dir = normalize(uSun.xy); float d = groundDist(w), t = max(d, 0.0) + 10.0, v = 1.0;
  for (int i = 0; i < 16; i++) {
    vec2 q = w + dir * t; if (q.y < 0.0 || q.x < 0.0 || q.x > uMap.x) break;
    d = groundDist(q); v = min(v, clamp(0.5 - d * 14.0 / t, 0.0, 1.0)); if (v <= 0.0) break;
    t += max(-d, 14.0);
  }
  return v;
}
void main() {
  vec2 w = world(vUv); float n = puffs(w), tau = density(w, n);
  float hollow = clamp(1.0 + groundDist(w + vec2(0, 44)) / 48.0, 0.0, 1.0) * clamp(1.0 + max(groundDist(w - vec2(56, 0)), groundDist(w + vec2(56, 0))) / 64.0, 0.0, 1.0);
  tau += (uFog.y + uFog.x * 0.5) * hollow * n;
  vec3 glow = vec3(0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (float(i) >= uLights.x) break;
    vec4 l = uLightPos[i]; vec2 d = w - l.xy; float r = l.w * 0.85, f = max(0.0, 1.0 - dot(d, d) / (r * r));
    glow += uLightCol[i].rgb * uLightCol[i].a * f * f * f;
  }
  glow *= uGlow * (0.07 + tau * 0.3) * (0.75 + 0.5 * n);
  // Beams: bands running along the sun's direction, slowly changing.
  vec2 dir = normalize(uSun.xy); float s = dot(w - centre() * 0.25, vec2(-dir.y, dir.x));
  float band = noise(vec2(s * 0.011, uTime.x * 0.06)) * 0.65 + noise(vec2(s * 0.029 + 9.0, uTime.x * 0.09)) * 0.35;
  float beam = smoothstep(0.48, 0.84, band);
  oFog = vec4(sqrt(min(glow * 0.5, 1.0)), min(tau * 0.5, 1.0));
  oSun = vec4(sunlit(w) * beam, 0, 0, 1);
}`;

// Real beams: light from the sun in the picture, spread outwards past everything that stands in front of the sky.
const RAYS = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uBack, uAlbedo, uObjects; uniform vec4 uDisc;
float open(vec2 q) { vec3 c = texture(uBack, q).rgb; return (1.0 - texture(uBack, q).a) * (1.0 - texture(uAlbedo, q).a) * (1.0 - texture(uObjects, q).a) * smoothstep(0.25, 0.95, luma(c)); }
void main() {
  vec2 to = uDisc.xy - vUv; float wide = uRes.x * uRes.w; int n = uTime.w > 2.5 ? 28 : 18;
  to *= min(1.0, 0.85 / max(length(to * vec2(wide, 1.0)), 1e-3)); // look no further than most of a screen
  float s = 0.0, w = 1.0, all = 0.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 28; i++) { if (i >= n) break; vec2 q = vUv + to * (float(i) + j) / float(n); vec2 e = step(vec2(0), q) * step(q, vec2(1)); s += w * open(q) * mix(0.35, 1.0, e.x * e.y); all += w; w *= 0.97; }
  float r = length((uDisc.xy - vUv) * vec2(wide, 1.0)) / uDisc.w;
  o = vec4(pow(s / all, 1.6) * (0.25 + 0.75 * exp(-r * 1.1)));
}`;

// Full size: puts the haze behind ground and characters, then falling rain or snow.
const COMPOSE = `${COMMON}${DENSITY}
in vec2 vUv; out vec4 o;
uniform sampler2D uSrc, uBack, uAlbedo, uObjects, uAir, uBeam, uTop, uRays;
uniform vec3 uTint, uDiscCol;
uniform float uShaft, uRain, uSnow, uSlant, uFlash;
uniform vec2 uRainOff[3];
${HASH3}
/** y of the first ground seen from above, in this column. */
float topAt(float x) { vec2 t = texture(uTop, vec2(x / uMap.x, 0.5)).rg; return t.r * 65280.0 + t.g * 255.0; }
/** x: is the sky open above this spot, looking up along the wind. y: the same for far drops, which also
 *  show behind a ledge wherever the open sky is seen (rooms and caves have a painted wall there). */
vec2 openSky(vec2 w, float far) {
  float top = topAt(w.x); if (w.y <= top) return vec2(1);
  float o = smoothstep(-3.0, 3.0, topAt(w.x - uSlant * min(w.y - top, 260.0)) - w.y);
  return vec2(o, max(o, far * smoothstep(30.0, 180.0, w.y - top) * 0.8));
}

void main() {
  vec2 w = world(vUv); float px = 1.0 / uMap.w, q = uTime.w;
  float solid = texture(uAlbedo, vUv).a, ham = texture(uObjects, vUv).a, far = 1.0 - texture(uBack, vUv).a;
  // How much air lies between the eye and this pixel.
  float thick = mix(0.15, 1.0, far); thick = mix(thick, 0.14, solid); thick = mix(thick, 0.05, ham);

  // Rain first, because a drop bends what is behind it.
  float drop = 0.0; vec2 bend = vec2(0);
  if (uRain > 0.0 && uSnow < 0.5) {
    vec2 shelter = openSky(w, far * (1.0 - solid));
    if (shelter.y > 0.0) {
      for (int i = 0; i < 3; i++) {
        if (q < 1.5 && i == 1) continue;
        float f = float(i); vec2 cell = vec2(27.0 + 13.0 * f, 170.0 + 80.0 * f), p = w - centre() * (0.4 - 0.25 * f);
        p.x -= uSlant * p.y; p.y -= uRainOff[i].y;
        float ix = floor(p.x / cell.x), py = p.y / cell.y + hash(vec2(ix, f * 7.0));
        vec3 h = hash3(vec2(ix + f * 31.0, mod(floor(py), 64.0)));
        if (h.z > 0.25 + 0.6 * uRain) continue;
        float len = cell.y * (0.13 + 0.05 * f + 0.14 * h.y), along = (fract(py) * cell.y - h.y * (cell.y - len)) / len;
        if (along <= 0.0 || along >= 1.0) continue;
        float dx = fract(p.x / cell.x) * cell.x - (0.15 + 0.7 * h.x) * cell.x, wide = max(0.55 + 0.3 * f, 0.75 * px);
        float a = max(0.0, 1.0 - abs(dx) / wide) * along * (1.0 - smoothstep(0.85, 1.0, along)) * (0.5 + 0.2 * f);
        a *= i == 2 ? shelter.x : shelter.y;
        if (a > 0.0) { drop = max(drop, a); bend = vec2(dx / wide * 4.0, 3.0) * a * uRes.zw; }
      }
      drop *= 1.0 - 0.65 * ham;
    }
  }
  vec3 c = texture(uSrc, vUv + bend).rgb;

  // Haze.
  float tau, beam = 0.0; vec3 glow = vec3(0);
  if (q > 1.5) {
    vec4 air = texture(uAir, vUv);
    beam = texture(uBeam, vUv).r;
    tau = air.a * 2.0; glow = air.rgb * air.rgb * 2.0;
  } else tau = density(w, puffs(w));
  float through = exp(-tau * thick);
  vec3 sun = uSunCol.rgb * uSun.w;
  c = c * through + (uTint + sun * beam * 0.06) * (1.0 - through);
  c += sun * beam * uShaft * mix(1.0, 0.25, max(solid, ham)) * mix(1.0, 0.65, far);
  c += uDiscCol * texture(uRays, vUv).r * mix(1.0, 0.3, max(solid, ham));
  c += glow * mix(0.4, 0.85, thick);
  c += vec3(0.3, 0.38, 0.62) * uFlash * (0.04 + 0.3 * far * (1.0 - solid) * (1.0 - ham)) * (0.6 + tau);

  if (uRain > 0.0) {
    vec3 wet = uSkyAmb.rgb * 0.75 + sun * 0.22 + uFlash * 0.5 + glow * 2.0;
    if (uSnow > 0.5) {
      vec2 shelter = openSky(w, far * (1.0 - solid));
      wet = wet * 0.8 + 0.3;
      for (int i = 0; i < 3 && shelter.y > 0.0; i++) {
        if (q < 1.5 && i == 1) continue;
        float f = float(i), size = 40.0 + 18.0 * f;
        vec2 p = (w - centre() * (0.4 - 0.25 * f) - uRainOff[i]) / size, id = mod(floor(p), 64.0);
        vec3 h = hash3(id + f * 23.0); if (h.z > uRain * 0.75) continue;
        vec2 pos = 0.25 + 0.5 * h.xy + vec2(0.16 * sin(uTime.x * (0.8 + h.x) + h.y * 6.28), 0);
        float r = max(2.2 + 1.3 * f, 1.5 * px), a = smoothstep(r, r * 0.2, length((fract(p) - pos) * size));
        c = mix(c, wet, a * (i == 2 ? shelter.x : shelter.y) * (0.55 + 0.13 * f) * (1.0 - 0.6 * ham));
      }
    } else {
      if (drop > 0.0) {
        // Lamps catch the drops.
        for (int i = 0; i < ${MAX_LIGHTS}; i++) {
          if (float(i) >= uLights.x) break;
          vec4 l = uLightPos[i]; vec2 d = w - l.xy; float k = max(0.0, 1.0 - dot(d, d) / (l.w * l.w));
          wet += uLightCol[i].rgb * uLightCol[i].a * k * k * 0.8;
        }
        c = mix(c, wet, drop * 0.55) + wet * drop * 0.12;
      }
      // Splashes where drops hit the top of the ground or the water.
      float near = min(topAt(w.x), uMap.z) - w.y;
      if (q > 1.5 && near > -10.0 && near < 22.0) {
        float sx = floor(w.x / 22.0), cyc = uTime.x * 2.5 + hash(vec2(sx, 3.0)), t = fract(cyc);
        vec3 h = hash3(vec2(sx, mod(floor(cyc), 97.0)));
        if (h.z < uRain * 0.75) {
          float x = (sx + 0.25 + 0.5 * h.x) * 22.0; vec2 d = vec2(w.x - x, w.y - min(topAt(x), uMap.z));
          float thin = max(1.4, 1.1 * px);
          float ring = max(0.0, 1.0 - abs(length(d * vec2(1.0, 2.6)) - 1.5 - t * 11.0) / (thin * 1.6)) * step(d.y, 1.5);
          float bits = max(0.0, 1.0 - length(vec2(abs(d.x) - t * 10.0, d.y + t * (1.0 - t) * 32.0)) / (thin * 1.3));
          c = mix(c, wet * 1.3, min(1.0, ring * 0.6 + bits) * (1.0 - t) * (1.0 - ham));
        }
      }
    }
  }
  o = vec4(c, 1);
}`;

// Dust in three depths, at most one speck in each square of a grid. Drawn as small squares.
const DUST_VERT = `${COMMON}${HASH3}
uniform sampler2D uAlbedo, uObjects, uAir, uBeam;
uniform vec3 uMote, uDust; // uDust: kind, amount, how much it glows by itself
uniform vec2 uOff, uFirst;
uniform float uSize, uLayer;
uniform int uCols;
out vec2 vD; flat out vec4 vCol; flat out float vR;
void main() {
  vec2 cell = uFirst + vec2(gl_InstanceID % uCols, gl_InstanceID / uCols), id = mod(cell, 64.0);
  float f = uLayer, t = uTime.x, px = 1.0 / uMap.w; int kind = int(uDust.x);
  vec3 h = hash3(id + f * 19.0); gl_Position = vec4(2, 2, 2, 1);
  if (h.z > uDust.y) return;
  vec3 k = hash3(id + 71.0 + f * 5.0);
  vec2 pos = 0.2 + 0.6 * h.xy + 0.13 * vec2(sin(t * (0.4 + k.x) + k.y * 6.28), cos(t * (0.3 + k.y) + k.x * 6.28));
  vec2 w = (cell + pos) * uSize + (uView.xy + uView.zw * 0.5) * (0.4 - 0.27 * f) + uOff, uv = screen(w);
  float r = max((1.4 + 0.9 * f) * (0.7 + 0.6 * k.z), 1.2 * px), glows = step(1.2, uDust.z);
  float a = (0.45 + 0.2 * f) * (1.0 - 0.85 * texture(uObjects, uv).a) * (1.0 - 0.5 * texture(uAlbedo, uv).a);
  if (kind == 1) a *= 0.15 + pow(0.5 + 0.5 * sin(t * (1.0 + 2.0 * k.x) + k.y * 6.28), 6.0);
  else if (kind == 0 && glows > 0.0) a *= 0.55 + 0.45 * sin(t * (2.0 + 3.0 * k.x) + k.y * 6.28);
  vec4 air = texture(uAir, uv);
  vec3 lit = glows > 0.0 ? uMote * uDust.z : uMote * (uSkyAmb.rgb * 0.45 + uSunCol.rgb * uSun.w * (0.1 + texture(uBeam, uv).r * 0.8) + air.rgb * air.rgb * 6.0) * uDust.z;
  vCol = vec4(lit, a); vR = r;
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vD = c * r * (kind == 3 ? vec2(7.2, 1.0) : vec2(kind == 2 ? 3.2 : kind == 1 ? 3.0 : glows > 0.0 ? 4.0 : 1.5));
  vec2 q = screen(w + vD); gl_Position = vec4(q * 2.0 - 1.0, 0, 1);
}`;
const DUST_FRAG = `${COMMON}
in vec2 vD; flat in vec4 vCol; flat in float vR; out vec4 o;
uniform vec3 uDust, uAsh; uniform float uDark;
void main() {
  int kind = int(uDust.x); float r = vR, px = 1.0 / uMap.w, l = length(vD), a; bool glows = uDust.z > 1.2;
  if (kind == 1) { vec2 s = abs(vD); a = max(0.0, 1.0 - l / (r * 1.5)) + max(0.0, 1.0 - (min(s.x, s.y) * 4.0 + max(s.x, s.y) * 0.45) / r); }
  else if (kind == 2) { float b = r * 2.6; a = max(0.0, 1.0 - abs(l - b) / max(1.0, px)) * 0.6 + max(0.0, 1.0 - length(vD + b * 0.4) / (b * 0.4)); }
  else if (kind == 3) a = max(0.0, 1.0 - length(vD * vec2(0.14, 1.0)) / r) * 0.65;
  else { a = max(0.0, 1.0 - l / r * 0.7); a *= a; if (glows) a += 0.16 * max(0.0, 1.0 - l / r * 0.25); }
  a *= vCol.a;
  // Premultiplied: alpha 0 adds light, more covers what is behind.
  if (uDark > 0.0) { a = min(1.0, a * 1.8); o = vec4(uAsh * a, a); }
  else if (glows) o = vec4(vCol.rgb * a * 0.6, 0);
  else { a = min(1.0, a * 0.75); o = vec4(vCol.rgb * a, a); }
}`;

const wrap = (v, n) => ((v % n) + n) % n;

export class Atmosphere {
  constructor(R) { this.R = R; this.air = R.kit.program(AIR); this.p = R.kit.program(COMPOSE); this.dust = R.kit.program(DUST_FRAG, DUST_VERT); this.rays = R.kit.program(RAYS); }
  setMap(R) {
    const { kit } = R; const w = this.w = WEATHER[R.mapId] || WEATHER.meadow;
    this.tint = lin(w.tint); this.mote = lin(w.dust.col); this.ash = w.ash ? lin(w.ash) : [0, 0, 0];
    this.rain = R.look.rain; this.snow = R.mapId === 'peaks' ? 1 : 0; this.storm = R.mapId === 'toadstool';
    this.drift = [0, 0]; this.dustOff = new Float32Array(6); this.rainOff = new Float32Array(6); this.wind = 0; this.flash = 0; this.next = 6; this.age = 9;
    kit.free(this.top); this.top = null;
    if (!this.rain) return;
    const n = R.cells.w; this.tops = new Uint8Array(n * 2); this.scan(R, 0, n);
    this.top = kit.texture({ w: n, h: 1, format: 'rg8', data: this.tops }); this.col = 0;
  }
  resize(R) {
    const { kit } = R; kit.free(this.low); kit.free(this.far); this.low = this.far = null;
    if (R.quality < 2) return;
    const k = R.quality > 2 ? 4 : 5; this.low = kit.target(R.w / k, R.h / k, ['rgba8', 'r8']); this.far = kit.target(R.w / k, R.h / k, ['r8']);
  }
  /** Finds the first ground from the top in some columns. Says whether any of them changed. */
  scan(R, x0, x1) {
    const { w, h, data } = R.cells; let changed = false;
    for (let x = x0; x < x1; x++) {
      let y = 0; while (y < h && !data[(y * w + x) * 4 + 1]) y++;
      const v = y < h ? y * 2 : 65535; const a = v >> 8; const b = v & 255;
      if (this.tops[x * 2] !== a || this.tops[x * 2 + 1] !== b) { this.tops[x * 2] = a; this.tops[x * 2 + 1] = b; changed = true; }
    }
    return changed;
  }
  /** Moves the air, the dust and the drops on by one frame. */
  step(R) {
    const dt = R.dt; const wind = Math.max(-1, Math.min(1, (R.sim.wind || 0) / 10)); this.wind += (wind - this.wind) * Math.min(1, dt * 0.7);
    const { dust } = this.w;
    this.drift[0] = wrap(this.drift[0] + (6 + this.wind * 40) * dt, 1e5);
    this.slant = this.snow ? this.wind * 0.9 : 0.1 + this.wind * 0.3;
    for (let i = 0; i < 3; i++) {
      const depth = 0.65 + 0.25 * i; const size = 78 + 30 * i; const j = i * 2;
      // Ash in the far layer falls while embers rise.
      const rise = i === 0 && this.w.ash ? -18 : dust.rise;
      this.dustOff[j] = wrap(this.dustOff[j] + (this.wind * dust.blow + dust.blow * 0.15) * depth * dt, size * 64);
      this.dustOff[j + 1] = wrap(this.dustOff[j + 1] - rise * depth * dt, size * 64);
      if (this.snow) {
        const cell = 40 + 18 * i;
        this.rainOff[j] = wrap(this.rainOff[j] + (this.wind * 90 + 8) * depth * dt, cell * 64); this.rainOff[j + 1] = wrap(this.rainOff[j + 1] + (42 + 28 * i) * dt, cell * 64);
      } else this.rainOff[j + 1] = wrap(this.rainOff[j + 1] + (620 + 250 * i) * dt, (170 + 80 * i) * 64);
    }
    // Far lightning: a slow swell and fade, well apart.
    if (!this.storm) return;
    this.age += dt; this.next -= dt;
    if (this.next <= 0) { this.next = 14 + Math.random() * 16; this.age = 0; this.power = 0.45 + Math.random() * 0.35; }
    const a = this.age; const s = (t) => t * t * (3 - 2 * t);
    this.flash = a < 0.5 ? s(a / 0.5) * this.power : a < 2.6 ? s(1 - (a - 0.5) / 2.1) * this.power : 0;
  }
  /** Return false when this map or quality needs none: then src goes straight on. Otherwise read src, write dst and return true. */
  render(R, src, dst) {
    const w = this.w; const q = R.quality;
    if (!w || (q < 2 && !this.rain && w.fog + w.mist < 0.3)) return false;
    const { kit } = R; const { gl } = kit; this.step(R);
    if (this.top) {
      // A few columns each frame: the whole row is fresh again after eight frames.
      const n = R.cells.w; const m = Math.ceil(n / 8);
      if (this.scan(R, this.col, Math.min(n, this.col + m))) { gl.bindTexture(gl.TEXTURE_2D, this.top.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 1, gl.RG, gl.UNSIGNED_BYTE, this.tops); }
      this.col = this.col + m >= n ? 0 : this.col + m;
    }
    const fog = (p) => { gl.uniform3f(p.u.uFog, w.fog, w.mist, w.fall); gl.uniform2fv(p.u.uDrift, this.drift); };
    if (this.low) {
      const a = this.air; kit.begin(a, this.low); R.useTerrain(a); fog(a); gl.uniform1f(a.u.uGlow, w.glow); kit.fill();
    }
    const sun = this.far && R.scenery.disc.at[2] > 0.5 ? R.scenery.disc : null;
    if (sun) { const a = this.rays; kit.begin(a, this.far); kit.bind(a, 'uBack', R.back.tex[0]); kit.bind(a, 'uAlbedo', R.g.tex[0]); kit.bind(a, 'uObjects', R.objects); gl.uniform4f(a.u.uDisc, ...sun.at); kit.fill(); }
    const p = this.p; const { u } = p; kit.begin(p, dst); fog(p); kit.bind(p, 'uRays', sun ? this.far.tex[0] : kit.black); gl.uniform3fv(u.uDiscCol, R.scenery.disc.col.map((v) => v * 0.42));
    kit.bind(p, 'uSrc', src.tex[0]); kit.bind(p, 'uBack', R.back.tex[0]); kit.bind(p, 'uAlbedo', R.g.tex[0]); kit.bind(p, 'uObjects', R.objects);
    kit.bind(p, 'uAir', this.low ? this.low.tex[0] : kit.black); kit.bind(p, 'uBeam', this.low ? this.low.tex[1] : kit.black); kit.bind(p, 'uTop', this.top || kit.black);
    gl.uniform3fv(u.uTint, this.tint);
    gl.uniform1f(u.uShaft, w.shaft * (sun ? 0.35 : 1)); gl.uniform1f(u.uRain, this.rain); gl.uniform1f(u.uSnow, this.snow); gl.uniform1f(u.uSlant, this.slant); gl.uniform1f(u.uFlash, this.flash);
    gl.uniform2fv(u.uRainOff, this.rainOff); kit.fill();
    if (q > 1) this.motes(R, dst);
    return true;
  }
  /** Draws the dust on top. */
  motes(R, dst) {
    const { kit } = R; const { gl } = kit; const p = this.dust; const { u } = p; const d = this.w.dust; const [left, top, width, height] = R.box;
    kit.begin(p, dst); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    kit.bind(p, 'uAlbedo', R.g.tex[0]); kit.bind(p, 'uObjects', R.objects); kit.bind(p, 'uAir', this.low.tex[0]); kit.bind(p, 'uBeam', this.low.tex[1]);
    gl.uniform3fv(u.uMote, this.mote); gl.uniform3fv(u.uAsh, this.ash); gl.uniform3f(u.uDust, d.kind, d.amount, d.power);
    gl.bindVertexArray(kit.vao);
    for (let i = R.quality > 2 ? 0 : 1; i < 3; i++) {
      const size = 78 + 30 * i; const far = 0.4 - 0.27 * i; const ox = (left + width / 2) * far + this.dustOff[i * 2]; const oy = (top + height / 2) * far + this.dustOff[i * 2 + 1];
      const x = Math.floor((left - ox) / size) - 1; const y = Math.floor((top - oy) / size) - 1; const cols = Math.ceil(width / size) + 3;
      gl.uniform2f(u.uOff, this.dustOff[i * 2], this.dustOff[i * 2 + 1]); gl.uniform2f(u.uFirst, x, y); gl.uniform1f(u.uSize, size); gl.uniform1f(u.uLayer, i); gl.uniform1i(u.uCols, cols);
      gl.uniform1f(u.uDark, i === 0 && this.w.ash ? 1 : 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cols * (Math.ceil(height / size) + 3));
    }
    gl.disable(gl.BLEND);
  }
}
