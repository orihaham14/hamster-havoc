import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Toadstool Forest', theme: 'forest', w: 2400, h: 1200,
  make(T, o) {
    const a = noise1(o, 260); const b = noise1(o, 60);
    const g = (x) => 880 + a(x) * 170 + b(x) * 26;
    ground(T, g);
    for (let i = 0; i < 7; i++) {
      const x = 210 + i * 330 + rint(o, -60, 60); const r = rint(o, 95, 165); const y = rint(o, 420, 730);
      T.rect(x - 17, y, 34, g(x) - y + 30);
      for (let k = -r; k <= r; k++) { const e = Math.sqrt(1 - (k * k) / (r * r)); T.rect(x + k, y - e * r * 0.62, 1, e * r * 0.62 + 14); }
    }
  },
};
