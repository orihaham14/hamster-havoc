import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Meadow Hills', theme: 'meadow', w: 2300, h: 1100,
  make(T, o) {
    const a = noise1(o, 330); const b = noise1(o, 90);
    ground(T, (x) => 400 + a(x) * 440 + b(x) * 60);
    for (let i = 0; i < 4; i++) T.circle(rint(o, 200, 2100), rint(o, 760, 950), rint(o, 34, 60), 0);
  },
};
