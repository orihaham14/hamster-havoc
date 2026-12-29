import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'Cheese Moon', theme: 'cheese', gravity: 0.1, w: 2300, h: 1200,
  make(T, o) {
    const a = noise1(o, 420);
    ground(T, (x) => 470 + a(x) * 260);
    for (let i = 0; i < 26; i++) T.circle(rint(o, 60, 2240), rint(o, 430, 1080), rint(o, 26, 84), 0);
  },
};
