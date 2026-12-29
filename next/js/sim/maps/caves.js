import { noise1, noise2 } from './lib.js';

export default {
  name: 'Deep Burrows', theme: 'cave', w: 2200, h: 1200,
  make(T, o) {
    const n = noise2(o, 120); const m = noise2(o, 46); const a = noise1(o, 300);
    T.mask.fill(1);
    for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
      const v = n(x, y * 1.35) * 0.75 + m(x, y) * 0.25;
      const surf = 190 + a(x) * 110;
      if (y < surf || (v > 0.53 && y < 1090)) T.mask[y * T.w + x] = 0;
    }
  },
};
