// A small copy of the last lit picture, in many sizes. Light bounces off what is near (big, blurred sizes)
// and smooth things show their surroundings (sharper sizes). One frame late, which nobody can see.
import { COMMON } from './gl.js';

/** Add after COMMON; call R.echo.use(program). lod 0 is sharp, 5 a blur of about a hundred pixels. */
export const ECHO = `
uniform sampler2D uEcho; uniform vec4 uEchoView;
vec3 echo(vec2 w, float lod) { vec2 q = (w - uEchoView.xy) / uEchoView.zw; return textureLod(uEcho, clamp(vec2(q.x, 1.0 - q.y), 0.002, 0.998), lod).rgb; }`;
const COPY = `${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D uSrc;
void main() { vec2 d = uRes.zw; o = vec4(min((texture(uSrc, vUv - d).rgb + texture(uSrc, vUv + d).rgb + texture(uSrc, vUv + vec2(d.x, -d.y)).rgb + texture(uSrc, vUv + vec2(-d.x, d.y)).rgb) * 0.25, 6.0), 1); }`;

export class Echo {
  constructor(R) { this.p = R.kit.program(COPY); this.view = [0, 0, 1, 1]; }
  setMap() { this.fresh = true; }
  resize(R) {
    const { kit } = R; const { gl } = kit; if (this.to) kit.free(this.to);
    const w = Math.max(1, Math.round(R.w / 4)); const h = Math.max(1, Math.round(R.h / 4)); const t = kit.texture({ w, h, format: 'hdr', mips: true }); const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); this.to = { fb, tex: [t], w, h }; this.fresh = true;
  }
  use(R, p) { R.kit.bind(p, 'uEcho', this.fresh ? R.kit.black : this.to.tex[0]); R.gl.uniform4fv(p.u.uEchoView, this.view); }
  render(R, src) {
    const { kit, gl } = R; kit.begin(this.p, this.to); kit.bind(this.p, 'uSrc', src.tex[0]); kit.fill();
    gl.bindTexture(gl.TEXTURE_2D, this.to.tex[0].t); gl.generateMipmap(gl.TEXTURE_2D); this.view = [...R.box]; this.fresh = false;
  }
}
