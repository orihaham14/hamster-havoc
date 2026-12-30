// Draws the game world with WebGL2. View (js/view.js) paints characters and props on ordinary canvases,
// and this puts them together with the ground, light, water, air and colour. The order of a frame:
//   scenery -> materials (R.g) -> lighting -> particles -> water -> atmosphere -> post -> screen
import { GLKit, MAX_LIGHTS } from './gl.js';
import { Field } from './field.js';
import { LOOKS } from './looks.js';
import { Materials } from './materials.js';
import { Lighting } from './lighting.js';
import { Particles } from './particles.js';
import { Water } from './water.js';
import { Atmosphere } from './atmosphere.js';
import { Post } from './post.js';
import { Scenery } from './scenery.js';
import { Echo } from './echo.js';
import { WAR } from './war.js';

/** How thick the ground looks. */
const DEEP = 74;
/** Most pixels drawn at each quality. */
const PIXELS = [0, 0.6e6, 1.15e6, 2.4e6];
export const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

export class Renderer {
  /** Returns null when this device cannot do it; the game then draws the classic way. */
  static make(canvas) {
    try {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl || gl.isContextLost() || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 8192) return null;
      return new Renderer(canvas, gl);
    } catch (e) { console.warn('Classic drawing:', e.message); return null; }
  }
  constructor(canvas, gl) {
    this.cv = canvas; this.gl = gl; this.kit = new GLKit(gl); this.kit.pickHdr(); this.quality = 3; this.time = 0; this.lost = false;
    // Tablets may take the graphics memory away while the game is in the background.
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.restored = true; });
    this.ubo = gl.createBuffer(); this.data = new Float32Array(9 * 4 + MAX_LIGHTS * 8); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);
    this.count = 0;
    this.materials = new Materials(this); this.lighting = new Lighting(this); this.particles = new Particles(this); this.water = new Water(this); this.atmosphere = new Atmosphere(this); this.post = new Post(this); this.scenery = new Scenery(this); this.echo = new Echo(this);
    this.passes = [this.materials, this.lighting, this.particles, this.water, this.atmosphere, this.post, this.scenery, this.echo];
  }

  /** A new match. `fresh` is the ground before anything was blown up. */
  setMap({ id, map, colors, sim, fresh, land }) {
    const { kit } = this; const T = sim.T; const war = this.war = WAR[id] || WAR.meadow; this.mapId = id; this.map = map; this.sim = sim; this.seed = sim.cfg.seed;
    // The war changes the colours of what grows, the water, the sky and the light.
    this.colors = { ...colors, top: war.top[0], top2: war.top[1], sky: war.sky, water: war.water || colors.water }; this.look = { ...(LOOKS[id] || LOOKS.meadow), ...war.look }; this.waterCol = lin(this.colors.water);
    const [a, b, c] = lin(war.sky[1]); this.dusk = Math.max(0, Math.min(1, 1 - (a + b + c) / 1.1)); // 0 in daylight, 1 at night
    // The light comes from where the sun or moon stands in the picture, and low, for long shadows.
    if (war.sun) this.look.sun = [Math.sign(war.sun[0] - 0.5 || 1) * 0.62, -0.62, 0.48];
    this.land = land;
    for (const t of [this.paint, this.ids, this.field]) kit.free(t);
    this.cells = new Field(T, fresh);
    this.ids = kit.texture({ w: T.w, h: T.h, format: 'r8ui', data: T.mask });
    this.field = kit.texture({ w: this.cells.w, h: this.cells.h, data: this.cells.data });
    this.paint = kit.texture({ w: T.w, h: T.h, mips: true }); for (const t of land.tiles) this.sendCanvas(this.paint, t.cv, t.x, t.y, false); this.mip();
    for (const p of this.passes) p.setMap(this);
  }
  /** Copies a canvas into a texture, with premultiplied alpha. */
  sendCanvas(tex, cv, x, y, flip) {
    const { gl } = this; gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  mip() { this.gl.bindTexture(this.gl.TEXTURE_2D, this.paint.t); this.gl.generateMipmap(this.gl.TEXTURE_2D); }
  /** Call after the ground changed inside a circle. */
  changed(x, y, r, burn = false) {
    const { gl } = this; const T = this.sim.T; const at = this.cells.change(x, y, r, burn); if (!at) return;
    const send = (tex, w, x0, y0, x1, y1, format, data) => { if (x1 <= x0 || y1 <= y0) return; gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, format, gl.UNSIGNED_BYTE, data); for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS]) gl.pixelStorei(k, 0); };
    send(this.field, this.cells.w, ...at, gl.RGBA, this.cells.data);
    const x0 = Math.max(0, Math.floor(x - r - 9)); const y0 = Math.max(0, Math.floor(y - r - 9)); const x1 = Math.min(T.w, Math.ceil(x + r + 9)); const y1 = Math.min(T.h, Math.ceil(y + r + 9));
    send(this.ids, T.w, x0, y0, x1, y1, gl.RED_INTEGER, T.mask);
    this.patch ??= document.createElement('canvas');
    for (const t of this.land.tiles) {
      const a = Math.max(x0, t.x); const b = Math.max(y0, t.y); const w = Math.min(x1, t.x + t.cv.width) - a; const h = Math.min(y1, t.y + t.cv.height) - b; if (w <= 0 || h <= 0) continue;
      this.patch.width = w; this.patch.height = h; this.patch.getContext('2d').drawImage(t.cv, a - t.x, b - t.y, w, h, 0, 0, w, h); this.sendCanvas(this.paint, this.patch, a, b, false);
    }
    this.dirty = true;
  }

  /** `w`, `h` in CSS pixels, `d` the screen's pixel ratio. Returns the pixel ratio used for the picture. */
  resize(w, h, d) {
    const { kit } = this; const s = Math.min(d, Math.sqrt(PIXELS[this.quality] / (w * h))); const W = Math.round(w * s); const H = Math.round(h * s);
    if (this.w === W && this.h === H && this.made === this.quality) return s;
    this.w = this.cv.width = W; this.h = this.cv.height = H; this.made = this.quality;
    for (const t of [this.back, this.g, this.a, this.b]) kit.free(t);
    this.back = kit.target(W, H, ['rgba8']); this.g = kit.target(W, H, ['rgba8', 'rgba8', 'rgba8']); this.a = kit.target(W, H); this.b = kit.target(W, H);
    for (const p of this.passes) p.resize(this);
    return s;
  }
  useTerrain(p) { this.kit.bind(p, 'uPaint', this.paint); this.kit.bind(p, 'uField', this.field); this.kit.bind(p, 'uIds', this.ids); }
  /** Lights a spot for this frame. `col` is '#rrggbb' or linear [r, g, b], `reach` in world units, `z` its height above the scene. */
  light(x, y, reach, col, power = 1, z = 26) {
    const v = this.box; if (!Number.isFinite(x + y + reach + power)) return; // one bad number would blacken the whole picture
    if (this.count >= MAX_LIGHTS || !v || x + reach < v[0] || y + reach < v[1] || x - reach > v[0] + v[2] || y - reach > v[1] + v[3]) return;
    const c = typeof col === 'string' ? (this.cols ??= new Map()).get(col) || (this.cols.set(col, lin(col)), this.cols.get(col)) : col; const i = 36 + this.count * 4; const j = 36 + MAX_LIGHTS * 4 + this.count * 4;
    this.data.set([x, y, z, reach], i); this.data.set([c[0], c[1], c[2], power], j); this.count++;
  }
  upload(name, cv) {
    const { kit } = this; let t = this[name]; if (!t || t.w !== cv.width || t.h !== cv.height) { kit.free(t); t = this[name] = kit.texture({ w: cv.width, h: cv.height }); }
    this.sendCanvas(t, cv, 0, 0, true);
  }

  /** Where a spot on the back side of the ground shows up on its front. */
  behind(x, y) { const [a, b, k] = this.eye; return [a + (x - a) * (1 - k), b + (y - b) * (1 - k)]; }
  /** Before anything is painted: where the camera is, and all lights of this frame. */
  begin(view, dt, cx, cy) {
    const z = view.zoom; const w = view.w / z; const h = view.h / z; this.time += dt; this.dt = dt; this.box = [cx - w / 2, cy - h / 2, w, h]; this.count = 0;
    // Everything gets smaller towards this spot, a little above the middle, so one sees the top of most floors.
    this.eye = [cx, cy - h * 0.42, Math.min(0.095, DEEP / w)];
    this.lighting.lights(this, view); this.particles.update(this, dt, view);
  }
  /** `back` and `front` are canvases the size of the screen; `skyAt` places the three far layers as [x, y, w, h] in uv. */
  draw(view, back, front, skyAt) {
    const { gl, data } = this; const s = view.sim.s; const l = this.look; const T = view.sim.T;
    if (this.dirty) { this.dirty = false; this.mip(); }
    const n = Math.hypot(...l.sun); const c = lin(l.sunCol); const wind = Math.max(-1, Math.min(1, (view.sim.wind || 0) / 10));
    data.set([...this.box, this.w, this.h, 1 / this.w, 1 / this.h, T.w, T.h, s.water, this.w / this.box[2], this.time % 3600, this.dt, wind, this.quality, l.sun[0] / n, l.sun[1] / n, l.sun[2] / n, l.power, ...c, l.shade, ...lin(l.sky), 0, ...lin(l.ground), 0, this.count, ...this.eye]);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);
    this.upload('scene', back); this.upload('objects', front);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    this.scenery.render(this, this.back, skyAt);
    this.materials.render(this, this.g);
    this.lighting.render(this, this.a);
    this.particles.render(this, this.a); gl.disable(gl.BLEND);
    this.echo.render(this, this.a);
    this.water.render(this, this.a, this.b); gl.disable(gl.BLEND);
    const clear = this.atmosphere.render(this, this.b, this.a); gl.disable(gl.BLEND);
    this.post.render(this, clear ? this.a : this.b); gl.disable(gl.BLEND);
  }
}
