import { rint } from '../core.js';
import { noise1, island } from './lib.js';

export default {
  name: 'Sky Islands', theme: 'sky', w: 2400, h: 1200,
  make(T, o) {
    const n = noise1(o, 60);
    for (const [x, y, w, h] of [[300, 560, 210, 130], [760, 760, 220, 130], [720, 380, 130, 80], [1200, 580, 240, 150], [1200, 910, 200, 80], [1650, 760, 220, 130], [1680, 380, 130, 80], [2100, 560, 210, 130]]) {
      island(T, x + rint(o, -30, 30), y + rint(o, -40, 40), w, h, n);
    }
  },
};
