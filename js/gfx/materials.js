// Ground pass: turns the painted ground into surfaces that light can play on.
import { COMMON, TERRAIN } from './gl.js';

const FRAG = `${COMMON}${TERRAIN}
in vec2 vUv;
layout(location = 0) out vec4 oAlbedo;  // linear colour stored as its square root, how solid (0..1)
layout(location = 1) out vec4 oNormal;  // normal.xy * 0.5 + 0.5, roughness, metal
layout(location = 2) out vec4 oGlow;    // light it gives off (linear, square root of a quarter of it), ambient occlusion
void main() {
  vec2 w = world(vUv); vec4 p = texture(uPaint, w / uMap.xy);
  if (p.a < 0.004 || w.x < 0.0 || w.y < 0.0 || w.x > uMap.x || w.y > uMap.y) { oAlbedo = vec4(0); oNormal = vec4(0.5, 0.5, 1, 0); oGlow = vec4(0, 0, 0, 1); return; }
  float d = groundDist(w); vec2 g = vec2(groundDist(w + vec2(2, 0)) - groundDist(w - vec2(2, 0)), groundDist(w + vec2(0, 2)) - groundDist(w - vec2(0, 2))) * 0.25;
  vec2 n = -g * (1.0 - smoothstep(0.0, 14.0, d)) * 0.8;
  oAlbedo = vec4(sqrt(toLinear(p.rgb / p.a)), p.a); oNormal = vec4(n * 0.5 + 0.5, 0.8, 0.0); oGlow = vec4(0, 0, 0, 1);
}`;

export class Materials {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); }
  setMap() {}
  resize() {}
  /** Fills R.g (three textures, see the outputs above). */
  render(R, dst) { R.kit.begin(this.p, dst); R.useTerrain(this.p); R.kit.fill(); }
}
