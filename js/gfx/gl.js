// Small WebGL2 helpers and the shader code every pass shares.

export const MAX_LIGHTS = 24;

/**
 * Put in front of every shader. Uniforms are the same for all passes of a frame.
 * World units: x to the right, y DOWN, z towards the player. One unit is one terrain cell.
 * Screen uv: 0,0 is the BOTTOM left (as WebGL has it), so use world() and screen() to convert.
 */
export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DArray;
layout(std140) uniform Frame {
  vec4 uView;      // what the camera sees: left, top, width, height in world units
  vec4 uRes;       // picture size in pixels, and 1 / size
  vec4 uMap;       // map width, map height, y of the water surface, pixels per world unit
  vec4 uTime;      // seconds, length of this frame, wind (-1..1), quality (1 low, 2 medium, 3 high)
  vec4 uSun;       // direction TOWARDS the sun or moon (y is negative when it is above), brightness
  vec4 uSunCol;    // linear colour, how dark its shadows are (0..1)
  vec4 uSkyAmb;    // light from above, linear
  vec4 uGroundAmb; // light from below, linear
  vec4 uLights;    // number of point lights, the spot all depth runs towards (x, y), how much smaller the back of the ground looks
  vec4 uLightPos[${MAX_LIGHTS}]; // x, y, height above the scene, reach
  vec4 uLightCol[${MAX_LIGHTS}]; // linear colour, brightness
};
vec2 world(vec2 uv) { return uView.xy + vec2(uv.x, 1.0 - uv.y) * uView.zw; }
vec2 screen(vec2 w) { vec2 q = (w - uView.xy) / uView.zw; return vec2(q.x, 1.0 - q.y); }
/** What lies at world spot w when one looks past the front of the ground, down to its back (t = 1). */
vec2 deep(vec2 w, float t) { return uLights.yz + (w - uLights.yz) / (1.0 - uLights.w * t); }
vec3 toLinear(vec3 c) { return c * c * (c * 0.305306 + 0.682171) + c * 0.012523; }
vec3 toSrgb(vec3 c) { c = max(c, 0.0); return max(1.055 * pow(c, vec3(0.416667)) - 0.055, 0.0); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
/** Shader code for reading the ground. Add TERRAIN after COMMON in a pass that needs it, and call R.useTerrain(program). */
export const TERRAIN = `
uniform sampler2D uPaint;  // the painted ground, premultiplied alpha
uniform sampler2D uField;  // see field.js
uniform usampler2D uIds;   // material number of each cell, 0 is air
/** Distance to the nearest edge of the ground: positive inside, negative in the air, at most 64 either way. */
float groundDist(vec2 w) { return (texture(uField, w / uMap.xy).r * 255.0 - 128.0) * 0.5; }
/** x: distance to the edge. y: how deep under open air right now (0..255). z: how scorched (0..1). w: how deep it was when the map was new. */
vec4 ground(vec2 w) { vec4 f = texture(uField, w / uMap.xy); return vec4((f.r * 255.0 - 128.0) * 0.5, f.g * 255.0, f.b, f.a * 255.0); }
uint groundId(vec2 w) { ivec2 p = ivec2(floor(w)); if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, ivec2(uMap.xy)))) return 0u; return texelFetch(uIds, p, 0).r; }
`;
const VERT = `#version 300 es
out vec2 vUv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

export class GLKit {
  constructor(gl) {
    this.gl = gl; this.vao = gl.createVertexArray();
    // 1x1 pictures stand in for anything missing.
    this.black = this.texture({ w: 1, h: 1, data: new Uint8Array([0, 0, 0, 0]) });
  }
  /** Compiles a program. Leave `vert` out for a full-screen pass with `in vec2 vUv`. Uniform locations are in `p.u.<name>`. */
  program(frag, vert = VERT) {
    const { gl } = this; const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { const log = gl.getShaderInfoLog(s); const n = Number(/:(\d+):/.exec(log)?.[1]); throw new Error(`Shader: ${log}\n${src.split('\n').slice(Math.max(0, n - 3), n + 2).join('\n')}`); }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Link: ${gl.getProgramInfoLog(p)}`);
    const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const name = a.name.replace(/\[0\]$/, ''); const l = gl.getUniformLocation(p, a.name); if (l) u[name] = l; }
    return { p, u, units: 0 };
  }
  /** Makes a texture. `format`: rgba8, rg8, r8, r8ui, hdr. Options: data, linear, repeat, mips. */
  texture({ w, h, format = 'rgba8', data = null, linear = true, repeat = false, mips = false }) {
    const { gl } = this; const t = gl.createTexture(); const f = this.format(format); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h);
    if (data) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, f[1], f[2], data); if (mips) gl.generateMipmap(gl.TEXTURE_2D); }
    const mag = linear && format !== 'r8ui' ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : mag);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return { t, w, h, format, mips };
  }
  format(name) {
    const { gl } = this;
    return { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], r8ui: [gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE], hdr: this.hdr || [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] }[name];
  }
  /** Finds the smallest format that can hold brighter-than-white colours. */
  pickHdr() {
    const { gl } = this; const full = gl.getExtension('EXT_color_buffer_float'); const half = gl.getExtension('EXT_color_buffer_half_float');
    const list = []; if (full) list.push([gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT]); if (full || half) list.push([gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT]);
    for (const f of list) { this.hdr = f; const t = this.target(4, 4, ['hdr']); if (t.ok) { this.free(t); return; } this.free(t); }
    this.hdr = null;
  }
  /** A place to draw into, with one or more textures: target.tex[0], ... */
  target(w, h, formats = ['hdr']) {
    const { gl } = this; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const fb = gl.createFramebuffer(); const tex = formats.map((format) => this.texture({ w, h, format }));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0));
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { fb, tex, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  }
  free(t) { if (!t) return; const { gl } = this; if (t.fb) { gl.deleteFramebuffer(t.fb); t.tex.forEach((x) => gl.deleteTexture(x.t)); } else gl.deleteTexture(t.t); }
  /** Starts using a program and points output at a target (null is the screen). */
  begin(prog, target) {
    const { gl } = this; gl.useProgram(prog.p); prog.units = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : gl.canvas.width, target ? target.h : gl.canvas.height);
  }
  /** Gives the current program a texture. Call after begin(). */
  bind(prog, name, tex) {
    const { gl } = this; const l = prog.u[name]; if (!l) return; const n = prog.units++;
    gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(tex.array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex.t); gl.uniform1i(l, n);
  }
  /** Draws the full-screen triangle. */
  fill() { const { gl } = this; gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}
