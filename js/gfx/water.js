// Water pass: the surface of the lake, sea, lava or slime at the bottom of the map.
import { COMMON } from './gl.js';

const FRAG = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc; uniform vec3 uTint;
void main() {
  vec2 w = world(vUv); vec3 c = texture(uSrc, vUv).rgb;
  float top = uMap.z + sin(w.x * 0.02 + uTime.x * 1.6) * 5.0 + sin(w.x * 0.047 - uTime.x) * 2.5;
  if (w.y > top) c = mix(c, uTint, 0.78);
  o = vec4(c, 1);
}`;

export class Water {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); }
  setMap() {}
  resize() {}
  /** Reads src, writes dst. */
  render(R, src, dst) { R.kit.begin(this.p, dst); R.kit.bind(this.p, 'uSrc', src.tex[0]); R.kit.gl.uniform3fv(this.p.u.uTint, R.waterCol); R.kit.fill(); }
}
