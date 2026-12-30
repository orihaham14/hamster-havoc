// The small tiling surface textures, made on the GPU once per renderer.
// albedo: brightness (0.5 keeps the paint), warm/cool shift, special spots (pebbles, holes, cracks), height
// bump:   normal.xy, roughness shift (0.5 keeps it), ambient occlusion
import { COMMON } from './gl.js';

export const SIZE = 256;
export const SOIL = 0, ROCK = 1, PLANK = 2, BARK = 3, METAL = 4, PLASTIC = 5, BRICK = 6, SAND = 7, SNOW = 8, ICE = 9, FABRIC = 10, FOAM = 11, CREAM = 12, LEAF = 13, CRYSTAL = 14, LAVA = 15;
const COUNT = 16;
/** How steep the bumps of each surface are. */
const BUMP = [9, 10, 4, 11, 1.5, 0.8, 4, 4, 6, 2.5, 5, 9, 5, 8, 10, 11];

const PAINT = `${COMMON}
in vec2 vUv; out vec4 o; uniform int uLayer;
// How far each surface's average is from the middle, taken out so that paint keeps its colour.
const float DV[16] = float[16](0.039, 0.043, 0.000, 0.071, 0.027, 0.016, 0.012, 0.000, 0.020, 0.020, 0.008, 0.004, 0.008, -0.008, 0.071, 0.039);
const float DT[16] = float[16](0.118, 0.078, 0.090, 0.106, -0.008, 0.000, 0.118, 0.063, -0.043, -0.055, 0.000, 0.090, 0.031, 0.078, -0.047, 0.071);
// Noise that repeats after p steps across the texture, so every surface tiles.
float vn(vec2 u, vec2 p) { vec2 q = u * p, i = floor(q), f = q - i; f = f * f * (3.0 - 2.0 * f); vec2 a = mod(i, p), b = mod(i + 1.0, p);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y); }
float fb(vec2 u, vec2 p) { return vn(u, p) * 0.53 + vn(u + 0.37, p * 2.0) * 0.27 + vn(u + 0.71, p * 4.0) * 0.13 + vn(u + 0.13, p * 8.0) * 0.07; }
/** Cells: x distance to the nearest point, y to the second, z a random number of the cell. w: how far right of the point. */
vec4 cells(vec2 u, vec2 p) { vec2 q = u * p, i = floor(q), f = q - i; vec4 r = vec4(9, 9, 0, 0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, p); vec2 d = g + vec2(hash(c + 3.1), hash(c + 7.7)) * 0.86 + 0.07 - f; float l = length(d);
    if (l < r.x) r = vec4(l, r.x, hash(c + 11.3), -d.x + d.y * 0.6); else if (l < r.y) r.y = l; }
  return r; }
void main() {
  vec2 u = vUv; float v = 0.5, t = 0.5, m = 0.0, h = 0.5; float n = fb(u, vec2(8)), fine = vn(u, vec2(64)), big = fb(u + 0.5, vec2(3));
  vec2 wu = u + (vec2(fb(u, vec2(6)), fb(u + 0.21, vec2(6))) - 0.5) * 0.09;
  switch (uLayer) {
  case 0: { vec4 c = cells(wu, vec2(7)), s = cells(wu + 0.4, vec2(19)); float peb = step(0.66, c.z) * smoothstep(0.4, 0.26, c.x), grit = step(0.6, s.z) * smoothstep(0.34, 0.18, s.x);
    m = peb; h = mix(n * 0.8 + fine * 0.1 + grit * 0.2, 0.75 + (0.4 - c.x) * 0.6, peb); v = 0.5 + (n - 0.5) * 0.6 + (fine - 0.5) * 0.22 + grit * 0.12 + peb * (c.z - 0.8) * 0.5; t = 0.5 + (big - 0.5) * 0.9; break; }
  case 1: { vec4 c = cells(wu + (n - 0.5) * 0.08, vec2(4, 6)), s = cells(wu, vec2(13)); float crack = smoothstep(0.11, 0.0, c.y - c.x);
    h = 0.42 + (c.z - 0.5) * 0.35 + c.w * (c.z - 0.4) * 0.35 + n * 0.32 - crack * 0.3 - smoothstep(0.09, 0.0, s.y - s.x) * step(0.6, big) * 0.12;
    v = 0.52 + (c.z - 0.5) * 0.26 + (n - 0.5) * 0.45 + (fine - 0.5) * 0.14 - crack * 0.14; t = 0.5 + (big - 0.5) * 0.6; m = crack; break; }
  case 2: { float g = fb(vec2(u.x, u.y + (fb(u, vec2(3, 6)) - 0.5) * 0.18), vec2(3, 40)), ring = smoothstep(0.55, 1.0, sin(g * 34.0) * 0.5 + 0.5);
    h = 0.5 + (g - 0.5) * 0.5 - ring * 0.12 + (fine - 0.5) * 0.05; v = 0.53 + (g - 0.5) * 0.55 - ring * 0.14 + (vn(u, vec2(64, 128)) - 0.5) * 0.12; t = 0.5 + (big - 0.5) * 0.7; break; }
  case 3: { float r = fb(vec2(u.x + (fb(u, vec2(5, 4)) - 0.5) * 0.16, u.y), vec2(14, 3)), ridge = 1.0 - abs(r * 2.0 - 1.0);
    h = 0.3 + ridge * ridge * 0.5 + fb(u, vec2(24, 12)) * 0.2; v = 0.5 + (h - 0.62) * 0.9 + (fine - 0.5) * 0.14; t = 0.5 + (big - 0.5) * 0.8; break; }
  case 4: { float s = vn(u, vec2(3, 128)) * 0.6 + vn(u + 0.3, vec2(8, 256)) * 0.4; h = 0.5 + (s - 0.5) * 0.3 + (big - 0.5) * 0.15; v = 0.5 + (s - 0.5) * 0.26 + (big - 0.5) * 0.22; t = 0.5 - (n - 0.5) * 0.15; break; }
  case 5: { h = 0.5 + (vn(u, vec2(40)) - 0.5) * 0.22 + (big - 0.5) * 0.2; v = 0.5 + (big - 0.5) * 0.14 + (fine - 0.5) * 0.04; break; }
  case 6: { vec4 s = cells(wu, vec2(22)); float pit = step(0.7, s.z) * smoothstep(0.3, 0.1, s.x); m = pit;
    h = 0.5 + (n - 0.5) * 0.5 + (fine - 0.5) * 0.18 - pit * 0.25; v = 0.5 + (n - 0.5) * 0.4 + (fine - 0.5) * 0.2 - pit * 0.14; t = 0.5 + (big - 0.5) * 0.9; break; }
  case 7: { float rip = sin((u.y * 9.0 + u.x * 2.0 + (fb(u, vec2(4)) - 0.5) * 2.2) * 6.2832) * 0.5 + 0.5; float gr = vn(u, vec2(128)), sp = hash(floor(u * 256.0));
    h = 0.35 + rip * 0.22 + (gr - 0.5) * 0.25 + n * 0.15; v = 0.5 + (gr - 0.5) * 0.24 + (rip - 0.5) * 0.09 + step(0.96, sp) * 0.14 - step(sp, 0.03) * 0.13; t = 0.5 + (big - 0.5) * 0.5; m = step(0.975, sp); break; }
  case 8: { h = big * 0.55 + n * 0.3 + (fine - 0.5) * 0.06; v = 0.5 + (h - 0.42) * 0.2; t = 0.5 - (0.5 - big) * -0.3; m = step(0.985, hash(floor(u * 160.0))); v += m * 0.25; break; }
  case 9: { vec4 c = cells(wu, vec2(4)); float crack = smoothstep(0.045, 0.0, c.y - c.x) * step(0.35, big); float s = smoothstep(0.6, 0.85, fb(vec2(u.x + u.y, u.y), vec2(9, 2)));
    h = 0.5 + (big - 0.5) * 0.5 + (c.z - 0.5) * 0.15 - crack * 0.14; v = 0.5 + (c.z - 0.5) * 0.12 + crack * 0.24 + s * 0.14 - 0.03; t = 0.5 - (big - 0.5) * 0.4; m = crack; break; }
  case 10: { vec2 q = u * 32.0; float over = step(0.5, fract((floor(q.x) + floor(q.y)) * 0.5)); float th = sin(fract(mix(q.x, q.y, over)) * 3.1416), al = sin(fract(mix(q.y, q.x, over)) * 3.1416);
    h = 0.3 + th * 0.35 + al * 0.15 + (n - 0.5) * 0.25; v = 0.5 + (th - 0.65) * 0.2 + (n - 0.5) * 0.2 + (fine - 0.5) * 0.12; break; }
  case 11: { vec4 c = cells(wu, vec2(9)), s = cells(wu + 0.3, vec2(23)); float hole = step(0.45, c.z) * smoothstep(0.34, 0.2, c.x), pore = step(0.4, s.z) * smoothstep(0.32, 0.16, s.x); m = max(hole, pore * 0.6);
    h = 0.68 + (n - 0.5) * 0.3 - hole * 0.45 - pore * 0.18; v = 0.52 + (n - 0.5) * 0.22 - hole * 0.14 - pore * 0.07; t = 0.5 + (big - 0.5) * 0.5 + hole * 0.18; break; }
  case 12: { float s = fb(u + (vec2(big, fb(u + 0.8, vec2(3))) - 0.5) * 0.5, vec2(4, 7)); h = 0.2 + s * 0.8; v = 0.5 + (s - 0.5) * 0.24 + (fine - 0.5) * 0.03; t = 0.5 + (big - 0.5) * 0.25; break; }
  case 13: { vec4 c = cells(wu, vec2(12)), d = cells(wu + 0.45, vec2(17)); float a = max(0.0, 1.0 - c.x * 1.35) * (0.7 + 0.3 * c.z), b = max(0.0, 1.0 - d.x * 1.4) * (0.6 + 0.4 * d.z); float leaf = max(a, b * 0.85); float z = a > b * 0.85 ? c.z : d.z;
    h = 0.2 + leaf * 0.75 + (fine - 0.5) * 0.1; v = 0.3 + leaf * 0.42 + (z - 0.5) * 0.3 + (fine - 0.5) * 0.14; t = 0.5 + (z - 0.5) * 0.8 + (big - 0.5) * 0.4; break; }
  case 14: { vec4 c = cells(u + (big - 0.5) * 0.05, vec2(5, 4)); float edge = smoothstep(0.07, 0.0, c.y - c.x); h = 0.5 + c.w * (c.z - 0.5) * 0.9 + (c.z - 0.5) * 0.2; v = 0.5 + (c.z - 0.5) * 0.45 + edge * 0.25 + c.w * 0.08; t = 0.5 - (c.z - 0.5) * 0.4; m = edge; break; }
  default: { vec4 c = cells(wu + (n - 0.5) * 0.1, vec2(5)); float crack = smoothstep(0.16, 0.02, c.y - c.x) * smoothstep(0.3, 0.55, big); m = crack;
    h = 0.55 + (c.z - 0.5) * 0.2 + (n - 0.5) * 0.55 - crack * 0.35; v = 0.48 + (n - 0.5) * 0.5 + (fine - 0.5) * 0.18 + crack * 0.2; t = 0.5 + crack * 0.4; break; }
  }
  o = vec4(v - DV[uLayer], t - DT[uLayer], m, h);
}`;

const BUMPS = `${COMMON}
out vec4 o; uniform sampler2DArray uA; uniform int uLayer; uniform float uBump;
float at(ivec2 p) { return texelFetch(uA, ivec3(p & ${SIZE - 1}, uLayer), 0).a; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(uA, ivec3(p, uLayer), 0);
  vec2 g = vec2(at(p + ivec2(2, 0)) - at(p - ivec2(2, 0)), at(p + ivec2(0, 2)) - at(p - ivec2(0, 2))) * 0.25 * uBump;
  vec3 n = normalize(vec3(-g, 1.0));
  float low = textureLod(uA, vec3((vec2(p) + 0.5) / ${SIZE}.0, uLayer), 4.0).a;
  float rough = 0.5 + (0.5 - a.r) * 0.6 - a.b * (uLayer == 8 ? 0.4 : 0.0);
  o = vec4(n.xy * 0.5 + 0.5, rough, clamp(1.0 + (a.a - low) * 1.6, 0.45, 1.0));
}`;

/** Returns { albedo, bump }, two texture arrays for GLKit.bind. */
export function makeSurfaces(kit) {
  const { gl } = kit; const levels = Math.log2(SIZE) + 1;
  const array = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, SIZE, SIZE, COUNT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.REPEAT);
    return { t, array: true };
  };
  const fb = gl.createFramebuffer(); const albedo = array(); const bump = array(); const paint = kit.program(PAINT); const slope = kit.program(BUMPS);
  gl.disable(gl.BLEND);
  const draw = (p, tex, src) => {
    for (let i = 0; i < COUNT; i++) {
      kit.begin(p, { fb, w: SIZE, h: SIZE }); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex.t, 0, i);
      if (src) { kit.bind(p, 'uA', src); gl.uniform1f(p.u.uBump, BUMP[i]); }
      gl.uniform1i(p.u.uLayer, i); kit.fill();
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  };
  draw(paint, albedo); draw(slope, bump, albedo);
  gl.deleteFramebuffer(fb); gl.deleteProgram(paint.p); gl.deleteProgram(slope.p);
  return { albedo, bump };
}
