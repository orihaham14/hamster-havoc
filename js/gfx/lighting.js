// Light pass: sun or moon, point lights and shadows on backdrop, ground and characters.
// Soft things (shadows, contact shade, lamp light on the walls) are worked out in a small picture first.
import { COMMON, TERRAIN, MAX_LIGHTS } from './gl.js';
import { ECHO } from './echo.js';
import { lamps } from './lamps.js';

/** The characters' and props' alpha, made smaller and softer. */
const SHRINK = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uStep; uniform bool uSolid;
float a(vec2 d) { vec4 s = texture(uSrc, vUv + d * uStep); return uSolid ? smoothstep(0.35, 0.9, s.a) : s.r; }
void main() { o = vec4(0.25 * (a(vec2(-1)) + a(vec2(1)) + a(vec2(-1, 1)) + a(vec2(1, -1)))); }`;

/** One direction of a wide blur, about as wide as a hamster. Its slopes are those of a round body. */
const WIDE = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec2 uStep;
void main() { float s = texture(uSrc, vUv).r * 0.2, w = 0.2; for (int i = 1; i < 5; i++) { float k = 0.2 * exp(-float(i * i) * 0.14); s += k * (texture(uSrc, vUv + uStep * float(i)).r + texture(uSrc, vUv - uStep * float(i)).r); w += 2.0 * k; } o = vec4(s / w); }`;

const POINT = `
/** How much of point light i reaches w, without looking at the ground. */
float falloff(int i, vec2 w) { vec2 d = uLightPos[i].xy - w; float k = max(0.0, 1.0 - dot(d, d) / (uLightPos[i].w * uLightPos[i].w)); return k * k; }`;

const SHADE = `${COMMON}${TERRAIN}${POINT}
in vec2 vUv;
layout(location = 0) out vec4 oShade; // sun on the backdrop, sun at the ground and characters, dark along edges, shadow of characters
layout(location = 1) out vec4 oLamps; // point light on the backdrop
layout(location = 2) out vec4 oSeen;  // how much of the point light gets past the ground
uniform sampler2D uSoft, uBack;
/** Walks towards the sun. With open false, ground around the start does not count until the air is reached. */
float sunSeen(vec2 p, bool open) {
  vec2 dir = normalize(uSun.xy + vec2(0, -1e-4)); float t = open ? 0.0 : 5.0, seen = 1.0;
  int steps = uTime.w > 2.5 ? 20 : uTime.w > 1.5 ? 10 : 6; float least = uTime.w > 2.5 ? 6.0 : uTime.w > 1.5 ? 14.0 : 30.0;
  for (int i = 0; i < 20; i++) {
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
  vec2 far = deep(w, 1.0); float air = -groundDist(w), gap = -groundDist(far);
  float front = 1.0, back = 1.0, shadow = 0.0;
  // Deep inside the ground nothing here is ever looked at.
  if (air > -10.0) {
    if (air < 60.0 || texture(uSoft, vUv).r > 0.0) front = sunSeen(w, false);
    if (texture(uBack, vUv).a > 0.0) {
      // The backdrop lies behind the ground, so its shadows fall a little away from the sun.
      back = sunSeen(far + away * 30.0, true);
      vec2 p = w + away * 17.0;
      shadow = 0.34 * soft(p) + 0.17 * (soft(p + vec2(6, 2)) + soft(p - vec2(6, 2)) + soft(p + vec2(-2, 6)) + soft(p - vec2(-2, 6)));
    }
  }
  float edge = 1.0 - smoothstep(-6.0, 30.0, gap + 5.0 * clamp(uSun.y, -1.0, 0.0));
  oShade = vec4(back, front, edge * edge, shadow);
  vec3 sum = vec3(0); float all = 0.0, got = 0.0;
  // Just inside the ground, look from its skin.
  vec2 q = w; if (air < 3.0 && uTime.w > 1.5) { vec2 g = vec2(groundDist(w + vec2(4, 0)) - groundDist(w - vec2(4, 0)), groundDist(w + vec2(0, 4)) - groundDist(w - vec2(0, 4))); q -= g / max(length(g), 0.5) * min(4.0 - air, 24.0); }
  int looks = uTime.w > 2.5 ? 12 : 6;
  int count = int(uLights.x);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= count) break;
    float k = falloff(i, w); if (k <= 0.0) continue;
    // The ground blocks the stronger lights.
    float full = k * uLightCol[i].w; all += full;
    if (uTime.w > 1.5 && full * uLightPos[i].w > 6.0) {
      vec2 d = uLightPos[i].xy - q; float seen = 1.0, far = length(d);
      for (int j = 0; j < 12; j++) { if (j >= looks) break; float u = (float(j) + 0.5) / (float(looks) + 1.5); seen = min(seen, clamp(0.55 - groundDist(q + d * u) / (3.0 + far * u * 0.09), 0.0, 1.0)); }
      k *= mix(0.05, 1.0, seen);
    }
    got += k * uLightCol[i].w;
    sum += uLightCol[i].rgb * uLightCol[i].w * k;
  }
  oLamps = vec4(sum, 1); oSeen = vec4(all > 0.0 ? got / all : 1.0);
}`;

const FRAG = `${COMMON}${TERRAIN}${POINT}${ECHO}
in vec2 vUv; out vec4 o;
uniform sampler2D uBack, uAlbedo, uNormal, uGlow, uObjects, uSoft, uShade, uLamps, uSeen, uRound; uniform vec4 uDisc; uniform vec3 uDiscCol; // the sun in the picture: uv, 1 if there is one
float soft(vec2 w) { return texture(uSoft, screen(w)).r; }
void main() {
  vec2 w = world(vUv);
  vec4 b = texture(uBack, vUv); vec3 col = toLinear(b.rgb);
  vec4 sh = texture(uShade, vUv);
  vec4 a = texture(uAlbedo, vUv); vec4 s = texture(uObjects, vUv);
  vec3 skyHue = uSkyAmb.rgb / max(max(uSkyAmb.r, uSkyAmb.g), max(uSkyAmb.b, 0.001));
  int count = int(uLights.x);
  vec3 sun = uSunCol.rgb * uSun.w * 0.8; float reach = texture(uSeen, vUv).r;
  if (a.a < 0.999 && s.a < 0.999) {
    // Backdrop: only painted walls and props take shadows, open sky never does.
    float dark = 1.0 - (1.0 - (1.0 - sh.r) * 0.9) * (1.0 - sh.b * 0.55) * (1.0 - sh.a * 0.7);
    vec3 warm = uSunCol.rgb / max(luma(uSunCol.rgb), 0.05);
    vec3 paint = col; col *= mix(mix(vec3(1), warm, 0.35) * 1.22, mix(vec3(1), skyHue, 0.45) * (1.0 - uSunCol.w * 0.85), dark);
    if (uTime.w > 1.5) col += paint * echo(w + vec2(0, 26), 4.6) * 0.42; // light thrown back by ground, water and fire
    col = mix(paint, col, b.a);
    if (uDisc.z > 0.5) { // the sun is far brighter than paper white
      vec2 q = (vUv - uDisc.xy) * vec2(uRes.x * uRes.w, 1.0) / uDisc.w; float r = length(q);
      col += uDiscCol * (smoothstep(0.052, 0.036, r) * 1.6 + exp(-r * 11.0) * 0.32 + exp(-r * 3.0) * 0.07) * (1.0 - b.a) * (0.3 + 0.7 * luma(paint));
    }
    vec3 p = texture(uLamps, vUv).rgb; p /= 1.0 + 0.55 * luma(p);
    col += p * (col * 2.7 + 0.03) * mix(0.12, 1.0, b.a);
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
    lit += mix(uGroundAmb.rgb, uSkyAmb.rgb, 0.5 - 0.5 * n.y) * diff * e.a * (uTime.w > 1.5 ? mix(0.4, 0.72, sh.b * 0.4 + 0.6 * seen) : mix(0.65, 1.0, seen));
    if (uTime.w > 1.5) lit += (echo(w + n.xy * 46.0, 4.0) * 0.6 + echo(w + n.xy * 110.0, 5.4) * 0.4) * diff * e.a * 0.75;
    vec3 r = reflect(vec3(0, 0, -1), n);
    vec3 env = mix(uGroundAmb.rgb, uSkyAmb.rgb * 1.5, smoothstep(-0.45, 0.55, -r.y + rough * 0.1));
    vec3 fe = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
    if (uTime.w > 1.5) { // smooth things show the scene in front of them, not just an even sky
      vec3 near = echo(w + vec2(n.x * 150.0, n.y * 120.0 - 14.0), 0.6 + rough * 5.0); env = mix(env, near * 1.5, 0.8 * (1.0 - rough * 0.5)); fe *= 1.0 + 1.3 * (1.0 - rough);
    }
    lit += env * fe * (1.0 - rough * 0.55) * e.a;
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= count) break;
      float k = falloff(i, w) * reach * 1.35; if (k <= 0.0) continue;
      vec3 pl = normalize(vec3(uLightPos[i].xy - w, uLightPos[i].z)), ph = normalize(pl + vec3(0, 0, 1));
      float pnl = dot(n, pl), pnh = max(dot(n, ph), 0.0), pt = pnh * pnh * (a2 - 1.0) + 1.0;
      lit += uLightCol[i].rgb * uLightCol[i].w * k * (diff * max(pnl * 0.7 + 0.3, 0.0) + f0 * min(a2 / (pt * pt), 16.0) * 0.5 * max(pnl, 0.0));
    }
    // Darker deep inside, and where somebody stands on it.
    lit *= 1.0 - 0.24 * smoothstep(12.0, 60.0, d);
    lit *= 1.0 - 0.5 * soft(w + vec2(0, -9)) * (1.0 - smoothstep(3.0, 16.0, d));
    // On the floor behind them, their shadow falls away from the sun.
    if (d < 0.0) { float x = sign(uSun.x); lit *= 1.0 - 0.62 * max(soft(w + vec2(x * 6.0, -2.0)), max(0.85 * soft(w + vec2(x * 13.0, -4.0)), 0.6 * soft(w + vec2(x * 21.0, -7.0)))); }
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
    // The whole body as one round thing: bright towards the sun, dark on the far side and below.
    vec2 ex = vec2(6.0 * uMap.w * uRes.z, 0), ey = vec2(0, 6.0 * uMap.w * uRes.w);
    vec2 g2 = vec2(texture(uRound, vUv - ex).r - texture(uRound, vUv + ex).r, texture(uRound, vUv + ey).r - texture(uRound, vUv - ey).r) * 1.5;
    vec3 body = vec3(g2 / max(1.0, length(g2) / 0.95), 0); body.z = sqrt(1.0 - dot(body.xy, body.xy));
    float form = dot(body, normalize(vec3(toSun * vec2(0.62, 0.7), 0.6)));
    k *= mix(0.3, 1.32, smoothstep(-0.6, 0.95, form)) * (1.0 - 0.3 * max(body.y, 0.0)) * (1.0 + 0.2 * dot(n.xy, toSun)) * (1.0 - 0.36 * uSunCol.w * (1.0 - sh.g));
    vec3 lit = c * clamp(k, 0.34, 1.5);
    lit += (c * 0.5 + 0.1) * min(sun, vec3(1.4)) * pow(max(form, 0.0), 12.0) * 0.26 * (0.4 + 0.6 * sh.g); // soft sheen
    if (uTime.w > 1.5) lit += c * echo(w + body.xy * 46.0 + vec2(0, 14), 3.8) * 0.3;
    // Rim of light on the side of the sun.
    float rim = smoothstep(0.0, 0.7, dot(g, toSun)) * (1.0 - smoothstep(0.45, 0.95, here));
    lit += rim * (c * 0.7 + 0.12) * min(sun, vec3(1.6)) * (0.2 + 0.85 * sh.g);
    vec3 p = vec3(0);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= count) break;
      float fk = falloff(i, w) * max(reach, 0.12) * 1.25; if (fk <= 0.0) continue;
      vec3 pl = normalize(vec3(uLightPos[i].xy - w, uLightPos[i].z));
      p += uLightCol[i].rgb * uLightCol[i].w * fk * (0.25 + 0.75 * max(dot(normalize(n + body), pl), 0.0));
    }
    p /= 1.0 + 0.9 * luma(p); lit += p * (c * 0.75 + 0.02); // never so much that a hamster loses its colours
    col = mix(col, lit, s.a);
  }
  o = vec4(col, 1);
}`;

export class Lighting {
  constructor(R) { this.R = R; this.shrink = R.kit.program(SHRINK); this.wide = R.kit.program(WIDE); this.shade = R.kit.program(SHADE); this.p = R.kit.program(FRAG); }
  setMap() {}
  resize(R) {
    const { kit } = R; for (const t of [this.half, this.soft, this.small, this.round, this.pass]) kit.free(t);
    const k = R.quality > 2 ? 2 : R.quality > 1 ? 3 : 4;
    this.half = kit.target(R.w / 2, R.h / 2, ['r8']); this.soft = kit.target(R.w / 4, R.h / 4, ['r8']); this.round = kit.target(R.w / 4, R.h / 4, ['r8']); this.pass = kit.target(R.w / 4, R.h / 4, ['r8']);
    this.small = kit.target(R.w / k, R.h / k, ['rgba8', 'hdr', 'r8']);
  }
  /** Adds the map's own lamps, torches and crystals with R.light(...). Runs before anything is drawn. */
  lights(R, view) { lamps(R, view); }
  render(R, dst) {
    const { kit } = R; const { gl } = kit;
    kit.begin(this.shrink, this.half); kit.bind(this.shrink, 'uSrc', R.objects); gl.uniform2f(this.shrink.u.uStep, R.data[6], R.data[7]); gl.uniform1i(this.shrink.u.uSolid, 1); kit.fill();
    kit.begin(this.shrink, this.soft); kit.bind(this.shrink, 'uSrc', this.half.tex[0]); gl.uniform2f(this.shrink.u.uStep, 1 / this.half.w, 1 / this.half.h); gl.uniform1i(this.shrink.u.uSolid, 0); kit.fill();
    const far = 3.4 * R.data[11]; // world units between two readings, in pixels
    for (const [src, to, x, y] of [[this.soft, this.pass, far / R.w, 0], [this.pass, this.round, 0, far / R.h]]) { kit.begin(this.wide, to); kit.bind(this.wide, 'uSrc', src.tex[0]); gl.uniform2f(this.wide.u.uStep, x, y); kit.fill(); }
    kit.begin(this.shade, this.small); R.useTerrain(this.shade); kit.bind(this.shade, 'uSoft', this.soft.tex[0]); kit.bind(this.shade, 'uBack', R.back.tex[0]); kit.fill();
    kit.begin(this.p, dst); R.useTerrain(this.p);
    const inputs = { uBack: R.back.tex[0], uAlbedo: R.g.tex[0], uNormal: R.g.tex[1], uGlow: R.g.tex[2], uObjects: R.objects, uSoft: this.soft.tex[0], uShade: this.small.tex[0], uLamps: this.small.tex[1], uSeen: this.small.tex[2], uRound: this.round.tex[0] };
    for (const name in inputs) kit.bind(this.p, name, inputs[name]);
    R.echo.use(R, this.p); const d = R.scenery.disc; gl.uniform4f(this.p.u.uDisc, ...d.at); gl.uniform3fv(this.p.u.uDiscCol, d.col);
    kit.fill();
  }
}
