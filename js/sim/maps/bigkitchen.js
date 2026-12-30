import { rnd, rint } from '../core.js';

// Cell colours, from the theme's `mats`.
const STEEL = 4; const WHITE = 5; const TOP = 6; const TILE = 7; const RED = 8; const GREEN = 9; const CHEESE = 10; const BLUE = 11; const BREAD = 12; const DOOR = 13;
const FLOOR = 1540;

/** A straight ramp between two points, thick enough to walk on. */
function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** A ramp whose foot hangs just above the floor y0, so hamsters can walk under it and hop on from either side. */
function stairs(T, x0, y0, x1, y1, v) {
  const d = x1 > x0 ? 1 : -1; const y = y0 - 38;
  ramp(T, x0, y, x1, y1, v, 12);
  T.rect(d > 0 ? x0 - 34 : x0, y - 6, 34, 12, v);
}
function mug(T, x, y, v) { T.rect(x, y - 58, 52, 58, v); T.circle(x + 58, y - 30, 19, v); T.circle(x + 58, y - 30, 10, 0); T.rect(x, y - 58, 52, 58, v); T.rect(x + 9, y - 58, 34, 46, 0); }
function jar(T, x, y, w, h, v) { T.rect(x, y - h, w, h, v); T.rect(x + 5, y - h - 9, w - 10, 10, STEEL); }
/** Jars, mugs and cheese along a shelf, leaving gaps to walk through. */
function clutter(T, o, x0, x1, y, much = 0.7) {
  let x = x0 + rint(o, 10, 50);
  while (x < x1 - 90) {
    const w = rint(o, 36, 66); const k = rnd(o);
    if (rnd(o) < much) {
      if (k < 0.2) mug(T, x, y, BLUE);
      else if (k < 0.4) for (let i = 0; i < 62; i++) T.rect(x + i, y - 6 - i * 0.62, 1, 6 + i * 0.62, CHEESE);
      else if (k < 0.55) { T.circle(x + 26, y - 22, 26, BREAD); T.rect(x, y - 24, 52, 24, BREAD); } else jar(T, x, y, w, rint(o, 34, 74), k < 0.78 ? RED : GREEN);
    }
    x += w + rint(o, 60, 130);
  }
}
/** A counter: worktop, hollow cupboard with a shelf, and a crawl space under it. */
function counter(T, x0, x1, y) {
  T.rect(x0, y, x1 - x0, 32, TOP);
  T.rect(x0 + 14, y + 32, 18, 1440 - y - 32, DOOR); T.rect(x1 - 32, y + 32, 18, 1440 - y - 32, DOOR);
  T.rect(x0 + 14, 1428, x1 - x0 - 28, 20, DOOR);
  T.rect(x0 + 32, 1180, x1 - x0 - 64, 16, DOOR);
  // Open doors on both sides, high and low.
  for (const x of [x0 + 13, x1 - 33]) { T.rect(x, 1300, 21, 128, 0); T.rect(x, 1060, 21, 120, 0); }
}

export default {
  name: 'Big Kitchen', theme: 'bigkitchen', w: 4800, h: 1700, big: 1, waterStep: 90,
  text: 'Burners swap on and off every round. Toasters launch you, and pipes join far corners.',
  gear: [
    { kind: 'burner', x: 1850, y: 867, set: 0, on: false }, { kind: 'burner', x: 2010, y: 867, set: 1, on: false },
    { kind: 'burner', x: 2320, y: 867, set: 0, on: false }, { kind: 'burner', x: 2480, y: 867, set: 1, on: false },
    { kind: 'toaster', x: 1180, y: 889, dir: 1 }, { kind: 'toaster', x: 3860, y: 889, dir: -1 },
    { kind: 'pipe', x: 740, y: 1529, pair: 0 }, { kind: 'pipe', x: 2160, y: 409, pair: 0 },
    { kind: 'pipe', x: 2890, y: 1529, pair: 1 }, { kind: 'pipe', x: 360, y: 289, pair: 1 },
    { kind: 'pipe', x: 4180, y: 1529, pair: 2 }, { kind: 'pipe', x: 1130, y: 549, pair: 2 },
    { kind: 'pipe', x: 1500, y: 1417, pair: 3 }, { kind: 'pipe', x: 3700, y: 369, pair: 3 },
  ],
  make(T, o) {
    T.rect(0, FLOOR, T.w, T.h - FLOOR, TILE);

    // Fridge, with its door left open near the floor and halfway up.
    T.rect(100, 300, 520, 30, WHITE); T.rect(100, 300, 26, 1200, WHITE); T.rect(594, 300, 26, 1200, WHITE); T.rect(100, 1480, 520, 24, WHITE);
    for (const y of [600, 880, 1180]) T.rect(126, y, 468, 14, STEEL);
    T.rect(594, 1340, 26, 140, 0); T.rect(594, 740, 26, 140, 0);
    stairs(T, 480, 1480, 250, 1186, GREEN); T.rect(258, 1180, 90, 14, 0);
    stairs(T, 235, 1180, 450, 886, RED); T.rect(352, 880, 90, 14, 0);
    stairs(T, 440, 880, 260, 606, GREEN); T.rect(268, 600, 90, 14, 0);
    clutter(T, o, 360, 590, 1180, 0.5); clutter(T, o, 520, 594, 880, 0.5); clutter(T, o, 370, 590, 600, 0.8);

    // Counters, with a broom and a mop to climb.
    counter(T, 980, 1740, 900); counter(T, 3380, 3980, 900);
    stairs(T, 690, FLOOR, 986, 906, BREAD); stairs(T, 4270, FLOOR, 3974, 906, BREAD);
    clutter(T, o, 1240, 1520, 900); clutter(T, o, 3520, 3640, 900);
    clutter(T, o, 1030, 1340, 1180, 0.8); clutter(T, o, 1090, 1340, 1428, 0.6); clutter(T, o, 3500, 3750, 1428, 0.6);
    stairs(T, 1640, 1428, 1470, 1186, STEEL); T.rect(1478, 1180, 84, 16, 0);
    stairs(T, 1410, 1180, 1640, 912, STEEL); T.rect(1546, 900, 86, 32, 0);
    stairs(T, 3890, 1428, 3780, 1186, STEEL); T.rect(3788, 1180, 84, 16, 0);
    stairs(T, 3560, 1180, 3740, 912, STEEL); T.rect(3646, 900, 86, 32, 0);

    // Stove: burners on top, an oven you can walk into.
    T.rect(1760, 880, 800, 40, STEEL); T.rect(1760, 920, 26, 500, STEEL); T.rect(2534, 920, 26, 500, STEEL); T.rect(1760, 1400, 800, 30, STEEL);
    T.rect(1786, 920, 748, 70, STEEL); T.rect(1786, 1210, 748, 10, STEEL);
    for (const x of [1759, 2533]) { T.rect(x, 1080, 28, 130, 0); T.rect(x, 1280, 28, 120, 0); }
    T.rect(2220, 1210, 90, 10, 0); stairs(T, 2300, 1400, 2212, 1216, BREAD);
    T.circle(1960, 1186, 24, BREAD); T.circle(2020, 1186, 24, BREAD); T.rect(2380, 1150, 110, 60, CHEESE); T.rect(1900, 1340, 130, 60, RED); T.rect(1912, 1340, 106, 46, 0);
    // A pot between the burners.
    T.rect(2095, 800, 140, 80, BLUE); T.rect(2109, 800, 112, 66, 0); T.rect(2075, 812, 20, 10, BLUE); T.rect(2235, 812, 20, 10, BLUE);
    // Hood above it.
    for (let y = 420; y < 480; y++) { const k = (y - 420) * 1.2; T.rect(1950 - k, y, 420 + k * 2, 1, STEEL); }
    T.rect(2040, 440, 240, 40, 0);

    // Sink: a deep basin with a tap over it.
    T.rect(2560, 890, 130, 32, TOP); T.rect(3150, 890, 230, 32, TOP);
    T.rect(2670, 890, 24, 260, STEEL); T.rect(3136, 890, 24, 260, STEEL); T.rect(2670, 1140, 490, 24, STEEL);
    stairs(T, 2960, 1140, 3134, 896, BREAD); T.rect(2740, 1100, 90, 40, CHEESE); T.rect(2760, 1070, 50, 30, GREEN);
    for (let a = 0; a <= 180; a += 2) { const t = a / 180; T.circle(3210 - t * 230, 700 - 4 * t * (1 - t) * 130, 15, STEEL); }
    T.rect(3195, 700, 30, 190, STEEL); T.rect(2965, 700, 30, 50, STEEL);
    T.rect(2920, 1164, 24, 200, STEEL); T.rect(2600, 1300, 340, 20, DOOR); stairs(T, 2480, FLOOR, 2600, 1306, BREAD); clutter(T, o, 2680, 2900, 1300);

    // Wall shelves, with rulers and spatulas leaning on them.
    T.rect(840, 560, 700, 20, DOOR); clutter(T, o, 860, 1080, 560, 0.7); clutter(T, o, 1180, 1500, 560, 0.7);
    stairs(T, 1735, 890, 1536, 566, CHEESE); ramp(T, 850, 566, 612, 308, CHEESE, 12);
    T.rect(2700, 540, 600, 20, DOOR); clutter(T, o, 2720, 3240, 540);
    stairs(T, 3490, 900, 3296, 546, CHEESE);
    T.rect(3420, 380, 580, 20, DOOR); ramp(T, 3280, 536, 3426, 386, CHEESE, 12); clutter(T, o, 3440, 3660, 380); clutter(T, o, 3740, 3980, 380);
    T.rect(1640, 640, 180, 18, DOOR);

    // The rack in the far corner.
    T.rect(4660, 420, 24, 1040, DOOR); T.rect(4330, 420, 24, 1000, DOOR);
    for (const y of [420, 700, 980, 1260]) T.rect(4330, y, 354, 18, DOOR);
    for (const y of [580, 860, 1140, 1420]) T.rect(4329, y - 130, 26, 130, 0);
    ramp(T, 4000, 388, 4336, 424, CHEESE, 12);
    stairs(T, 4590, FLOOR, 4440, 1268, RED); T.rect(4448, 1260, 84, 18, 0);
    stairs(T, 4430, 1260, 4576, 988, GREEN); T.rect(4484, 980, 84, 18, 0);
    stairs(T, 4585, 980, 4440, 708, RED); T.rect(4448, 700, 84, 18, 0);
    stairs(T, 4430, 700, 4570, 428, GREEN); T.rect(4478, 420, 84, 18, 0);
    for (const y of [1260, 980, 700]) if (rnd(o) < 0.7) jar(T, y === 980 ? 4370 : 4600, y, 50, rint(o, 34, 60), GREEN);

    // Things dropped on the floor.
    T.rect(1050, FLOOR - 36, 120, 36, RED); T.rect(1062, FLOOR - 36, 96, 24, 0);
    T.rect(1960, FLOOR - 44, 70, 44, BLUE); T.rect(3560, FLOOR - 40, 90, 40, CHEESE);
    // Standing room at every pipe and toaster.
    for (const g of this.gear) if (g.kind !== 'burner') T.rect(g.x - 30, g.y - 34, 60, 45, 0);
  },
  /** Painted behind the solid parts, so rooms read as rooms. */
  back(c) {
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    r(126, 330, 468, 1150, '#cfe9f2'); r(1000, 930, 730, 500, '#b98656'); r(3400, 930, 570, 500, '#b98656');
    r(1786, 990, 748, 410, '#4a2c28'); r(1786, 1330, 748, 70, '#a8432a'); r(1786, 1376, 748, 24, '#ff8a2a');
    r(2694, 900, 442, 240, '#c3d0d8'); r(2694, 1010, 442, 130, 'rgba(88,183,216,.35)');
    r(4354, 438, 306, 1102, '#d7a873'); r(2600, 1164, 740, 376, 'rgba(120,72,40,.18)');
    r(2085, 0, 150, 440, '#9fb0bb'); r(2097, 0, 14, 440, '#c3d0d8');
    c.lineWidth = 16; c.strokeStyle = '#fff'; c.fillStyle = '#8fd4f7'; c.fillRect(2560, 60, 620, 330); c.fillStyle = '#d8f3ff'; c.beginPath(); c.arc(2740, 250, 60, 0, 7); c.arc(2810, 230, 74, 0, 7); c.arc(2890, 256, 54, 0, 7); c.fill();
    c.strokeRect(2560, 60, 620, 330); c.beginPath(); c.moveTo(2870, 60); c.lineTo(2870, 390); c.stroke();
  },
};
