// Ground pass: turns the painted ground into surfaces that light can play on.
import { COMMON, TERRAIN } from './gl.js';
import { lin } from './renderer.js';
import { makeSurfaces, SIZE, SNOW } from './surfaces.js';
import { table, ground, SCALE } from './matmap.js';

const FRAG = `${COMMON}${TERRAIN}
in vec2 vUv;
layout(location = 0) out vec4 oAlbedo;  // linear colour stored as its square root, how solid (0..1)
layout(location = 1) out vec4 oNormal;  // normal.xy * 0.5 + 0.5, roughness, metal
layout(location = 2) out vec4 oGlow;    // light it gives off (linear, square root of a quarter of it), ambient occlusion
uniform sampler2DArray uAlb, uBump;     // see surfaces.js
uniform sampler2D uTable;               // see matmap.js
uniform vec4 uTop, uTop2;               // top layer colour, thickness; its shade colour, surface
uniform vec4 uDeep;                     // rock surface, depth it starts at, its scale, stones
uniform vec4 uWall;                     // back wall colour, roughness of the top layer
uniform vec4 uWar;                      // lost colour, mud on floors, puddles, how much is worn
uniform vec3 uMud;
uniform vec3 uFeel;                     // damp edges, rain, fresh snow

/** One surface at a spot. The coarse second reading hides the tiling. */
void surface(vec2 w, float layer, float scale, bool two, out vec4 a, out vec4 b) {
  float lod = max(0.0, log2(${SIZE}.0 / (scale * uMap.w))); vec3 u = vec3(w / scale, layer);
  a = textureLod(uAlb, u, lod); b = textureLod(uBump, u, lod);
  if (!two) return;
  vec3 v = vec3(w / (scale * 3.3) + vec2(0.37, 0.61), layer); vec4 c = textureLod(uAlb, v, max(0.0, lod - 1.7));
  a.rg += (c.rg - 0.5) * 0.65; a.a = mix(a.a, c.a, 0.3);
}
float lumaAt(vec2 w, float otherwise) { vec4 p = textureLod(uPaint, w / uMap.xy, 0.0); return p.a > 0.9 ? luma(p.rgb) : otherwise; }
/** The wall behind dug-out ground: dark, flat and shaded near the rim, so nobody takes it for a floor. */
void backWall(vec2 w, float d, bool two, out vec3 col, out vec2 n, out float ao) {
  vec4 a, b; surface(w * 0.9 + vec2(61, 17), uDeep.x, uDeep.z * 1.15, two, a, b);
  float rim = smoothstep(-22.0, 0.0, d);
  col = uWall.rgb * clamp(1.0 + (a.r - 0.5) * 1.3, 0.4, 1.6) * (1.0 - rim * 0.55);
  n = (b.xy * 2.0 - 1.0) * 0.55; ao = b.a * (0.85 - rim * 0.45);
}

/** The smallest details: grain, scratches and pores, seen when the camera is close. Changes colour and bump. */
void micro(vec2 w, float layer, float scale, float rock, inout vec3 col, inout vec2 bump, inout float ao) {
  float k = smoothstep(0.7, 1.5, uMap.w); if (k <= 0.0) return; vec4 a, b; surface(w.yx * vec2(1, -1) + 37.0, layer, scale * (rock > 0.5 ? 0.36 : 0.29), false, a, b);
  col *= 1.0 + (a.r - 0.5) * 0.75 * k; bump += (b.xy * 2.0 - 1.0) * 0.45 * k; ao *= mix(1.0, b.a, 0.6 * k);
}
/** A thin line: 1 in the middle, 0 at wide from it. */
float line(float d, float wide) { float px = 0.7 / uMap.w; return smoothstep(wide + px, max(wide - px, 0.0), abs(d)); }
/** Boards, slabs or worn plates on a floor: x along the floor, z from its front to its back (0..78). */
void floorWork(vec2 q, float layer, inout vec3 col, inout vec2 bump, inout float rough) {
  if (layer == 2.0 || layer == 3.0) { // boards with gaps and nails
    float c = floor(q.x / 23.0), u = q.x - c * 23.0, h = hash(vec2(c, 4.0)); col *= 0.8 + 0.42 * h; float gap = line(u - 0.6, 0.9); col *= 1.0 - 0.8 * gap; bump.x += (line(u - 2.4, 1.0) - line(u - 21.5, 1.0)) * 0.7;
    vec2 e = vec2(abs(u - 11.8) - 6.5, abs(q.y - 39.0) - 31.0) * vec2(1.0, 0.4); float nail = smoothstep(1.4, 0.8, length(e)); col = mix(col, vec3(0.05, 0.045, 0.04), nail * 0.85); if (h > 0.72) col *= 1.0 - 0.5 * line(u - 7.0 - 6.0 * noise(vec2(q.y * 0.08, c)), 0.35); // a split board
  } else if (layer == 1.0 || layer == 6.0 || layer == 4.0 || layer == 5.0 || layer == 9.0) { // slabs or plates
    float wide = layer == 6.0 ? 15.0 : layer == 1.0 ? 38.0 : 54.0, row = floor(q.y / 26.0), x = q.x + (layer == 6.0 || layer == 1.0 ? row * wide * 0.5 : 0.0), c = floor(x / wide), u = x - c * wide, h = hash(vec2(c, row + 9.0));
    float gap = max(line(u - 0.5, 0.7), layer == 6.0 || layer == 1.0 ? line(q.y - row * 26.0 - 1.0, 1.8) : 0.0); col *= (0.88 + 0.24 * h) * (1.0 - 0.62 * gap); rough = mix(rough, 0.9, gap);
    float crack = line(noise(q * vec2(0.09, 0.05) + c * 3.0) - 0.5, 0.012) * step(0.55, h); col *= 1.0 - 0.55 * crack;
  }
}
/** Grass and weeds that stand on the front edge of soil. */
float blades(vec2 w, float d, out vec3 col) {
  col = vec3(0); if (d < -11.0 || uTop2.w != 13.0) return 0.0; vec2 foot = w + vec2(0, 1.5 - d); if (groundId(foot) != 1u) return 0.0; vec4 g = ground(foot + vec2(0, 1)); if (g.y > 8.0 || g.w - g.y > 6.0 || g.z > 0.2) return 0.0;
  float a = 0.0; float clump = smoothstep(0.4, 0.75, noise(vec2(w.x * 0.045, 8.0))) * 0.8 + 0.2;
  for (int i = 0; i < 3; i++) { float s = 2.3 + float(i) * 0.9, c = floor(w.x / s), h = hash(vec2(c, float(i) * 5.0 + 1.0)), tall = (2.5 + 8.0 * h * h) * clump, y = -d / tall; if (y > 1.0) continue;
    float bend = (hash(vec2(c, float(i) + 20.0)) - 0.5) * 3.5 + uTime.z * 1.6 + sin(uTime.x * 1.7 + c * 0.7) * 0.35, x = w.x - (c + 0.5) * s - bend * y * y, k = line(x, 0.62 * (1.0 - y)); if (k > a) { a = k; col = mix(uTop2.rgb * 0.7, uTop.rgb * (0.9 + 0.5 * h), y); } }
  return a;
}
/** The sides of the ground that run away from the player: tops of floors below the eye, undersides above it, walls left and right. Returns how solid. */
float flank(vec2 w, bool two, out vec3 col, out vec2 n, out float rough, out float metal, out float ao, out vec3 light) {
  vec2 v = w - uLights.yz; float len = max(length(v), 0.01), far = len * uLights.w / (1.0 - uLights.w); v /= len;
  float t = 0.0, d = groundDist(w); if (-d > far + 1.0) return 0.0;
  int steps = uTime.w > 2.5 ? 18 : two ? 12 : 8; float least = max(0.8, far / float(steps));
  for (int i = 0; i < 18; i++) { if (i >= steps || t >= far || d > 0.3) break; t = min(far, t + clamp(-d, least, 64.0)); d = groundDist(w + v * t); }
  float solid = smoothstep(-0.9, 0.3, d); if (solid <= 0.0) return 0.0;
  if (d > 0.3) t = max(0.0, t - d);
  vec2 q = w + v * t; vec2 g = vec2(groundDist(q + vec2(4, 0)) - groundDist(q - vec2(4, 0)), groundDist(q + vec2(0, 4)) - groundDist(q - vec2(0, 4)));
  n = -g / max(length(g), 0.01); float s = t / max(far, 0.01), z = s * 78.0;
  uint id = groundId(q - n * 3.0); if (id == 0u) id = groundId(q - n * 1.5); if (id == 0u) id = groundId(q + v * 2.0);
  int k = int(min(id, 31u)); vec4 m = texelFetch(uTable, ivec2(k, 0), 0), glow = texelFetch(uTable, ivec2(k, 1), 0);
  float layer = floor(m.x * 255.0 + 0.5), scale = m.w * 1020.0; rough = m.y; metal = m.z; if (id == 0u) { layer = 5.0; rough = 0.6; metal = 0.0; scale = 120.0; glow.a = 0.0; }
  vec4 p = textureLod(uPaint, (q - n * 5.0) / uMap.xy, 1.0); if (p.a < 0.6) p = textureLod(uPaint, (q - n * 2.0) / uMap.xy, 0.0);
  col = toLinear(clamp(p.rgb / max(p.a, 0.05), 0.0, 1.0)); vec4 gr = ground(q - n * 2.0); bool soil = id == 1u; float up = smoothstep(0.35, 0.75, -n.y);
  if (glow.a < 0.02) col = mix(col, luma(col) * vec3(1.05, 0.98, 0.88), uWar.x * (soil ? 0.75 : 1.0));
  // Two flat pictures, one for tops and undersides and one for walls.
  vec4 a, b; float side = smoothstep(0.35, 0.65, abs(n.x)); surface(side > 0.5 ? vec2(z, q.y) : vec2(q.x, z), layer, scale, two, a, b); vec2 bump = b.xy * 2.0 - 1.0; ao = b.a;
  col *= max(0.0, 1.0 + (a.r - 0.5)) * (1.0 + (a.g - 0.5) * vec3(0.3, 0.02, -0.28)); rough = clamp(rough + (b.z - 0.5) * 0.5, 0.05, 1.0);
  if (two) { micro(side > 0.5 ? vec2(z, q.y) : vec2(q.x, z), layer, scale, 0.0, col, bump, ao); if (up > 0.5 && !soil && glow.a < 0.02) floorWork(vec2(q.x, z), layer, col, bump, rough); }
  float lump = noise(vec2(q.x * 0.05, z * 0.09)), fresh = smoothstep(5.0, 22.0, gr.w - gr.y);
  if (soil && up > 0.0) { // what grows on it, and the mud that is trodden into it
    vec4 ta, tb; surface(vec2(q.x, z), uTop2.w, uTop2.w > 12.5 ? 70.0 : 120.0, two, ta, tb); vec3 tc = mix(uTop.rgb, uTop2.rgb, clamp((0.65 - ta.r) * 1.4, 0.0, 1.0)) * (1.0 + (ta.r - 0.5) * 0.75);
    col = mix(col, tc, up * (1.0 - fresh)); bump = mix(bump, tb.xy * 2.0 - 1.0, up); }
  float mud = up * uWar.y * smoothstep(0.35, 0.62, lump + (a.a - 0.5) * 0.3) * (soil ? 1.0 : 0.55) * step(glow.a, 0.02);
  if (mud > 0.0) { col = mix(col, uMud * (0.6 + a.r * 0.8), mud); rough = mix(rough, 0.42 - 0.2 * uFeel.y, mud); metal *= 1.0 - mud; }
  if (uFeel.y > 0.0) { float wet = uFeel.y * up; col *= 1.0 - 0.25 * wet; rough = mix(rough, 0.2, wet * smoothstep(0.4, 0.6, noise(vec2(q.x * 0.028, z * 0.05)))); }
  if (uWar.z > 0.0 && up > 0.6 && gr.z < 0.3) { // puddles; the same cells have the ones on the edge
    float cell = q.x / 118.0, c = floor(cell), h = hash(vec2(c, 17.0)), u = (fract(cell) - 0.5) / (0.3 + 0.19 * h), y = (z - 30.0) / 28.0;
    if (hash(vec2(c, 29.0)) < uWar.z * (soil ? 0.72 : 0.24) && glow.a < 0.02) { float pool = 1.0 - u * u - y * y + (noise(vec2(q.x * 0.09, z * 0.07)) - 0.5) * 0.5; col *= 1.0 - 0.4 * smoothstep(-0.4, 0.0, pool); pool = smoothstep(0.0, 0.06, pool) * smoothstep(0.9, 0.97, -n.y);
      col = mix(col, uMud * 0.13, pool); rough = mix(rough, 0.02, pool); metal *= 1.0 - pool; bump *= 1.0 - pool; }
  }
  if (uFeel.z > 0.0) col = mix(col, vec3(0.76, 0.83, 0.93), up * uFeel.z * smoothstep(0.2, 0.4, lump));
  col *= 1.0 - 0.8 * smoothstep(0.1, 0.9, gr.z); light = col * toLinear(glow.rgb) * glow.a * 1.2 * (1.0 - s);
  // Dark at the far end and in the crease, so the front edge, on which one stands, stays the clearest line.
  ao *= mix(0.92, 0.42, s); col *= mix(0.82, 0.6, s);
  n = n * 0.86 + bump * 0.3; n /= max(1.0, length(n) / 0.94);
  return solid;
}

float hotPaint(float g) { return step(0.02, g); }
void main() {
  vec2 w = world(vUv); if (w.y < uMap.y + 200.0) w.y = min(w.y, uMap.y - 2.0); // the ground goes on below the map
  vec2 uv = w / uMap.xy;
  oAlbedo = vec4(0); oNormal = vec4(0.5, 0.5, 1, 0); oGlow = vec4(0, 0, 0, 1);
  if (w.x < 0.0 || w.y < 0.0 || w.x > uMap.x || w.y > uMap.y) return;
  vec4 p = texture(uPaint, uv); vec4 gr = ground(w); float d = gr.x, depth = gr.y, burnt = gr.z, was = gr.w;
  bool two = uTime.w > 1.5;

  vec3 sc = vec3(0), sg = vec3(0); vec2 sn = vec2(0); float sr = 1.0, sm = 0.0, so = 1.0, flat_ = 0.0;
  if (p.a < 0.996) flat_ = flank(w, two, sc, sn, sr, sm, so, sg);
  if (p.a < 0.5 && two && d < 0.5) { vec3 gc; float ga = blades(w, d, gc); if (ga > 0.0) { sc = mix(sc, gc, ga / max(ga, flat_)); sn = mix(sn, vec2(0.2, -0.4), ga); sr = 0.8; so = mix(so, 0.95, ga); flat_ = max(flat_, ga); sm *= 1.0 - ga; } }
  // Craters in thick ground show a wall behind them. Thin things (also tall ones) leave nothing.
  float wall = 0.0;
  if (p.a < 0.996 && flat_ < 0.99) { vec2 q = deep(w, 1.0); q.y = min(q.y, uMap.y - 2.0); vec4 e = ground(q); if (e.w > 28.0) wall = smoothstep(28.0, 48.0, min(e.w, min(ground(q - vec2(26, 0)).w, ground(q + vec2(26, 0)).w))); }
  vec3 wc = vec3(0); vec2 wn = vec2(0); float wo = 1.0;
  if (wall > 0.0) { vec2 q = deep(w, 1.0); q.y = min(q.y, uMap.y - 2.0); backWall(q, groundDist(q), two, wc, wn, wo); }
  float rough0 = 0.95; if (flat_ > 0.0) { float f = flat_ / max(flat_ + wall * (1.0 - flat_), 0.001); wc = mix(wc, sc, f); wn = mix(wn, sn, f); wo = mix(wo, so, f); rough0 = mix(0.95, sr, f); sm *= f; sg *= f; wall = flat_ + wall * (1.0 - flat_); }
  if (p.a < 0.004) {
    if (wall > 0.0) { oAlbedo = vec4(sqrt(wc), wall); oNormal = vec4(wn * 0.5 + 0.5, rough0, sm); oGlow = vec4(sqrt(sg * 0.25), wo); }
    return;
  }

  // Which way the nearest edge is, smoothed with wide differences.
  vec2 g = two ? vec2(groundDist(w + vec2(5, 0)) - groundDist(w - vec2(5, 0)), groundDist(w + vec2(0, 5)) - groundDist(w - vec2(0, 5))) * 0.1
               : vec2(groundDist(w + vec2(5, 0)) - d, groundDist(w + vec2(0, 5)) - d) * 0.2;
  float gl = length(g); vec2 out_ = gl > 0.001 ? -g / gl * min(1.0, gl * 1.6) : vec2(0);
  uint id = groundId(w);
  if (id == 0u) id = groundId(w - out_ * 2.5);
  if (id == 0u) id = groundId(w + vec2(0, 2));
  int k = int(min(id, 31u)); vec4 m = texelFetch(uTable, ivec2(k, 0), 0); vec4 glow = texelFetch(uTable, ivec2(k, 1), 0);
  float layer = floor(m.x * 255.0 + 0.5), rough = m.y, metal = m.z, scale = m.w * 1020.0;
  if (id == 0u) { layer = 5.0; rough = 0.5; metal = 0.0; scale = 120.0; glow.a = 0.0; }

  vec3 col = toLinear(clamp(p.rgb / p.a, 0.0, 1.0));
  // War takes the colour out of everything, scratches it and leaves bullet marks.
  if (hotPaint(glow.a) < 0.5) {
    col = mix(col, luma(col) * vec3(1.05, 0.98, 0.88), uWar.x * (id == 1u ? 0.75 : 1.0));
    vec2 gw = mat2(0.8, 0.6, -0.6, 0.8) * w; gw += (noise(gw * 0.05) - 0.5) * 26.0; float grime = smoothstep(0.3, 0.8, noise(gw * 0.021 + 7.0) * 0.55 + noise(gw * 0.057) * 0.27 + noise(gw * 0.17) * 0.18); col *= 1.0 - 0.5 * uWar.w * grime * (id == 1u ? 0.4 : 1.0);
    if (two && id != 1u) { vec2 q = w / 23.0, c = floor(q); float h = hash(c); if (h > 0.8) { vec2 e = fract(q) - 0.3 - 0.4 * vec2(hash(c + 3.0), hash(c + 9.0)); float r = length(e) * 23.0, big = 1.2 + (h - 0.8) * 9.0; col *= 1.0 - 0.8 * smoothstep(big, big - 1.0, r); col *= 1.0 + 0.5 * smoothstep(1.3, 0.0, abs(r - big - 0.7)) * step(e.y, 0.1); } }
  }
  float soilLike = id == 1u ? 1.0 : 0.0;
  float fresh = smoothstep(5.0, 22.0, was - depth) * step(0.5, was);

  // The living top layer: thick, ragged at the bottom, only on old surfaces.
  float thick = 0.0, top = 0.0;
  if (id == 1u) {
    float drip = noise(vec2(w.x * 0.16, 3.0)); thick = uTop.w * (0.55 + 0.55 * noise(vec2(w.x * 0.045, 9.0)) + drip * drip * drip * 0.9);
    top = clamp((thick - depth) / 3.0 + 0.5, 0.0, 1.0) * (1.0 - fresh);
    if (top > 0.0 && depth > 5.0 && groundId(w - vec2(0, depth - 4.0)) > 1u) { top = 0.0; thick = 0.0; } // a floor or plank lies over this soil
  }
  // Deeper down the soil turns to rock.
  float deep = 0.0;
  if (id == 1u && was > uDeep.y - 30.0) deep = smoothstep(-5.0, 5.0, was - uDeep.y - (noise(w * 0.022) - 0.5) * 44.0 - (noise(w * 0.09) - 0.5) * 10.0);
  if (deep > 0.5) { layer = uDeep.x; scale = uDeep.z; }

  vec4 a = vec4(0.5), b = vec4(0.5, 0.5, 0.5, 1);
  // Natural ground is bent a little, so the same stones do not line up.
  if (top < 0.999) surface(id == 1u ? w + (vec2(noise(w * 0.012), noise(w * 0.012 + 31.0)) - 0.5) * 30.0 : w, layer, scale, two, a, b);
  float contrast = id == 1u ? 1.15 : layer == 1.0 ? 0.65 : 0.85; vec2 bump = b.xy * 2.0 - 1.0; float ao = b.a;
  rough = clamp(rough + (b.z - 0.5) * 0.5, 0.04, 1.0);
  col *= max(0.0, 1.0 + (a.r - 0.5) * contrast) * (1.0 + (a.g - 0.5) * vec3(0.3, 0.02, -0.28));
  if (id == 1u) {
    float stone = deep < 0.5 ? a.b * uDeep.w * smoothstep(0.3, 0.6, noise(w * 0.011 + 5.0)) : 0.0;
    col = mix(col, vec3(luma(col)) * vec3(1.5, 1.45, 1.5) + 0.02, stone * 0.55);
    col = mix(col, mix(col, vec3(luma(col)), 0.2) * 0.83, deep);
    col *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.12, abs(deep - 0.5)));
  }
  if (two) {
    micro(id == 1u ? w + (vec2(noise(w * 0.012), noise(w * 0.012 + 31.0)) - 0.5) * 30.0 : w, layer, scale, deep, col, bump, ao);
    if (id == 1u && deep < 0.5 && layer == 0.0) { // roots that hang from the turf, darker bands of soil, small bright stones
      float c = floor(w.x / 21.0), h = hash(vec2(c, 51.0)), long_ = 16.0 + 46.0 * h * h, y = (depth - thick) / long_;
      if (y > 0.0 && y < 1.0 && h > 0.35 && fresh < 0.3) { float x = w.x - (c + 0.3 + 0.4 * hash(vec2(c, 7.0))) * 21.0 + (noise(vec2(w.y * 0.11, c)) - 0.5) * 11.0 * y + (noise(vec2(w.y * 0.35, c)) - 0.5) * 3.0, r = line(x, 0.9 * (1.0 - y) + 0.15); r = max(r, 0.8 * line(x - (y - 0.35) * 14.0, 0.4) * step(0.35, y) * step(y, 0.75)); col = mix(col, min(vec3(0.15, 0.095, 0.055) * (0.7 + h), col * 0.42), r * 0.8); bump.x += r * 0.4 * sign(x); }
      float band = noise(vec2(w.x * 0.006, was * 0.09)); col *= 1.0 - 0.2 * smoothstep(0.55, 0.75, band);
    }
    if (id != 1u && glow.a < 0.02) {
      // Paint and edges are chipped, dirt runs down from the edges, stone is cracked and steel is riveted.
      float chip = smoothstep(0.52, 0.6, noise(w * 0.33) * 0.6 + noise(w * 0.09 + 5.0) * 0.4 + (1.0 - smoothstep(0.5, 4.0, d)) * 0.16 - 0.06) * (1.0 - smoothstep(2.0, 7.0, d));
      vec3 under = metal > 0.3 ? vec3(0.3, 0.13, 0.06) : layer == 5.0 ? vec3(0.34, 0.33, 0.31) : col * 1.55 + 0.02; col = mix(col, under * (0.7 + a.r * 0.6), chip * 0.75); rough = mix(rough, 0.85, chip); if (layer == 5.0) metal = mix(metal, 0.4, chip * 0.5);
      float runs = noise(vec2(w.x * 0.42, w.y * 0.02)) * noise(vec2(w.x * 0.13, 2.0)); col *= 1.0 - 0.5 * smoothstep(0.26, 0.5, runs) * smoothstep(60.0, 4.0, depth);
      if (layer == 1.0 || layer == 6.0) { float cr = line(noise(w * 0.035 + 11.0) + noise(w * 0.12) * 0.25 - 0.62, 0.007) * smoothstep(0.45, 0.6, noise(w * 0.012 + 3.0)); col *= 1.0 - 0.7 * cr; bump += cr * 0.3; }
      if (metal > 0.3 && d > 2.0) { float s = 17.0, x = w.x - (floor(w.x / s) + 0.5) * s; vec2 e = vec2(x, d - 5.0); float r = length(e); float rv = smoothstep(1.9, 1.3, r); col *= 1.0 - 0.35 * line(r - 2.1, 0.5) * step(depth, 12.0); bump = mix(bump, e * 0.5, rv * step(depth, 12.0)); }
      if (layer == 2.0 && d > 1.5) { vec2 s = vec2(46.0, 60.0), c = floor(w / s), e = abs(w - (c + 0.5) * s) - vec2(18.0, 0.0); float r = length(vec2(e.x, d - 4.0)); float nl = smoothstep(1.35, 0.8, r); col = mix(col, vec3(0.05, 0.045, 0.04), nl * 0.9); col *= 1.0 - 0.3 * smoothstep(9.0, 0.0, w.y - (w.y - depth + 4.0)) * line(e.x, 0.8) * step(d, 14.0); }
    }
  }
  // Magma and hot rock: the cracks shine.
  float hot = glow.a * 2.0;
  if (layer > 14.5) { hot *= 0.25 + 2.2 * a.b; if (id == 1u) { float seam = a.b * smoothstep(0.55, 0.75, noise(w * 0.014)); hot = 0.3 * seam; glow.rgb = vec3(1, 0.5, 0.2); col = mix(col, vec3(0.35, 0.05, 0.01), seam * 0.5); } }

  if (top > 0.001) {
    vec4 ta, tb; surface(w, uTop2.w, uTop2.w > 12.5 ? 70.0 : 120.0, two, ta, tb);
    // The higher of the two wins along the lower edge.
    top = clamp((thick - depth) / 3.0 + 0.5 + (ta.a - a.a) * 1.6 * step(depth, thick + 3.0), 0.0, 1.0) * (1.0 - fresh);
    float low = smoothstep(thick * 0.45, thick, depth);
    vec3 tc = mix(uTop.rgb, uTop2.rgb, clamp(low * 0.85 + (0.5 - ta.r) * 0.9, 0.0, 1.0));
    tc = mix(tc, col, 0.3 * step(depth, 8.0)) * (1.0 + (ta.r - 0.5) * 0.75) * (1.0 + (ta.g - 0.5) * vec3(0.35, 0.05, -0.3));
    vec2 tn = tb.xy * 2.0 - 1.0; tn.y += smoothstep(thick - 5.0, thick, depth) * 0.6;
    col = mix(col, tc, top); bump = mix(bump, tn, top); rough = mix(rough, clamp(uWall.w + (tb.z - 0.5) * 0.5, 0.05, 1.0), top); ao = mix(ao, tb.a, top); deep *= 1.0 - top;
  }
  // The top layer casts a little shadow on the soil under it.
  if (id == 1u) ao *= 1.0 - 0.4 * (1.0 - top) * (1.0 - fresh) * (1.0 - smoothstep(thick, thick + 8.0, depth));

  // Freshly broken ground: rough clods and a paler broken rim.
  float raw = fresh * soilLike;
  bump *= 1.0 + raw * 0.6; col *= 1.0 + raw * (0.12 + (a.a - 0.5) * 0.5) * (1.0 - smoothstep(3.0, 16.0, d));
  // Lines in the paint (bricks, seams, planks) stand a little proud.
  if (two && id != 1u && d > 3.0) { float l = luma(p.rgb / p.a); bump -= clamp(vec2(lumaAt(w + vec2(1.8, 0), l), lumaAt(w + vec2(0, 1.8), l)) - l, -0.2, 0.2) * 1.8 * (1.0 - top); }

  // Round off the edges.
  float bev = 1.0 - clamp(d / 15.0, 0.0, 1.0); vec2 n = out_ * bev * bev * 0.82 + bump * 0.8;

  if (uFeel.x > 0.0) { float e = (1.0 - smoothstep(1.0, 24.0, d + (noise(w * 0.07) - 0.5) * 12.0)) * uFeel.x; col *= 1.0 - 0.32 * e; rough = mix(rough, 0.25, e * 0.8); }
  float up = max(smoothstep(0.25, 0.75, -out_.y) * bev, 1.0 - smoothstep(3.0, 9.0, depth)) * (1.0 - fresh * 0.6);
  if (uFeel.y > 0.0) {
    float wet = uFeel.y, pool = smoothstep(0.52, 0.62, noise(vec2(w.x * 0.028, w.y * 0.07))) * up * (1.0 - smoothstep(3.0, 7.0, depth)) * wet;
    col *= (1.0 - 0.1 * wet) * (1.0 - 0.22 * up * wet) * (1.0 - 0.3 * pool);
    rough = mix(rough * (1.0 - 0.35 * wet), 0.16, up * wet); rough = mix(rough, 0.05, pool); n = mix(n, vec2(0, -0.12), pool * 0.8);
  }
  // Mud, trodden over every level floor, and water standing in its hollows.
  float level = smoothstep(0.55, 0.9, -out_.y) + smoothstep(9.0, 13.0, depth);
  if (uWar.y > 0.0 && depth < 30.0) {
    float lump = noise(w * vec2(0.09, 0.16)), run = noise(vec2(w.x * 0.017, 5.0)), deepMud = (id == 1u ? 22.0 : 6.5) * uWar.y * smoothstep(0.24, 0.6, run) + lump * 3.0 * uWar.y;
    float mud = clamp((deepMud - depth) / 2.0 + (lump - 0.5) * 1.6, 0.0, 1.0) * min(level, 1.0) * (id == 1u ? smoothstep(0.22, 0.4, noise(vec2(w.x * 0.03, 40.0))) : 1.0) * (1.0 - hotPaint(glow.a));
    if (mud > 0.0) {
      vec4 ma, mb; surface(w * vec2(1.0, 1.7) + 23.0, 0.0, 105.0, two, ma, mb); vec2 mn = mb.xy * 2.0 - 1.0;
      col = mix(col, uMud * (0.62 + (ma.r - 0.5) * 1.3 + ma.a * 0.45), mud); bump = mix(bump, mn * 1.25, mud); n = mix(n, out_ * bev * bev * 0.6 + mn, mud);
      rough = mix(rough, clamp(0.44 - ma.a * 0.34 - 0.16 * uFeel.y, 0.09, 1.0), mud); metal *= 1.0 - mud; ao = mix(ao, mb.a, mud); top *= 1.0 - mud;
    }
  }
  if (uWar.z > 0.0 && depth < 40.0 && depth > 1.0) {
    float cell = w.x / 118.0, c = floor(cell), h = hash(vec2(c, 17.0)), wide = 0.3 + 0.19 * h, u = (fract(cell) - 0.5) / wide;
    float edge = (1.0 - u * u * u * u) * (id == 1u ? 8.0 + 3.0 * h : 4.5) + (noise(vec2(w.x * 0.11, 2.0)) - 0.5) * 3.0;
    if (hash(vec2(c, 29.0)) < uWar.z * 0.72 && abs(u) < 1.0 && glow.a < 0.02) {
      float hereFlat = 1.0 - smoothstep(3.0, 6.5, abs(ground(w + vec2(7, 0)).y - ground(w - vec2(7, 0)).y));
      float pool = clamp((edge - depth) / 1.6, 0.0, 1.0) * smoothstep(1.0, 2.6, depth) * hereFlat;
      col = mix(col * (1.0 - 0.45 * hereFlat * clamp((edge + 5.0 - depth) / 4.0, 0.0, 1.0)), uMud * 0.13, pool); rough = mix(rough, 0.02, pool); metal *= 1.0 - pool; n = mix(n, vec2(0, -0.1), pool);
    }
  }
  if (uFeel.z > 0.0 && depth < 14.0) {
    float s = clamp((3.0 + 7.0 * noise(vec2(w.x * 0.07, 1.0)) - depth) / 2.5 + 0.5, 0.0, 1.0) * (1.0 - fresh);
    col = mix(col, vec3(0.76, 0.83, 0.93), s); rough = mix(rough, 0.65, s); metal *= 1.0 - s; n.y += s * 0.1;
  }

  // Scorch: black and matt, with embers still glowing at the very worst.
  vec3 light = col * toLinear(glow.rgb) * hot * (1.0 + 0.12 * sin(uTime.x * 2.2 + w.x * 0.05 + w.y * 0.03));
  if (burnt > 0.01) {
    float c = smoothstep(0.05, 0.95, burnt + (noise(w * 0.11) - 0.5) * 0.5 * step(burnt, 0.95));
    col = mix(col, col * 0.2 + 0.006, c * 0.82); rough = mix(rough, 0.95, c); metal *= 1.0 - c * 0.6;
    float ember = smoothstep(0.85, 1.0, burnt) * smoothstep(0.63, 0.82, noise(w * 0.17) * 0.7 + a.a * 0.3) * (1.0 - smoothstep(3.0, 12.0, d));
    light += vec3(1.0, 0.22, 0.03) * ember * (0.45 + 0.2 * sin(uTime.x * 3.0 + noise(w * 0.06) * 12.0));
  }

  n /= max(1.0, length(n) / 0.94);
  float cover = p.a + wall * (1.0 - p.a); float mine = p.a / cover;
  oAlbedo = vec4(sqrt(mix(wc, col, mine)), cover);
  oNormal = vec4(mix(wn, n, mine) * 0.5 + 0.5, mix(rough0, rough, mine), mix(sm, metal, mine));
  oGlow = vec4(sqrt(mix(sg, light, mine) * 0.25), mix(wo, ao, mine));
}`;

export class Materials {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); this.surfaces = makeSurfaces(R.kit); }
  setMap(R) {
    const { kit, gl } = R; const c = R.colors; const g = this.ground = ground(R.mapId);
    kit.free(this.table); this.table = kit.texture({ w: 32, h: 2, linear: false, data: table(R.mapId) });
    const soil = lin(c.soil[1]); const tint = lin(g.wall); const grey = soil[0] * 0.21 + soil[1] * 0.72 + soil[2] * 0.07;
    this.wall = soil.map((v, i) => (v * 0.4 + grey * 0.6) * tint[i] * 0.55 + 0.004);
    this.top = [...lin(c.top), g.thick]; this.top2 = [...lin(c.top2), g.top];
    const rain = R.look.rain; const snows = R.mapId === 'peaks';
    this.feel = [g.damp, snows ? 0 : rain, snows ? rain : 0];
    gl.useProgram(this.p.p); // uniforms that only change with the map
    const { u } = this.p; gl.uniform4fv(u.uTop, this.top); gl.uniform4fv(u.uTop2, this.top2);
    gl.uniform4f(u.uDeep, g.deep, g.at, SCALE[g.deep], g.stones); gl.uniform4f(u.uWall, ...this.wall, g.top === SNOW ? 0.7 : g.rough); gl.uniform3fv(u.uFeel, this.feel); const { war } = R; gl.uniform4f(u.uWar, war.fade, war.mudness, war.pool, 1); gl.uniform3fv(u.uMud, lin(war.mud));
  }
  resize() {}
  /** Fills R.g (three textures, see the outputs above). */
  render(R, dst) {
    const { kit } = R; kit.begin(this.p, dst); R.useTerrain(this.p);
    kit.bind(this.p, 'uAlb', this.surfaces.albedo); kit.bind(this.p, 'uBump', this.surfaces.bump); kit.bind(this.p, 'uTable', this.table); kit.fill();
  }
}
