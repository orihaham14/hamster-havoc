// One file per map. Add a map: write its file, then list it here and give it stretches in FRONTS.
import { widen } from './wide.js';
import { noise1 } from './lib.js';
import meadow from './meadow.js';
import peaks from './peaks.js';
import canyon from './canyon.js';
import sky from './sky.js';
import moon from './moon.js';
import caves from './caves.js';
import pond from './pond.js';
import volcano from './volcano.js';
import castle from './castle.js';
import cage from './cage.js';
import isles from './isles.js';
import toadstool from './toadstool.js';
import donut from './donut.js';
import fort from './fort.js';
import trenches from './trenches.js';
import bigkitchen from './bigkitchen.js';


const house = (f, o) => ({ f, kind: 'house', ...o }); const flats = (f, o) => ({ f, ...o });
const works = (f, chimney, o) => ({ f, kind: 'works', chimney, ...o }); const bunker = (n, o) => ({ f: Array(n).fill(1), kind: 'bunker', ...o });

/** A floating island with a level top, and a plank bridge from its edge to `to`. */
const islet = (cx, half, y, to, ty) => (T, x0, x1, o) => {
  const n = noise1(o, 40); const m = x0 + cx;
  for (let i = -half; i <= half; i++) {
    const e = Math.sqrt(1 - (i * i) / (half * half)); const top = y + Math.round(Math.max(0, 0.2 - e) * 90); const low = y + 30 + Math.round(e * (150 + n(i + 900) * 110));
    T.rect(m + i, top, 1, low - top, 4); T.rect(m + i, top, 1, Math.min(58 + n(i) * 26, low - top), 1);
  }
  const a = m + (to > cx ? half - 14 : 14 - half); const b = x0 + to; const s = b > a ? 1 : -1;
  for (let x = a; x !== b; x += s) T.rect(x, Math.round(y + 4 + ((ty - y - 4) * (x - a)) / (b - a)), 1, 12, 5);
};
/** A great cavern over the floor at y, `high` at its middle. */
const cavern = (y, high) => (T, x0, x1, o) => {
  const n = noise1(o, 46); const half = (x1 - x0) / 2 - 20;
  for (let i = -half; i <= half; i++) { const e = (i / half) * (i / half) * (i / half) * (i / half); const top = Math.round(y - (high * (1 - e) + 90 * e) - n(i + 1500) * 26); T.rect(x0 + 20 + half + i, top, 1, y - top, 0); }
};

/** A soap bar at each end to climb into a boat from, down to the bottom so that no boat slips under it, with a ramp up through a gap in the plank. */
const landings = (T, x0, x1) => {
  for (const [x, d] of [[x0 + 20, 1], [x1 - 20, -1]]) {
    const bar = (a, y, w, h, v) => T.rect(d > 0 ? x + a : x - a - w, y, w, h, v);
bar(8, 1300, 72, 34, 0); bar(100, T.h - 88, 110, 88, 7);
    for (let i = 0; i <= 135; i++) bar(4 + i, 1310 + Math.round(i * 0.755), 1, 12, 2);
  }
};

/** The new stretches of battlefield of each map, and what stands on them. The fields are explained in wide.js. */
const FRONTS = {
  bigkitchen: { cuts: [{ at: 640, w: 1150, y: 1540, lots: [house([2, 2]), works([1, 2, 3], 2)] }, { at: 4318, w: 1150, y: 1540, lots: [flats([3, 4, 2]), bunker(2)] }] },
  fort: { cuts: [{ at: 1340, w: 1100, y: 1180, lake: { water: 560, v: 12 } }, { at: 1341, w: 400, y: 1180, flat: true, lots: [house([2, 2])] }, { at: 3659, w: 400, y: 1180, flat: true, lots: [house([2, 2], { flip: true })] }, { at: 3660, w: 1100, y: 1180, lake: { water: 560, v: 12 } }] },
  meadow: { cuts: [{ at: 12, w: 950, art: 1184, y: 1250, lots: [house([2, 1]), flats([2, 3])] }, { at: 2062, w: 1340, y: 1252, clear: [1100, 1250], lake: { water: 800, v: 4 } }, { at: 4522, w: 850, clear: [1100, 1249], y: 1251, lots: [works([2, 3], 3), bunker(1)] }] },
  peaks: { cuts: [{ at: 290, w: 1200, art: -30, y: 1460, lots: [house([2, 2, 1]), flats([3, 2])] }, { at: 4600, w: 1200, art: -30, y: 1456, lots: [bunker(2), flats([2, 4, 3])] }] },
  canyon: { cuts: [{ at: 830, w: 1100, y: 1280, lots: [works([2, 2, 1], 2), house([2, 2])] }, { at: 4190, w: 1260, y: 1280, clear: [1150, 1278], lake: { water: 800, v: 5 } }] },
  sky: { cuts: [{ at: 2, w: 1150, y: 1000, flat: true, land: islet(490, 480, 1000, 1290, 1006), span: [40, 940], lots: [house([2, 1]), flats([2, 3])] }, { at: 4797, w: 1150, y: 1000, flat: true, land: islet(660, 480, 1000, -140, 1006), span: [210, 1110], lots: [works([1, 2], 2), flats([2, 2])] }] },
  moon: { cuts: [{ at: 660, w: 1100, y: 1300, lots: [works([2, 3], 3), bunker(2)] }, { at: 2985, w: 1100, y: 1300, lots: [flats([2, 3, 2]), bunker(2)] }] },
  caves: { cuts: [{ at: 1250, w: 1200, y: 1050, skip: [4, 5, 6], span: [130, 1070], land: cavern(1050, 440), lots: [flats([2, 3]), house([2, 2, 1])] }, { at: 3325, w: 1200, y: 1050, skip: [4, 5, 6], span: [130, 1070], land: cavern(1050, 440), lots: [flats([2, 3, 1]), bunker(2)] }] },
  pond: { cuts: [{ at: 225, w: 1100, y: 540, lots: [house([2, 2]), works([2, 3, 1], 2)] }, { at: 1200, w: 400, flat: true }, { at: 4548, w: 1100, y: 600, lots: [flats([3, 2, 3]), bunker(2)] }] },
  volcano: { cuts: [{ at: 165, w: 1150, art: -30, y: 1516, lots: [house([2, 3]), bunker(3)] }, { at: 4435, w: 1150, art: -30, y: 1516, lots: [works([1, 2, 2], 2), flats([3, 2])] }] },
  castle: { cuts: [{ at: 1010, w: 1220, art: -30, y: 1378, lake: { water: 800, v: 8 } }, { at: 3225, w: 1150, y: 1376, lots: [house([2, 3, 2]), bunker(2)] }] },
  cage: { cuts: [{ at: 1900, w: 1100, y: 1480, lots: [flats([3, 2]), works([1, 2, 2], 1)] }, { at: 2730, w: 1100, y: 1480, lots: [house([2, 2, 1]), flats([2, 3])] }] },
  isles: { cuts: [{ at: 1890, w: 850, y: 1310, lots: [house([2, 1]), flats([2, 2])] }, { at: 2085, w: 1000, skip: [7], land: landings }, { at: 3110, w: 850, y: 1310, lots: [works([1, 2], 2), house([2, 2])] }] },
  toadstool: { cuts: [{ at: 8, w: 1200, art: -400, y: 1559, lots: [house([2, 3, 2]), bunker(2)] }, { at: 4592, w: 1200, art: -400, y: 1560, lots: [flats([2, 4]), house([2, 2, 1])] }] },
  donut: { cuts: [{ at: 655, w: 1150, y: 1400, art: 790, lots: [works([2, 3, 2], 1), house([2, 2])] }, { at: 4320, w: 1200, y: 1400, clear: [1250, 1399], lots: [flats([4, 3]), works([2, 1, 1], 2)] }] },
};
const all = { bigkitchen, trenches, fort, meadow, peaks, canyon, sky, moon, caves, pond, volcano, castle, cage, isles, toadstool, donut };
export const MAPS = Object.fromEntries(Object.entries(all).map(([id, m]) => [id, FRONTS[id] ? widen(m, FRONTS[id]) : m]));
