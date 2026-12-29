import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Sand Castle', theme: 'sand', w: 2400, h: 1150,
  make(T, o) {
    const b = noise1(o, 200);
    ground(T, (x) => 850 + b(x) * 60 + (x < 200 ? (200 - x) * 1.1 : 0) + (x > 2200 ? (x - 2200) * 1.1 : 0));
    const tower = (x, y, w) => {
      T.rect(x, y, w, 950 - y);
      for (let k = 0; k < 4; k++) T.rect(x + (k * w) / 3.5, y - 20, w / 7, 22);
      for (let j = y + 50; j < 800; j += 130) { T.rect(x + 22, j, w - 44, 66, 0); T.rect(x - 1, j + 26, 24, 40, 0); T.rect(x + w - 23, j + 26, 24, 40, 0); }
    };
    tower(430, rint(o, 480, 560), 180); tower(1790, rint(o, 480, 560), 180); tower(1090, rint(o, 330, 400), 220);
    T.rect(600, 690, 500, 18); T.rect(1300, 690, 500, 18);
    for (let k = 0; k < 6; k++) { T.rect(640 + k * 80, 676, 26, 16); T.rect(1330 + k * 80, 676, 26, 16); }
  },
};
