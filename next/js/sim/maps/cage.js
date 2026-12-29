import { rint } from '../core.js';
import { noise1, ground } from './lib.js';

export default {
  name: 'The Great Cage', theme: 'cage', w: 2300, h: 1150,
  make(T, o) {
    const b = noise1(o, 140);
    ground(T, (x) => 950 + b(x) * 50);
    // The exercise wheel.
    const wx = 1150 + rint(o, -60, 60);
    T.circle(wx, 700, 230, 1); T.circle(wx, 700, 212, 0);
    T.beam(wx, 700, 430, 10, rint(o, 0, 89) * 10); T.circle(wx, 700, 28, 1);
    T.rect(wx - 235, 640, 30, 110, 0); T.rect(wx + 205, 640, 30, 110, 0);
    // Platforms joined by tubes.
    for (const s of [-1, 1]) {
      const X = (d) => 1150 + s * d;
      T.rect(X(700) - 220, 700, 440, 20); T.rect(X(820) - 230, 450, 460, 20);
      for (let k = 0; k <= 40; k++) { T.circle(X(560 + k * 9), 860 - k * 3, 30, 1); }
      for (let k = -3; k <= 43; k++) { T.circle(X(560 + k * 9), 860 - k * 3, 21, 0); }
      T.rect(X(980) - 45, 380, 90, 70); T.rect(X(980) - 30, 396, 60, 56, 0); T.rect(X(980) - (s > 0 ? 46 : 0), 412, 46, 38, 0);
    }
    T.rect(wx - 160, 330, 320, 18);
  },
};
