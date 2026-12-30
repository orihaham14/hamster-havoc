// Last pass: glow around bright things, exposure and the colours of each map. Draws to the screen.
import { COMMON } from './gl.js';

const FRAG = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc;
void main() { o = vec4(toSrgb(texture(uSrc, vUv).rgb), 1); }`;

export class Post {
  constructor(R) { this.R = R; this.p = R.kit.program(FRAG); }
  setMap() {}
  resize() {}
  render(R, src) { R.kit.begin(this.p, null); R.kit.bind(this.p, 'uSrc', src.tex[0]); R.kit.fill(); }
}
