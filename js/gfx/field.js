// What the shaders know about the ground, at half resolution. Four bytes per 2x2 cells:
//   r  distance to the edge: 128 + 2 * units, more than 128 inside the ground
//   g  units of ground above this spot, counted straight up, now
//   b  how scorched it is by explosions
//   a  the same as g, but when the map was new. Compare the two to tell old surfaces from fresh cuts.
const FAR = 1e4;

export class Field {
  constructor(T, fresh) {
    this.T = T; const w = this.w = T.w >> 1; const h = this.h = T.h >> 1; this.data = new Uint8Array(w * h * 4);
    this.depths(fresh, 3, 0, 0, w, h); this.depths(T, 1, 0, 0, w, h); this.distances(0, 0, w, h);
  }
  solid(m, x, y) { const i = y * 2 * this.T.w + x * 2; return (m[i] ? 1 : 0) + (m[i + 1] ? 1 : 0) + (m[i + this.T.w] ? 1 : 0) + (m[i + this.T.w + 1] ? 1 : 0) > 1; }
  depths(T, ch, x0, y0, x1, y1) {
    const { w, data } = this;
    for (let x = x0; x < x1; x++) {
      let n = y0 ? data[((y0 - 1) * w + x) * 4 + ch] : 0;
      for (let y = y0; y < y1; y++) { n = this.solid(T.mask, x, y) ? Math.min(255, n + 2) : 0; data[(y * w + x) * 4 + ch] = n; }
    }
  }
  distances(x0, y0, x1, y1) {
    // Looks 34 cells beyond the changed part, because distances stop at 64 units.
    const a = Math.max(0, x0 - 34); const b = Math.max(0, y0 - 34); const c = Math.min(this.w, x1 + 34); const d = Math.min(this.h, y1 + 34);
    const W = c - a; const H = d - b; const m = this.T.mask; const s = new Uint8Array(W * H); const f = [new Float32Array(W * H), new Float32Array(W * H)];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; const v = s[i] = this.solid(m, x + a, y + b) ? 1 : 0; f[v][i] = FAR; }
    const D = Math.SQRT2;
    for (const q of f) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = q[i]; if (!v) continue; if (x) v = Math.min(v, q[i - 1] + 1); if (y) { v = Math.min(v, q[i - W] + 1); if (x) v = Math.min(v, q[i - W - 1] + D); if (x < W - 1) v = Math.min(v, q[i - W + 1] + D); } q[i] = v; }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = q[i]; if (!v) continue; if (x < W - 1) v = Math.min(v, q[i + 1] + 1); if (y < H - 1) { v = Math.min(v, q[i + W] + 1); if (x < W - 1) v = Math.min(v, q[i + W + 1] + D); if (x) v = Math.min(v, q[i + W - 1] + D); } q[i] = v; }
    }
    // Cells make stairs. Near the edge the distances are smoothed, so slopes and round things look even.
    const v0 = f[0]; const T = this.T; for (let i = 0; i < v0.length; i++) v0[i] = s[i] ? f[1][i] - 0.5 : 0.5 - v0[i];
    const v1 = f[1]; const N = v0.length; const blur = (src, dst, e) => { for (let i = 0; i < N; i++) { const q = src[i]; dst[i] = q > 4 || q < -4 || i < 2 * e || i >= N - 2 * e ? q : (src[i - 2 * e] + src[i + 2 * e] + 4 * (src[i - e] + src[i + e]) + 6 * q) / 16; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (v0[i] > 0.6 || v0[i] < -0.6) continue; const j = (y + b) * 2 * T.w + (x + a) * 2; const n = (m[j] ? 1 : 0) + (m[j + 1] ? 1 : 0) + (m[j + T.w] ? 1 : 0) + (m[j + T.w + 1] ? 1 : 0); if (n && n < 4) v0[i] = n / 4 - 0.5 + (s[i] ? 0.1 : -0.1); }
    blur(v0, v1, 1); blur(v1, v0, W);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = v0[(y - b) * W + x - a]; this.data[(y * this.w + x) * 4] = Math.max(0, Math.min(255, Math.round(128 + v * 4))); }
  }
  /** The ground changed inside a circle. Returns the part of the picture to send again: [x0, y0, x1, y1]. */
  change(x, y, r, burn) {
    const { w, h, data } = this; const x0 = Math.max(0, Math.floor((x - r) / 2) - 34); const x1 = Math.min(w, Math.ceil((x + r) / 2) + 34); const y0 = Math.max(0, Math.floor((y - r) / 2) - 34); const y1 = Math.min(h, Math.ceil((y + r) / 2) + 130);
    if (x1 <= x0 || y1 <= y0) return null;
    if (burn) {
      const q = r + 26;
      for (let j = Math.max(0, Math.floor((y - q) / 2)); j < Math.min(h, (y + q) / 2); j++) for (let i = Math.max(0, Math.floor((x - q) / 2)); i < Math.min(w, (x + q) / 2); i++) {
        const l = Math.hypot(i * 2 - x, j * 2 - y); if (l < q) { const k = (j * w + i) * 4 + 2; data[k] = Math.max(data[k], Math.round(255 * Math.min(1, (q - l) / 26))); }
      }
    }
    this.depths(this.T, 1, x0, y0, x1, y1); this.distances(x0, y0, x1, y1);
    return [x0, y0, x1, y1];
  }
}
