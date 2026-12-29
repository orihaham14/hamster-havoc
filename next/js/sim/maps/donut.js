import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Donut Works', theme: 'candy', w: 2400, h: 1200,
  make(T, o) {
    const b = noise1(o, 100);
    ground(T, (x) => 1000 + b(x) * 70);
    for (const [x, y, r] of [[330, 700, 190], [820, 480, 150], [1200, 780, 210], [1580, 480, 150], [2070, 700, 190]]) {
      const cx = x + rint(o, -30, 30); const cy = y + rint(o, -30, 30);
      T.circle(cx, cy, r, 1); T.circle(cx, cy, Math.round(r * 0.42), 0);
      for (let k = 0; k < 14; k++) T.circle(cx + k * 16, cy - 4, 20, 0);
    }
  },
};
