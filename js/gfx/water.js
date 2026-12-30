// Water pass: the surface of the lake, sea, lava or slime at the bottom of the map, with a planar mirror of the
// scene above it, and a second short mirror on very smooth flat ground (ice, metal, wet floors).
import { COMMON, TERRAIN, MAX_LIGHTS } from './gl.js';
import { liquid } from './liquids.js';
import { lin } from './renderer.js';

const FRAG = `${COMMON}${TERRAIN}
in vec2 vUv; out vec4 o;
uniform sampler2D uSrc, uNormal, uObjects;
uniform vec3 uCol, uSkyLo, uSkyHi;
uniform vec4 uLiq;  // kind, mirror, murk, ripple
uniform vec3 uWave; // height, speed, what floats on the line
uniform float uRain; uniform vec4 uDisc; uniform vec3 uDiscCol;

vec3 at(vec2 w) { return texture(uSrc, screen(w)).rgb; }
/** The picture at a mirrored spot. Above the picture's top there is only the map's sky. */
vec3 mirrored(vec2 w, float high) {
  vec2 q = screen(w); vec3 sky = mix(uSkyLo, uSkyHi, clamp(high / 700.0, 0.0, 1.0));
  return mix(sky, texture(uSrc, clamp(q, vec2(0.001), vec2(0.999))).rgb, smoothstep(1.0, 0.93, q.y));
}
/** Height of the surface line at x. */
float surface(float x) {
  float t = uTime.x * uWave.y;
  return uMap.z + (sin(x * 0.02 + t * 1.6) * 3.6 + sin(x * 0.047 - t) * 1.9 + sin(x * 0.113 + t * 2.3) * 0.8) * uWave.x;
}
/** Ripples on the water plane: rows crowd together towards the line, where the plane is far away. */
vec2 ripples(vec2 w, float d) {
  float t = uTime.x * uWave.y; vec2 p = vec2(w.x * 0.035, log(d + 14.0) * 9.0);
  vec2 n = vec2(noise(p + vec2(t * 0.7, -t * 1.3)), noise(p * 1.3 + vec2(31.0 - t * 0.5, -t))) - 0.5;
  if (uTime.w > 1.5) n += (vec2(noise(p * 2.7 + vec2(-t * 1.1, 5.0 - t * 2.0)), noise(p * 2.3 + vec2(t, 17.0 - t * 1.7))) - 0.5) * 0.6;
  return n;
}
/** Thin bright net of light on things under water. */
float caustics(vec2 w) {
  float t = uTime.x * 0.6; vec2 p = w * vec2(0.035, 0.05); p += vec2(sin(p.y * 1.7 + t), sin(p.x * 1.3 - t)) * 0.5;
  float a = 1.0 - abs(noise(p + t * 0.5) - noise(p * 1.4 + vec2(9.0 - t * 0.6, t * 0.3))) * 2.2;
  return pow(max(a, 0.0), 6.0);
}
/** Rings where drops land. Cells are wide and low, so the rings lie flat on the water. */
float rings(vec2 w, float d) {
  float s = 0.0;
  for (int i = 0; i < 2; i++) {
    vec2 p = vec2(w.x / 34.0 + float(i) * 0.5, d / 12.0 + float(i) * 0.37); vec2 id = floor(p);
    float h = hash(id + float(i) * 71.0); float age = uTime.x * (1.3 + h * 0.5) + h * 9.0; float turn = floor(age); age -= turn;
    if (hash(id + mod(turn, 61.0) * 7.3) > uRain) continue;
    vec2 q = fract(p) - 0.5 - (vec2(hash(id + turn), hash(id.yx + turn)) - 0.5) * 0.3;
    float r = length(q * vec2(1.0, 0.85));
    s += smoothstep(0.07, 0.0, abs(r - age * 0.36)) * (1.0 - age) * (1.0 - age);
  }
  return s;
}
/** Smooth flat ground shows what stands on it. */
vec3 polished(vec2 w, vec3 c) {
  float rough = texture(uNormal, vUv).b;
  if (rough >= 0.5 || w.x < 0.0 || w.x > uMap.x || w.y > uMap.y) return c;
  vec4 g = ground(w); float deep = g.y - 1.0;
  if (g.x < 0.0 && rough < 0.045 && w.y > uLights.z) { // a puddle on the floor behind the edge: it shows what lies past the far end of that floor
    float line = uLights.z + (w.y - g.x - uLights.z) * (1.0 - uLights.w), d = max(0.0, w.y - line);
    vec2 n = vec2(noise(vec2(w.x * 0.12, d * 0.9 + uTime.x * 0.8)), noise(vec2(w.x * 0.09 + 9.0, d - uTime.x * 0.7))) - 0.5;
    vec3 r = at(vec2(w.x + n.x * 2.5, line - 2.0 - d * 2.6 + n.y * 3.0)); if (uRain > 0.0) r += (uSkyLo * 0.6 + 0.12) * rings(vec2(w.x * 1.6, w.y), d * 2.0) * 0.6;
    return mix(c, r * vec3(0.72, 0.78, 0.84) + mix(uSkyLo, uSkyHi, 0.5) * 0.05, 0.84 * (1.0 - texture(uObjects, vUv).a));
  }
  if (deep <= 0.0 || deep > 40.0 || g.x < -1.0) return c;
  if (rough < 0.045) { // a puddle: a whole scene squeezed into a little water, broken by drops
    vec2 n = vec2(noise(vec2(w.x * 0.16, deep * 0.5 + uTime.x * 0.8)), noise(vec2(w.x * 0.11 + 9.0, deep * 0.6 - uTime.x * 0.7))) - 0.5;
    float line = w.y - deep - 1.0; vec2 m = vec2(w.x + n.x * (0.6 + deep * 0.12), line - deep * 1.7 + n.y * 1.6);
    vec3 r = mix(at(m), mirrored(vec2(m.x, line - 90.0 - deep * 7.0), 300.0), 0.12) * 1.02;
    if (uRain > 0.0) r += (uSkyLo * 0.6 + 0.12) * rings(vec2(w.x * 1.6, w.y), deep * 1.7) * 0.7;
    r *= mix(vec3(1), uCol * 0.9 + 0.4, smoothstep(6.0, 34.0, deep)); // muddier the deeper you look
    // Water is a little darker and cooler than what it mirrors, with sky along its rim and glints on its ripples.
    r = r * vec3(0.66, 0.72, 0.78) + mix(uSkyLo, uSkyHi, 0.5) * 0.1 + uSunCol.rgb * uSun.w * 0.1 * smoothstep(0.2, 0.34, n.x + n.y * 0.5);
    return mix(c, r, 0.96) + uSkyLo * 0.22 * smoothstep(1.2, 0.0, abs(deep - 1.4));
  }
  float slope = abs(ground(w + vec2(5, 0)).y - ground(w - vec2(5, 0)).y);
  float k = (1.0 - rough / 0.5) * (1.0 - deep / 40.0) * (1.0 - smoothstep(4.0, 10.0, slope)) * (1.0 - texture(uObjects, vUv).a);
  if (k <= 0.01) return c;
  vec2 m = vec2(w.x + (noise(w * vec2(0.09, 0.3)) - 0.5) * 3.0, w.y - 2.0 * deep - 1.0); float s = 1.0 + deep * 0.12;
  vec3 r = (at(m) * 2.0 + at(m + vec2(s, -s)) + at(m + vec2(-s, -s)) + at(m + vec2(0, s * 0.7))) * 0.2;
  float thing = max(texture(uObjects, screen(m)).a, texture(uObjects, screen(m - vec2(0, s * 2.0))).a);
  return mix(c, r, min(1.0, k * (0.75 + 0.4 * thing)));
}
/** Reflections of lamps, fire and explosions: a broken column of glints under each light. */
vec3 glints(vec2 w, float d, float top, vec2 n) {
  vec3 s = vec3(0); int count = int(uLights.x);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= count) break;
    vec4 p = uLightPos[i]; float high = top - p.y; if (high < -10.0) continue;
    float x = (w.x - p.x + n.x * 34.0) / (5.0 + p.w * 0.07), y = (d - clamp(high * 0.4, 6.0, 80.0)) / (22.0 + high * 0.15);
    float g = exp(-x * x - y * y) * clamp(1.0 - high / (p.w * 2.0), 0.0, 1.0);
    s += uLightCol[i].rgb * uLightCol[i].a * g;
  }
  return s * smoothstep(-0.1, 0.35, n.y + 0.12);
}
/** Soapy bubbles, ice floes or surf riding on the line. Returns colour and cover. */
vec4 floating(vec2 w, float d) {
  if (uWave.z < 0.5 || d < -16.0 || d > 16.0) return vec4(0);
  float t = uTime.x;
  if (uWave.z < 1.5) { // suds: clusters of round bubbles
    float x = w.x + sin(t * 0.7 + w.x * 0.013) * 4.0; vec4 r = vec4(0);
    for (int i = 0; i < 3; i++) {
      float size = 13.0 - float(i) * 3.0; float c = floor(x / size); float h = hash(vec2(c, float(i) * 13.0));
      float heap = noise(vec2(c * size * 0.012, float(i) * 3.0)); if (heap < 0.42) continue;
      float rad = size * (0.34 + 0.3 * h) * smoothstep(0.42, 0.62, heap);
      vec2 q = vec2(x - (c + 0.5) * size, d - (float(i) * 2.0 - 1.0) - (h - 0.5) * 3.0); float l = length(q);
      float a = smoothstep(rad, rad - 1.2, l);
      float shine = smoothstep(rad * 0.4, 0.0, length(q + rad * 0.38));
      vec3 col = mix(vec3(0.62, 0.74, 0.82), vec3(0.95), smoothstep(rad * 0.9, 0.0, length(q + rad * 0.2))) + shine * 0.5 + smoothstep(rad - 2.0, rad, l) * 0.2;
      r = mix(r, vec4(col, 1), a * 0.95);
    }
    return r;
  }
  if (uWave.z < 2.5) { // floes: flat slabs with a white top and a blue underside
    float x = w.x + t * 3.0; float c = floor(x / 150.0); float h = hash(vec2(c, 5.0)); if (h < 0.45) return vec4(0);
    float wide = 16.0 + h * 26.0; float u = (x - (c + 0.5) * 150.0 - (hash(vec2(c, 9.0)) - 0.5) * 50.0) / wide;
    float hi = -3.5 - noise(vec2(x * 0.09, c)) * 3.0, lo = 4.0 + noise(vec2(x * 0.13, c + 4.0)) * 4.0;
    float a = smoothstep(1.0, 0.86, abs(u)) * smoothstep(-0.8, 0.8, d - hi) * smoothstep(0.8, -0.8, d - lo * (1.0 - u * u * 0.6));
    return vec4(mix(vec3(0.82, 0.92, 1.0), vec3(0.16, 0.4, 0.62), smoothstep(-0.5, 3.0, d)), a);
  }
  float a = smoothstep(0.45, 0.8, noise(vec2(w.x * 0.06 - t * 1.4, d * 0.3 + t * 0.4)) * 0.6 + noise(vec2(w.x * 0.17 + t, d * 0.4)) * 0.4)
    * smoothstep(-2.0, 1.0, d) * smoothstep(14.0, 2.0, d);
  return vec4(vec3(0.92, 0.97, 1.0), a);
}
vec3 water(vec2 w, float d, float top, vec3 c) {
  float t = uTime.x; vec2 n = ripples(w, d); float far = smoothstep(0.0, 90.0, d);
  // What is below: refracted, lit by caustics, swallowed by the colour of the water with depth.
  vec2 b = w + n * vec2(5.0, 3.0) * smoothstep(0.0, 24.0, d); b.y = max(b.y, top + 1.0);
  vec3 below = at(b);
  float shallow = exp(-d / 110.0);
  if (uTime.w > 1.5 && b.x > 0.0 && b.x < uMap.x && b.y < uMap.y) {
    float solid = smoothstep(-1.0, 3.0, groundDist(b));
    if (solid > 0.0) below += (below + uCol * 0.25) * caustics(b) * 1.8 * solid * shallow * smoothstep(0.0, 8.0, d);
  }
  vec3 deep = uCol * mix(0.95, 0.28, smoothstep(0.0, 260.0, d)) * (0.9 + n.y * 0.35);
  float fog = 1.0 - exp(-(d + uLiq.z * 0.45) / uLiq.z);
  vec3 body = mix(below * mix(vec3(1), uCol * 1.6 + 0.12, 0.65), deep, fog);
  if (uTime.w > 2.5) { // slanted shafts of light
    float u = w.x - d * 0.45; float ray = pow(noise(vec2(u * 0.028 + t * 0.12, t * 0.07)) * noise(vec2(u * 0.011 - t * 0.09, 3.0)), 2.0);
    body += mix(uCol, uSunCol.rgb, 0.4) * ray * uSun.w * 0.45 * smoothstep(4.0, 40.0, d) * exp(-d / 170.0);
  }
  // The top of the water, seen at a slant: a true mirror of what is above the line, squeezed by perspective.
  float high = d * 1.2 + d * d * 0.003;
  float shake = min(d * 0.13, 10.0) * uLiq.w;
  vec2 m = vec2(w.x + n.x * shake * 1.5, min(top - high + n.y * shake * 1.8, top - 1.0));
  vec3 refl = mirrored(m, top - m.y);
  if (uTime.w > 2.5) refl = refl * 0.5 + (mirrored(m + vec2(0, 1.0 + d * 0.06), top - m.y) + mirrored(m - vec2(0, 1.0 + d * 0.06), top - m.y)) * 0.25;
  refl *= mix(vec3(1.04), uCol * 0.7 + 0.5, 0.15 + 0.35 * far);
  float fresnel = (0.34 + 0.62 * exp(-d / 130.0)) * clamp(1.0 - n.y * 0.5 * far, 0.6, 1.25);
  vec3 col = mix(body, refl, clamp(uLiq.y * fresnel, 0.0, 0.95));
  // Sky light catching the crests.
  col += mix(uSkyLo, uSunCol.rgb, 0.35) * smoothstep(0.22, 0.55, n.y + n.x * 0.3) * 0.14 * smoothstep(3.0, 30.0, d) * exp(-d / 160.0);
  if (uDisc.z > 0.5) { // the sun's path: a broken column of sparks under the sun
    float x = (vUv.x - uDisc.x) * uRes.x * uRes.w / (0.05 + d * 0.0011), glint = smoothstep(0.1, 0.42, n.y * 0.8 + n.x * 0.5 + (noise(vec2(w.x * 0.16 - t, d * 0.55 + t * 2.0)) - 0.5) * 0.7);
    col += uDiscCol * (exp(-x * x) * glint * 1.7 + exp(-x * x * 0.16) * glint * 0.35) * smoothstep(1.0, 8.0, d);
  }
  if (uRain > 0.0) col += (uSkyLo * 0.5 + 0.35) * rings(w, d) * smoothstep(2.0, 8.0, d) * 0.7;
  return col;
}
vec3 chocolate(vec2 w, float d, float top) {
  float t = uTime.x * 0.25; vec2 p = vec2(w.x * 0.012 - t, log(d + 20.0) * 3.2);
  float warp = noise(p * 1.7 + vec2(0, t)); float swirl = noise(p + vec2(warp * 2.2, warp));
  vec3 col = uCol * mix(1.0, 0.45, smoothstep(0.0, 200.0, d)) * (0.75 + swirl * 0.6);
  col = mix(col, uCol * 2.6 + vec3(0.05, 0.02, 0.01), smoothstep(0.56, 0.72, swirl) * 0.45); // milk folded in
  vec2 m = vec2(w.x + (swirl - 0.5) * 26.0 * min(d / 30.0, 1.0), top - d * 1.5 + (warp - 0.5) * 16.0);
  m.y = min(m.y, top - 1.0);
  col = mix(col, mirrored(m, top - m.y) * vec3(0.75, 0.45, 0.3), uLiq.y * exp(-d / 60.0));
  float gloss = smoothstep(0.06, 0.0, abs(swirl - 0.47)) * noise(vec2(w.x * 0.02 + t * 2.0, d * 0.07));
  return col + vec3(1.0, 0.8, 0.65) * gloss * 0.45 * smoothstep(3.0, 14.0, d) * exp(-d / 120.0);
}
vec3 lava(vec2 w, float d) {
  float t = uTime.x * 0.12;
  vec2 p = vec2(w.x * 0.022 - t, log(d + 16.0) * 3.6 - t * 0.6);
  vec2 warp = vec2(noise(p * 0.8 + t), noise(p * 0.8 + vec2(5.0, -t)));
  vec2 q = p + warp * 1.6;
  float a = noise(q), b = uTime.w > 1.5 ? noise(q * 2.4 + 11.0) : 0.5;
  float v = a * 0.72 + b * 0.28;
  float crack = smoothstep(0.13, 0.0, abs(v - 0.5));
  float pool = smoothstep(0.64, 0.8, v);
  vec3 crust = vec3(0.09, 0.015, 0.008) * (0.6 + b * 1.2);
  vec3 col = mix(crust, vec3(0.75, 0.07, 0.0), smoothstep(0.42, 0.58, v));
  col = mix(col, uCol * 1.9, pool);
  col += vec3(2.6, 0.95, 0.08) * crack * (0.75 + 0.25 * sin(uTime.x * 2.0 + warp.x * 12.0));
  col = mix(col, vec3(3.0, 1.3, 0.18), exp(-d / 6.0));
  return col * mix(1.0, 0.55, smoothstep(30.0, 260.0, d));
}
vec3 slime(vec2 w, float d, float top) {
  float t = uTime.x * 0.3; vec2 p = vec2(w.x * 0.016, log(d + 18.0) * 3.0);
  float a = noise(p + vec2(t, -t * 0.4)), b = noise(p * 2.1 - vec2(t * 0.7, t));
  vec3 col = mix(uCol * 1.25, uCol * 0.3, smoothstep(0.0, 170.0, d)) * (0.65 + a * 0.55 + b * 0.25);
  vec2 m = vec2(w.x + (a - 0.5) * 30.0 * min(d / 25.0, 1.0), min(top - d * 1.5 + (b - 0.5) * 18.0, top - 1.0));
  col = mix(col, mirrored(m, top - m.y) * (uCol * 1.4 + 0.3), uLiq.y * exp(-d / 70.0));
  col += vec3(0.25, 0.9, 0.55) * pow(max(0.0, 1.0 - abs(a - b) * 4.0), 3.0) * 0.12; // a sickly glow in veins
  for (int i = 0; i < 2; i++) { // bubbles swell and pop
    float size = 46.0 + float(i) * 31.0; float c = floor(w.x / size); float h = hash(vec2(c, float(i) * 7.0));
    float age = fract(uTime.x * (0.18 + h * 0.22) + h * 5.0); float rad = (4.0 + h * 8.0) * smoothstep(0.0, 0.85, age);
    vec2 q = vec2(w.x - (c + 0.25 + h * 0.5) * size, d - 4.0 - h * 34.0 * float(i)); float l = length(q * vec2(1.0, 1.25));
    if (age < 0.9 && rad > 0.5) {
      float inside = smoothstep(rad, rad - 1.2, l);
      col = mix(col, uCol * 1.7 + 0.04, inside * 0.55);
      col += vec3(0.8, 0.65, 1.0) * (smoothstep(2.0, 0.0, abs(l - rad + 1.0)) * 0.35 + smoothstep(rad * 0.35, 0.0, length(q + rad * 0.4)) * 0.8);
    } else if (age >= 0.9) col += vec3(0.6, 0.4, 0.9) * smoothstep(1.8, 0.0, abs(l - rad - (age - 0.9) * 90.0)) * (1.0 - age) * 6.0;
  }
  return col;
}
/** A sea of soft clouds: rows of round billows, the nearer ones lower down. */
vec3 clouds(vec2 w, vec3 c) {
  float t = uTime.x; int rows = uTime.w > 1.5 ? 4 : 3;
  for (int i = 0; i < 4; i++) {
    if (i >= rows) break;
    float k = float(i); float x = w.x + t * (5.0 + k * 4.0) + k * 173.0; float size = 64.0 + k * 26.0;
    float base = uMap.z + k * k * 9.0 + k * 14.0 - 2.0 + sin(x * 0.009 + k) * 6.0;
    float bump = 0.0; // the highest of the round puffs near x
    for (int j = -1; j <= 1; j++) {
      float n = floor(x / size) + float(j); float h = hash(vec2(n, k * 17.0));
      float u = (x - (n + 0.3 + h * 0.4) * size) / (size * (0.62 + h * 0.3));
      bump = max(bump, sqrt(max(0.0, 1.0 - u * u)) * (7.0 + h * (13.0 + k * 4.0)));
    }
    float fuzz = (noise(vec2(x * 0.06, w.y * 0.06 - t * 0.2)) - 0.5) * 7.0;
    float e = w.y - (base - bump) + fuzz; if (e < -6.0) continue;
    float lump = noise(vec2(x * 0.022, (w.y - base) * 0.035 + k * 9.0));
    vec3 col = mix(vec3(0.96, 0.97, 1.0) + uSunCol.rgb * 0.08, mix(uCol, vec3(0.3, 0.38, 0.72), 0.55), smoothstep(2.0, 46.0, e + (lump - 0.5) * 30.0));
    col *= 1.0 - k * 0.035;
    c = mix(c, col, smoothstep(-5.0, 4.0, e) * (i == 0 ? 0.88 : 0.95));
  }
  return mix(c, uCol * vec3(0.6, 0.68, 0.92), smoothstep(90.0, 340.0, w.y - uMap.z));
}
void main() {
  vec2 w = world(vUv); vec3 c = texture(uSrc, vUv).rgb; int kind = int(uLiq.x);
  float top = kind == 4 ? uMap.z : surface(w.x); float d = w.y - top;
  if (d < -70.0) { o = vec4(polished(w, c), 1); return; }
  if (kind == 4) { o = vec4(clouds(w, d < -30.0 ? polished(w, c) : c), 1); return; }
  float px = 0.8 / uMap.w; float cover = smoothstep(-px, px, d);
  vec3 above = cover < 1.0 ? polished(w, c) : c;
  if (kind == 2) above += vec3(1.0, 0.22, 0.02) * exp(min(d, 0.0) / 22.0) * (0.32 + 0.1 * noise(vec2(w.x * 0.02 - uTime.x * 0.3, uTime.x))); // heat glow
  vec3 col = above;
  if (cover > 0.0) {
    float below = max(d, 0.0);
    vec3 wet = kind == 0 ? water(w, below, top, c) : kind == 1 ? chocolate(w, below, top) : kind == 2 ? lava(w, below) : slime(w, below, top);
    col = mix(above, wet, cover);
  }
  // The line where the surface meets the air.
  if (kind != 2) {
    float broken = noise(vec2(w.x * 0.045 - uTime.x * uWave.y * 1.3, uTime.x * 0.7));
    vec3 lip = kind == 1 ? uCol * 3.0 + vec3(0.14, 0.08, 0.05) : mix(uCol, vec3(0.9, 0.97, 1.0), kind == 3 ? 0.45 : 0.72);
    lip *= 0.55 + 0.45 * clamp(luma(uSkyLo) + uSun.w * 0.3, 0.0, 1.0);
    float line = smoothstep(2.6, 0.4, abs(d - 1.0)) * (0.5 + broken * 0.5) + smoothstep(2.0, 0.0, abs(d - 7.0 - broken * 5.0)) * smoothstep(0.55, 0.8, broken) * 0.45;
    col = mix(col, lip, clamp(line, 0.0, 1.0) * (kind == 0 ? 0.42 : 0.8));
  }
  if (d > 0.0 && kind != 2 && uTime.w > 1.5 && uLights.x > 0.0) col += glints(w, d, top, ripples(w, d)) * 0.6;
  vec4 f = floating(w, d);
  if (f.a > 0.0) col = mix(col, f.rgb * (0.45 + 0.55 * clamp(luma(uSkyLo) + uSun.w * 0.35, 0.0, 1.0)), f.a);
  o = vec4(col, 1);
}`;

export class Water {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); }
  setMap(R) {
    this.liq = liquid(R.mapId); this.lo = lin(R.colors.sky[1]); this.hi = lin(R.colors.sky[0]);
    this.rain = R.mapId === 'peaks' ? 0 : R.look.rain; // on the peaks it snows
  }
  resize() {}
  /** Reads src, writes dst. */
  render(R, src, dst) {
    const { kit } = R; const { gl } = kit; const { p } = this; const l = this.liq;
    kit.begin(p, dst); R.useTerrain(p);
    kit.bind(p, 'uSrc', src.tex[0]); kit.bind(p, 'uNormal', R.g.tex[1]); kit.bind(p, 'uObjects', R.objects);
    gl.uniform3fv(p.u.uCol, R.waterCol); gl.uniform3fv(p.u.uSkyLo, this.lo); gl.uniform3fv(p.u.uSkyHi, this.hi);
    gl.uniform4f(p.u.uLiq, l.kind, l.mirror, l.murk, l.ripple); gl.uniform3f(p.u.uWave, l.wave, l.speed, l.edge); gl.uniform1f(p.u.uRain, this.rain); const s = R.scenery.disc; gl.uniform4f(p.u.uDisc, ...s.at); gl.uniform3fv(p.u.uDiscCol, s.col);
    kit.fill();
  }
}
