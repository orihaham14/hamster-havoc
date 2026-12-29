import { rint } from '../core.js';
import { noise1, ground, ramp } from './lib.js';

export default {
  name: 'Twin Peaks', theme: 'snow', w: 2400, h: 1200,
  make(T, o) {
    const b = noise1(o, 70); const s = rint(o, -60, 60);
    ground(T, (x) => {
      const p = Math.max(ramp(x, 180, 640 + s) * ramp(-x, -1060 - s, -640 - s), ramp(x, 1340 + s, 1760 + s) * ramp(-x, -2220, -1760 - s));
      return 930 - p * 620 + b(x) * 46;
    });
    T.rect(860 + s, 610, 680, 14);
    for (const x of [640 + s, 1760 + s]) { T.circle(x, 700, 60, 0); T.circle(x + 60, 720, 46, 0); T.circle(x - 60, 720, 46, 0); }
  },
};
