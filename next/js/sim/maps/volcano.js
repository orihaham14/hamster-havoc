import { noise1, ground } from './lib.js';

export default {
  name: 'Hot Pepper Peak', theme: 'lava', w: 2300, h: 1250,
  make(T, o) {
    const b = noise1(o, 80);
    ground(T, (x) => {
      const d = Math.abs(x - 1150);
      const cone = 270 + d * 0.72;
      return Math.max(cone, d < 150 ? 620 - d * 1.6 : 0, 0) + b(x) * 50;
    }, 120, 2180);
    for (const s of [-1, 1]) for (let k = 0; k < 24; k++) T.circle(1150 + s * (120 + k * 20), 760 + k * 8, 25, 0);
  },
};
