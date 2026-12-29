import { rnd, rint } from '../core.js';

export default {
  name: 'Kitchen Shelves', theme: 'kitchen', w: 2200, h: 1150,
  make(T, o) {
    T.rect(0, 1010, 2200, 140);
    const row = [[120, 780, 520], [820, 860, 560], [1560, 780, 520], [420, 560, 420], [1360, 560, 420], [900, 380, 400], [130, 340, 380], [1690, 340, 380]];
    for (const [x, y, w] of row) {
      T.rect(x, y, w, 22);
      // Jars and boxes on the shelf.
      let k = x + 30 + rint(o, 0, 60);
      while (k < x + w - 90) {
        const bw = rint(o, 34, 74); const bh = rint(o, 36, 112);
        if (rnd(o) < 0.62) T.rect(k, y - bh, bw, bh);
        k += bw + rint(o, 40, 90);
      }
    }
    for (const x of [240, 1060, 1900]) T.rect(x, 870, 26, 150);
  },
};
