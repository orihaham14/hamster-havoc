// The light sources each map paints: lanterns, windows, torches, lava, crystals, glowing caps.
// Also live things that burn or glow. Explosions and shots light themselves in particles.js.
import { MAX_LIGHTS } from './gl.js';

/** Lights kept free for explosions. */
const SPARE = 6;
const GLOW = ['#4fe3ff', '#ff6fc8', '#8dff6a']; // crystals
const RINGS = ['#7ef0ff', '#ffb0f0', '#c8ff7e']; // fairy rings

// A lamp is [x, y, reach, colour, brightness, flicker (0..1), height]
const L = (x, y, reach, col, power, flicker = 0, z = 30) => ({ x, y, reach, col, power, flicker, z });
const both = (list, w) => list.concat(list.map((l) => ({ ...l, x: w - l.x })));

const MAPS = {
  meadow: () => [L(3280, 1116, 130, '#ffd26a', 0.7, 0.3), L(2550, 1310, 190, '#ffb060', 0.35), L(1350, 1335, 190, '#ffb060', 0.35), L(3100, 1330, 190, '#ffb060', 0.35)],
  bigkitchen: () => [
    L(1980, 1372, 270, '#ff8a2a', 1.3, 0.6), L(2340, 1372, 270, '#ff8a2a', 1.3, 0.6), L(2160, 1100, 210, '#ffb050', 0.5, 0.3), L(360, 420, 300, '#cfefff', 0.7, 0, 60), L(360, 1000, 260, '#cfefff', 0.45, 0, 60),
    L(2720, 240, 420, '#fff2d0', 0.6, 0, 90), L(3010, 240, 420, '#fff2d0', 0.6, 0, 90), L(1360, 1060, 260, '#ffd090', 0.45), L(3680, 1060, 260, '#ffd090', 0.45),
  ],
  fort: () => both([
    ...[[660, 864], [360, 984], [1150, 1100], [420, 734]].map(([x, y]) => L(x, y, 230, '#ffc25a', 1.1, 0.35)),
    L(432, 1140, 170, '#ffd23f', 0.8, 0.3),
    ...[[352, 862], [592, 862], [832, 862], [1072, 862], [352, 630]].map(([x, y], i) => L(x, y, 120, ['#ffd23f', '#ff7eb6', '#7ed957', '#6fc0ff'][i % 4], 0.6, 0.2, 18)),
    ...[1410, 1790, 2170].map((x) => L(x, 1286, 150, '#ffd678', 0.9, 0.4)),
  ], 5000),
  peaks: () => [
    L(2238, 1283, 190, '#ffd070', 0.9, 0.15), L(2608, 1285, 190, '#ffd070', 0.9, 0.15), L(2568, 1393, 170, '#ffd070', 0.8, 0.15), L(2278, 1178, 170, '#ffd070', 0.8, 0.15), L(2418, 1085, 150, '#ffd070', 0.8, 0.15), L(2325, 1424, 250, '#ff8a2a', 1.4, 1),
    L(1100, 1190, 240, '#8fdcff', 0.7, 0.1), L(1320, 1190, 240, '#8fdcff', 0.7, 0.1), L(3570, 1215, 220, '#8fdcff', 0.7, 0.1), L(3730, 1215, 220, '#8fdcff', 0.7, 0.1),
  ],
  canyon: () => [
    ...[[406, 756, 2], [1226, 928, 2], [3606, 928, 2], [4346, 696, 3]].flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => L(x + i * 150 + 15, y + 18, 130, '#ffc45a', 0.6, 0.15))),
    ...Array.from({ length: 14 }, (_, i) => L(1267 + i * 190, 1410, 180, '#ffb84a', 1.1, 0.4)),
    L(2420, 1105, 120, '#ffe0a0', 0.3), L(100, 630, 120, '#ffe0a0', 0.3),
  ],
  sky: () => [L(2300, 306, 150, '#ffe0a0', 0.5), L(2500, 306, 150, '#ffe0a0', 0.5), L(285, 1066, 180, '#ffc070', 0.5, 0.2), L(4515, 1066, 180, '#ffc070', 0.5, 0.2), L(2410, 975, 120, '#ffe0a0', 0.4)],
  moon: () => [
    ...[2072, 2292, 2512, 2732].map((x) => L(x, 1240, 170, '#6fdcff', 0.8, 0.2)), L(2110, 1120, 160, '#8dff9a', 0.6, 0.2), L(2550, 1120, 160, '#6fdcff', 0.6, 0.2), L(2430, 1000, 190, '#a0c8ff', 0.6),
    L(1690, 1246, 140, '#8dff6a', 0.8, 0.3), L(2910, 1246, 140, '#8dff6a', 0.8, 0.3), L(440, 880, 190, '#9be8ff', 0.8), L(440, 1120, 190, '#9be8ff', 0.8), L(440, 636, 130, '#ff5d5d', 0.9, 0.9), L(3300, 786, 250, '#8fffe6', 1.0, 0.25), L(3018, 1191, 100, '#5fe8ff', 0.8),
  ],
  caves: () => [
    ...[[320, 400], [900, 400], [1300, 462], [2000, 330], [2650, 330], [3150, 462], [3700, 380], [4200, 380], [650, 992], [1300, 850], [2200, 992], [3100, 830], [3850, 992], [600, 1360], [1300, 1502], [2300, 1330], [3300, 1502], [4000, 1360]].map(([x, y]) => L(x, y, 300, '#ffc461', 1.25, 0.3)),
    ...[2180, 4180].map((x) => L(x + 36, 110, 130, '#ffd978', 0.8, 0.2)),
    L(2150, 1700, 260, '#3fd8e8', 0.7, 0.2), L(2450, 1700, 260, '#3fd8e8', 0.7, 0.2),
  ],
  pond: () => [
    ...[760, 2290, 3300].map((x) => L(x, 572, 220, '#ffc46e', 1.1, 0.2)),
    L(310, 452, 230, '#ffd76a', 1.1, 0.3), L(4398, 219, 380, '#ffe9a0', 1.4, 0.1, 60), L(4398, 543, 150, '#ffe89a', 0.7), L(4398, 413, 150, '#ffe89a', 0.7), L(4398, 308, 150, '#ffe89a', 0.7),
    // Northern lights on the ice.
    ...[[1200, '#5affaa'], [2500, '#78beff'], [3700, '#c878ff']].map(([x, col]) => L(x, 260, 640, col, 0.35, 0.15, 200)),
  ],
  volcano: () => [
    L(2300, 640, 430, '#ff8a2a', 1.6, 0.35, 60), L(2197, 1330, 260, '#ff6a20', 1.3, 0.4), L(2421, 1330, 240, '#ff6a20', 1.2, 0.4), L(2300, 1465, 300, '#ffb040', 0.9, 0.4),
    ...[1060, 3540].flatMap((x) => [L(x, 1735, 330, '#ff5a1e', 1.6, 0.3), L(x, 1560, 220, '#ff6a20', 0.8, 0.3)]),
    ...both([...[214, 500, 925].map((x) => L(x, 1434, 210, '#ff9a3a', 1.2, 0.9)), L(302, 1340, 130, '#ffd76a', 0.7, 0.15), L(302, 1444, 130, '#ffd76a', 0.7, 0.15)], 4600),
  ],
  castle: () => [],
  cage: () => [L(1400, 1412, 190, '#ffe0a0', 0.6, 0.15), L(1400, 1290, 150, '#ffd090', 0.35)],
  isles: () => both([L(640, 1180, 130, '#ffe9a8', 0.55, 0.15), L(760, 1180, 130, '#ffe9a8', 0.55, 0.15)], 5000),
  toadstool: () => [
    ...[[720, 1420, 100, 0], [1090, 1250, 120, 1], [1460, 1080, 115, 2], [1810, 910, 120, 0], [1960, 1330, 100, 2], [820, 640, 130, 2], [2300, 720, 160, 1], [1900, 520, 105, 0], [2610, 520, 120, 2], [3280, 1350, 120, 1], [3680, 1130, 140, 0], [3420, 780, 130, 2], [3790, 600, 110, 1]]
      .map(([x, y, r, c]) => L(x, y + 8, r * 1.9, ['#ff6e82', '#be78ff', '#50f0dc'][c], 0.9, 0.15)),
    ...[[90, [1380, 1190, 1000, 800, 600]], [3950, [1380, 1190, 1000, 790, 590]]].flatMap(([x, floors]) => floors.map((y) => L(x + 230, y - 95, 200, '#ffc86e', 1.0, 0.3))),
    ...[[2960, 1108], [3055, 908], [2940, 708]].map(([x, y]) => L(x, y, 170, '#ffd278', 1.0, 0.2)),
    ...[[2835, 1201], [2880, 1001], [2825, 801]].map(([x, y]) => L(x, y, 190, '#ffe696', 0.7, 0.2)),
  ],
  donut: () => [
    ...[1290, 1530, 1700].flatMap((x) => [L(x, 670, 190, '#ffd9a0', 0.4), L(x, 1090, 190, '#ffd9a0', 0.4)]),
    L(3010, 1070, 260, '#ffc8e0', 0.45), L(3970, 900, 300, '#ffb8a8', 0.4), L(360, 700, 320, '#cfeaff', 0.35, 0, 80),
  ],
};

const cache = {};
const near = []; // reused every frame
let time = 0; let cx = 0; let cy = 0;
const byCamera = (a, b) => (a.x - cx) ** 2 + (a.y - cy) ** 2 - ((b.x - cx) ** 2 + (b.y - cy) ** 2);
function add(R, l, cap) {
  if (R.count >= cap) return;
  const k = l.flicker ? 1 + l.flicker * (0.13 * Math.sin(time * 11 + l.x) + 0.08 * Math.sin(time * 23.7 + l.y * 3)) : 1;
  R.light(l.x, l.y, l.reach * (0.5 + 0.5 * k), l.col, l.power * k, l.z);
}

/** Fires close together count as one bigger one. */
function fires(flames) {
  const cells = new Map();
  for (const f of flames) {
    const key = Math.floor(f.x / 90) * 1000 + Math.floor(f.y / 90); const c = cells.get(key);
    if (c) { c.x += f.x; c.y += f.y; c.n++; } else cells.set(key, { x: f.x, y: f.y, n: 1 });
  }
  return [...cells.values()].map((c) => L(c.x / c.n, c.y / c.n - 14, 120 + 18 * Math.min(c.n, 5), '#ff8a30', 0.8 + 0.2 * Math.min(c.n, 5), 1));
}

/** Calls R.light for what is near the camera, nearest first. */
export function lamps(R, view) {
  const s = view.sim.s; const id = R.mapId; const [left, top, w, h] = R.box;
  cx = left + w / 2; cy = top + h / 2; time = view.time;
  const cap = R.quality > 1 ? MAX_LIGHTS - SPARE : 8;
  // Fire first: it matters for the game.
  if (s.flames.length) for (const l of fires(s.flames).sort(byCamera).slice(0, cap >> 1)) add(R, l, cap);
  near.length = 0;
  for (const l of (cache[id] ??= (MAPS[id] || (() => []))())) near.push(l);
  for (const g of s.gear) {
    if (g.kind === 'burner' && g.on) near.push(L(g.x, g.y - 14, 190, '#4aa0ff', 1.4, 0.8));
    else if (g.kind === 'crystal') near.push(L(g.x, g.y - 8, 210, GLOW[g.c], 1.1, 0.25));
    else if (g.kind === 'fairyring') near.push(L(g.x, g.y - 4, 140, RINGS[g.pair % 3], 0.9, 0.3));
    else if (g.kind === 'bumper' && g.at !== undefined && s.tick - g.at < 14) near.push(L(g.x, g.y, 180, '#ffe14a', 1.2));
  }
  // The volcano's sea is lava.
  if (id === 'volcano') for (let x = Math.floor(left / 420) * 420 + 210; x < left + w + 420; x += 420) near.push(L(x, s.water - 12, 340, '#ff5a1e', 1.1, 0.35, 50));
  near.sort(byCamera);
  for (const l of near) add(R, l, cap);
}
