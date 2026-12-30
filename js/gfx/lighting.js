// Light pass: sun or moon, point lights and shadows on backdrop, ground and characters.
import { COMMON, TERRAIN } from './gl.js';

const FRAG = `${COMMON}${TERRAIN}
in vec2 vUv; out vec4 o;
uniform sampler2D uBack, uAlbedo, uNormal, uGlow, uObjects;
void main() {
  vec4 b = texture(uBack, vUv); vec3 col = toLinear(b.rgb);
  vec4 a = texture(uAlbedo, vUv);
  if (a.a > 0.0) {
    vec4 q = texture(uNormal, vUv); vec4 e = texture(uGlow, vUv); vec3 n = vec3(q.xy * 2.0 - 1.0, 0); n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy)));
    vec3 l = mix(uGroundAmb.rgb, uSkyAmb.rgb, 0.5 - 0.5 * n.y) * e.a + uSunCol.rgb * uSun.w * 0.45 * max(0.0, dot(n, uSun.xyz));
    col = mix(col, a.rgb * a.rgb * l + e.rgb * e.rgb * 4.0, a.a);
  }
  vec4 s = texture(uObjects, vUv); if (s.a > 0.0) col = mix(col, toLinear(s.rgb / s.a), s.a);
  o = vec4(col, 1);
}`;

export class Lighting {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); }
  setMap() {}
  resize() {}
  /** Adds the map's own lamps, torches and crystals with R.light(...). Runs before anything is drawn. */
  lights() {}
  render(R, dst) {
    const { kit } = R; kit.begin(this.p, dst); R.useTerrain(this.p);
    kit.bind(this.p, 'uBack', R.back.tex[0]); kit.bind(this.p, 'uAlbedo', R.g.tex[0]); kit.bind(this.p, 'uNormal', R.g.tex[1]); kit.bind(this.p, 'uGlow', R.g.tex[2]); kit.bind(this.p, 'uObjects', R.objects);
    kit.fill();
  }
}
