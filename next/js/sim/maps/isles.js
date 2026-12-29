import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Coconut Isles', theme: 'sand', w: 2600, h: 1100,
  make(T, o) {
    const b = noise1(o, 70);
    for (const [cx, w, y] of [[330, 300, 660], [930, 240, 740], [1420, 200, 600], [1880, 230, 740], [2310, 270, 660]]) {
      const c = cx + rint(o, -40, 40); const top = y + rint(o, -50, 40);
      ground(T, (x) => { const d = (x - c) / w; return top + d * d * 420 + b(x) * 50; }, c - w - 20, c + w + 20);
      T.circle(c + rint(o, -60, 60), top + 190, rint(o, 34, 56), 0);
    }
  },
};
