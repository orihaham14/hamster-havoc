// Light pass: sun or moon, point lights and shadows on backdrop, ground and characters.
// Soft things (shadows, contact shade, lamp light on the walls) are worked out in a small picture first.
import { COMMON, TERRAIN, MAX_LIGHTS } from './gl.js';
import { lamps } from './lamps.js';

/** The characters' and props' alpha, made smaller and softer. */
const SHRINK = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uStep; uniform bool uSolid;
float a(vec2 d) { vec4 s = texture(uSrc, vUv + d * uStep); return uSolid ? smoothstep(0.35, 0.9, s.a) : s.r; }
void main() { o = vec4(0.25 * (a(vec2(-1)) + a(vec2(1)) + a(vec2(-1, 1)) + a(vec2(1, -1)))); }`;

const POINT = `
/** How much of point light i reaches w, without looking at the ground. */
float falloff(int i, vec2 w) { vec2 d = uLightPos[i].xy - w; float k = max(0.0, 1.0 - dot(d, d) / (uLightPos[i].w * uLightPos[i].w)); return k * k; }`;

const SHADE = `${COMMON}${TERRAIN}${POINT}
in vec2 vUv;
layout(location = 0) out vec4 oShade; // sun on the backdrop, sun at the ground and characters, dark along edges, shadow of characters
layout(location = 1) out vec4 oLamps; // point light on the backdrop
uniform sampler2D uSoft, uBack;
/** Walks towards the sun. With open false, ground around the start does not count until the air is reached. */
float sunSeen(vec2 p, bool open) {
  vec2 dir = normalize(uSun.xy + vec2(0, -1e-4)); float t = open ? 0.0 : 5.0, seen = 1.0;
  int steps = uTime.w > 2.5 ? 15 : uTime.w > 1.5 ? 10 : 6; float least = uTime.w > 2.5 ? 10.0 : uTime.w > 1.5 ? 14.0 : 30.0;
  for (int i = 0; i < 15; i++) {
    if (i >= steps) break;
    float air = -groundDist(p + dir * t); open = open || air > 1.0;
    if (open) seen = min(seen, mix(clamp((air + 5.0) / (8.0 + t * 0.2), 0.0, 1.0), 1.0, smoothstep(170.0, 360.0, t)));
    t += clamp(air, least, 48.0);
    if (seen <= 0.0 || t > 360.0) break;
  }
  return seen;
}
float soft(vec2 w) { return texture(uSoft, screen(w)).r; }
void main() {
  vec2 w = world(vUv);
  vec2 away = uSun.xy / max(uSun.z, 0.3);
  float air = -groundDist(w);
  float front = 1.0, back = 1.0, shadow = 0.0;
  // Deep inside the ground nothing here is ever looked at.
  if (air > -10.0) {
    if (air < 34.0 || texture(uSoft, vUv).r > 0.0) front = sunSeen(w, false);
    if (texture(uBack, vUv).a > 0.0) {
      // The backdrop lies behind the ground, so its shadows fall a little away from the sun.
      back = sunSeen(w + away * 30.0, true);
      vec2 p = w + away * 17.0;
      shadow = 0.34 * soft(p) + 0.17 * (soft(p + vec2(6, 2)) + soft(p - vec2(6, 2)) + soft(p + vec2(-2, 6)) + soft(p - vec2(-2, 6)));
    }
  }
  float edge = 1.0 - smoothstep(-6.0, 30.0, air + 5.0 * clamp(uSun.y, -1.0, 0.0));
  oShade = vec4(back, front, edge * edge, shadow);
  vec3 sum = vec3(0);
  int count = int(uLights.x);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= count) break;
    float k = falloff(i, w); if (k <= 0.0) continue;
    // The ground blocks the stronger lights.
    if (uTime.w > 2.5 && k * uLightCol[i].w * uLightPos[i].w > 24.0) {
      vec2 d = uLightPos[i].xy - w; float seen = 1.0; 
      for (int j = 0; j < 7; j++) seen = min(seen, clamp(0.75 - groundDist(w + d * ((float(j) + 0.6) / 8.5)) / 16.0, 0.0, 1.0));
      k *= mix(0.12, 1.0, seen);
    }
    sum += uLightCol[i].rgb * uLightCol[i].w * k;
  }
  oLamps = vec4(sum, 1);
}`;

const FRAG = `${COMMON}${TERRAIN}${POINT}
in vec2 vUv; out vec4 o;
uniform sampler2D uBack, uAlbedo, uNormal, uGlow, uObjects, uSoft, uShade, uLamps;
float soft(vec2 w) { return texture(uSoft, screen(w)).r; }
void main() {
  vec2 w = world(vUv);
  vec4 b = texture(uBack, vUv); vec3 col = toLinear(b.rgb);
  vec4 sh = texture(uShade, vUv);
  vec4 a = texture(uAlbedo, vUv); vec4 s = texture(uObjects, vUv);
  vec3 skyHue = uSkyAmb.rgb / max(max(uSkyAmb.r, uSkyAmb.g), max(uSkyAmb.b, 0.001));
  int count = int(uLights.x);
  vec3 sun = uSunCol.rgb * uSun.w * 0.55;
  if (a.a < 0.999 && s.a < 0.999) {
    // Backdrop: only painted walls and props take shadows, open sky never does.
    float dark = 1.0 - (1.0 - (1.0 - sh.r) * 0.75) * (1.0 - sh.b * 0.38) * (1.0 - sh.a * 0.6);
    col *= mix(vec3(1), mix(vec3(1), skyHue, 0.45) * (1.0 - uSunCol.w * 0.72), dark * b.a);
    vec3 p = texture(uLamps, vUv).rgb;
    col += p * (col * 1.9 + 0.025) * mix(0.12, 1.0, b.a);
  }
  if (a.a > 0.0) {
    vec4 q = texture(uNormal, vUv); vec4 e = texture(uGlow, vUv);
    vec3 n = vec3(q.xy * 2.0 - 1.0, 0); n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy))); n = normalize(n);
    float rough = clamp(q.z, 0.08, 1.0), metal = q.w;
    vec3 alb = a.rgb * a.rgb, f0 = mix(vec3(0.04), alb, metal), diff = alb * (1.0 - 0.6 * metal);
    float d = groundDist(w);
    float seen = mix(sh.g, 1.0, smoothstep(8.0, 30.0, d));
    float a2 = rough * rough * rough * rough, nv = n.z;
    // Sun or moon.
    vec3 l = normalize(uSun.xyz), h = normalize(l + vec3(0, 0, 1));
    float nl = max(dot(n, l), 0.0), nh = max(dot(n, h), 0.0), t = nh * nh * (a2 - 1.0) + 1.0;
    float vis = 0.5 / max(nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2), 1e-4);
    vec3 f = f0 + (1.0 - f0) * pow(1.0 - max(h.z, 0.0), 5.0);
    vec3 lit = sun * mix(1.0, seen, uSunCol.w) * nl * (diff + min(a2 / (t * t) * vis, 8.0) * f);
    // Sky above, ground below, and their reflection.
    lit += mix(uGroundAmb.rgb, uSkyAmb.rgb, 0.5 - 0.5 * n.y) * diff * e.a;
    vec3 r = reflect(vec3(0, 0, -1), n);
    vec3 env = mix(uGroundAmb.rgb, uSkyAmb.rgb * 1.5, smoothstep(-0.45, 0.55, -r.y + rough * 0.1));
    vec3 fe = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
    lit += env * fe * (1.0 - rough * 0.65) * e.a;
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= count) break;
      float k = falloff(i, w); if (k <= 0.0) continue;
      vec3 pl = normalize(vec3(uLightPos[i].xy - w, uLightPos[i].z)), ph = normalize(pl + vec3(0, 0, 1));
      float pnl = dot(n, pl), pnh = max(dot(n, ph), 0.0), pt = pnh * pnh * (a2 - 1.0) + 1.0;
      lit += uLightCol[i].rgb * uLightCol[i].w * k * (diff * max(pnl * 0.7 + 0.3, 0.0) + f0 * min(a2 / (pt * pt), 12.0) * 0.25 * max(pnl, 0.0));
    }
    // Darker deep inside, and where somebody stands on it.
    lit *= 1.0 - 0.24 * smoothstep(12.0, 60.0, d);
    lit *= 1.0 - 0.5 * soft(w + vec2(0, -9)) * (1.0 - smoothstep(3.0, 16.0, d));
    col = mix(col, lit + e.rgb * e.rgb * 4.0, a.a);
  }
  if (s.a > 0.0) {
    vec3 c = toLinear(s.rgb / s.a);
    // A soft rounded shape from the blurred outline.
    float r = max(5.0 * uMap.w, 2.0);
    vec2 dx = vec2(r * uRes.z, 0), dy = vec2(0, r * uRes.w);
    float here = texture(uSoft, vUv).r;
    vec2 g = vec2(texture(uSoft, vUv - dx).r - texture(uSoft, vUv + dx).r, texture(uSoft, vUv + dy).r - texture(uSoft, vUv - dy).r); // points outwards, y down
    vec3 n = normalize(vec3(g * 1.3, 1.0));
    vec2 toSun = normalize(uSun.xy + vec2(0, -1e-4));
    vec3 flatLight = (uGroundAmb.rgb + uSkyAmb.rgb) * 0.5 + sun * max(normalize(uSun.xyz).z, 0.0);
    float y = max(luma(flatLight), 0.01);
    vec3 k = mix(vec3(1), flatLight / y, 0.3) * clamp(y, 0.82, 1.03);
    k *= (1.0 + 0.34 * dot(n.xy, toSun) - 0.12 * (1.0 - n.z)) * (1.0 - 0.3 * uSunCol.w * (1.0 - sh.g));
    vec3 lit = c * clamp(k, 0.68, 1.25);
    // Rim of light on the side of the sun.
    float rim = smoothstep(0.0, 0.7, dot(g, toSun)) * (1.0 - smoothstep(0.45, 0.95, here));
    lit += rim * (c * 0.7 + 0.12) * min(sun, vec3(1.2)) * (0.3 + 0.5 * sh.g);
    vec3 p = vec3(0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= count) break;
      float fk = falloff(i, w); if (fk <= 0.0) continue;
      vec3 pl = normalize(vec3(uLightPos[i].xy - w, uLightPos[i].z));
      p += uLightCol[i].rgb * uLightCol[i].w * fk * (0.35 + 0.65 * max(dot(n, pl), 0.0));
    }
    lit += p * (c * 0.8 + 0.02);
    col = mix(col, lit, s.a);
  }
  o = vec4(col, 1);
}`;

export class Lighting {
  constructor(R) { this.R = R; this.shrink = R.kit.program(SHRINK); this.shade = R.kit.program(SHADE); this.p = R.kit.program(FRAG); }
  setMap() {}
  resize(R) {
    const { kit } = R; for (const t of [this.half, this.soft, this.small]) kit.free(t);
    const k = R.quality > 2 ? 2 : R.quality > 1 ? 3 : 4;
    this.half = kit.target(R.w / 2, R.h / 2, ['r8']); this.soft = kit.target(R.w / 4, R.h / 4, ['r8']);
    this.small = kit.target(R.w / k, R.h / k, ['rgba8', 'hdr']);
  }
  /** Adds the map's own lamps, torches and crystals with R.light(...). Runs before anything is drawn. */
  lights(R, view) { lamps(R, view); }
  render(R, dst) {
    const { kit } = R; const { gl } = kit;
    kit.begin(this.shrink, this.half); kit.bind(this.shrink, 'uSrc', R.objects); gl.uniform2f(this.shrink.u.uStep, R.data[6], R.data[7]); gl.uniform1i(this.shrink.u.uSolid, 1); kit.fill();
    kit.begin(this.shrink, this.soft); kit.bind(this.shrink, 'uSrc', this.half.tex[0]); gl.uniform2f(this.shrink.u.uStep, 1 / this.half.w, 1 / this.half.h); gl.uniform1i(this.shrink.u.uSolid, 0); kit.fill();
    kit.begin(this.shade, this.small); R.useTerrain(this.shade); kit.bind(this.shade, 'uSoft', this.soft.tex[0]); kit.bind(this.shade, 'uBack', R.back.tex[0]); kit.fill();
    kit.begin(this.p, dst); R.useTerrain(this.p);
    const inputs = { uBack: R.back.tex[0], uAlbedo: R.g.tex[0], uNormal: R.g.tex[1], uGlow: R.g.tex[2], uObjects: R.objects, uSoft: this.soft.tex[0], uShade: this.small.tex[0], uLamps: this.small.tex[1] };
    for (const name in inputs) kit.bind(this.p, name, inputs[name]);
    kit.fill();
  }
}
