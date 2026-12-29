import { rint } from '../core.js';
import { noise1, ground, island } from './lib.js';

export default {
  name: 'Carrot Canyon', theme: 'desert', w: 2300, h: 1200,
  make(T, o) {
    const b = noise1(o, 60);
    const steps = [[0, 380], [430, 380], [440, 520], [640, 520], [650, 700], [860, 710], [870, 930], [1430, 930], [1440, 710], [1650, 700], [1660, 520], [1860, 520], [1870, 380], [2300, 380]];
    ground(T, (x) => {
      let i = 0; while (i < steps.length - 2 && steps[i + 1][0] <= x) i++;
      const [x0, y0] = steps[i]; const [x1, y1] = steps[i + 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + b(x) * 34;
    });
    const n = noise1(o, 60);
    island(T, 1150, rint(o, 480, 560), 150, 70, n);
    for (let i = 0; i < 3; i++) { const y = rint(o, 600, 820); for (let k = 0; k < 9; k++) { T.circle(230 + i * 120 - k * 18, y, 26, 0); T.circle(2070 - i * 120 + k * 18, y, 26, 0); } }
  },
};
