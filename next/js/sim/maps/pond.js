import { rint } from '../core.js';
import { noise1, ground, island, ramp } from './lib.js';

export default {
  name: 'Frozen Pond', theme: 'snow', w: 2500, h: 1100,
  make(T, o) {
    const b = noise1(o, 120); const n = noise1(o, 60);
    ground(T, (x) => 1300 - ramp(x, -200, 380) * 700 + ramp(x, 420, 760) * 720 + b(x) * 60, 0, 780);
    ground(T, (x) => 1300 - ramp(-x, -2700, -2120) * 700 + ramp(-x, -2080, -1740) * 720 + b(x) * 60, 1720, 2500);
    T.rect(560, 880, 1380, 34);
    for (let i = 0; i < 5; i++) T.circle(720 + i * 260 + rint(o, -50, 50), 884, rint(o, 26, 44), 1);
    island(T, 1250, 560, 230, 110, n);
    T.circle(1250 + rint(o, -90, 90), 900, 40, 0);
  },
};
