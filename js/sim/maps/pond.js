import { rnd, rint } from '../core.js';
import { ICE } from '../terrain.js';
import { INK, box, ell, poly, line } from '../../draw.js';
import { noise1 } from './lib.js';

// Cell colours, from the theme's `mats`.
const SHEET = 4; const BLOCK = 5; const WOODEN = 6; const SHELF = 7; const PILLAR = 8; const RED = 9; const WHITE = 10; const STONE = 11; const THIN = 12;
const TOP = 600; const UNDER = 656; const BED = 1330;
const STACKS = [580, 1600, 2950, 3950];
const PLATES = [1340, 2030, 2560, 3690];
const PLATE_W = 96;
const HOLES = [[1100, 124], [3450, 124], [1950, 76], [3140, 76]]; // geysers, then fishing holes
const IGLOOS = [760, 2290, 3300];

function ramp(T, x0, y0, x1, y1, v, thick = 14) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) T.circle(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, thick / 2, v);
}
/** Stairs whose foot hangs above the floor, so hamsters can walk under them. */
function stairs(T, x0, y0, x1, y1, v) {
  ramp(T, x0, y0 - 36, x1, y1, v, 12);
  T.rect(x1 > x0 ? x0 - 30 : x0, y0 - 42, 30, 12, v);
}

/** Shoots a hamster up through the hole above and drops it softly beside it. */
function spout(sim, g, h) {
  h.vx = g.dir * 0.6; h.vy = -17; h.ground = false; h.tumble = false; h.soft = true; h.slide = 0;
  sim.emit('fx', { x: g.x, y: g.y, n: 30, col: ['#bfeaff', '#fff', '#6fc0ff'], v: [1, 5], up: 4, g: 0.15, say: 'Whoosh!', sfx: 'splash' });
}
const geyser = {
  label: 'Ride geyser',
  step(sim, g) { if (!sim.T.solid(g.x - 16, g.y + 16) && !sim.T.solid(g.x + 16, g.y + 16)) g.gone = true; },
  use(sim, g, h) { spout(sim, g, h); return true; },
  between(sim, g) {
    if (sim.s.turn % 2) return false;
    const on = sim.alive().filter((h) => h.ground && Math.abs(h.x - g.x) < 24 && Math.abs(h.y - g.y) < 16);
    for (const h of on) spout(sim, g, h);
    return on.length > 0;
  },
  draw(c, g, view) {
    const t = view.time;
    poly(c, [[-30, 13], [-18, 1], [-9, 8], [9, 8], [18, 1], [30, 13]], '#7fa8c9', INK, 2);
    ell(c, 0, 8, 12, 4, '#1c6fa8', INK, 1.4);
    for (let i = 0; i < 5; i++) { const p = (t * 0.8 + i / 5) % 1; ell(c, Math.sin(i * 2.4 + t) * 9, 6 - p * 46, 4 - p * 2.5, 5 - p * 3, `rgba(190,235,255,${0.85 - p * 0.8})`, null); }
  },
};

function fish(c, x, y, k, col, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -k : k, k);
  poly(c, [[-18, 0], [-32, -11], [-28, 0], [-32, 11]], col, 'rgba(8,30,50,.6)', 2);
  ell(c, 0, 0, 22, 12, col, 'rgba(8,30,50,.6)', 2); ell(c, 12, -3, 3.4, 3.4, '#fff', null); ell(c, 13, -3, 1.7, 1.7, INK, null);
  c.restore();
}

export default {
  name: 'Frozen Pond', theme: 'pond', w: 4600, h: 1500, big: 1, waterStep: 80,
  text: 'Northern lights over thin ice. Geysers lift you from the sunken caves, and thin plates crack.',
  colors: {
    sky: ['#071233', '#1d4a63'], far: ['#173a55', '#0f2740'], soil: ['#2c5a6e', '#22485c'], top: '#8fd8d0', top2: '#4a93a0', water: '#0b4a70', sun: '#e9f6ff', shape: 'stars',
    mats: {
      4: ['#79bfe6', '#f4fcff', (x, y) => ((x + y * 2) % 89 < 7 ? 1.16 : (x * 2 - y + 6000) % 131 < 3 ? 1.25 : y > 632 ? 0.82 : 1)],
      5: ['#dbe9fb', '#ffffff', (x, y) => (y % 17 < 2 || (x + (y / 17 | 0) * 13) % 30 < 2 ? 0.76 : 1)],
      6: ['#7a4d36', '#b9845a', (x, y) => (y % 13 < 2 || (x + (y / 13 | 0) * 37) % 71 < 2 ? 0.66 : 1)],
      7: ['#3f7fa8', '#bfeaff', (x, y) => ((x + y) % 41 < 9 ? 1.15 : (x * 3 + y * 7) % 101 < 9 ? 0.85 : 1)],
      8: ['#5aa3cf', '#dff5ff', (x) => (x % 29 < 6 ? 1.2 : x % 29 > 22 ? 0.84 : 1)],
      9: ['#d9453c', '#ff9d8a'],
      10: ['#eef2f5', '#ffffff'],
      11: ['#52607a', '#c7d6ea', (x, y) => (y % 26 < 3 || (x + (y / 26 | 0) * 23) % 48 < 3 ? 0.7 : 1)],
      12: ['#cdeefc', '#ffffff', (x, y) => ((x * 2 + y * 3) % 23 < 3 ? 0.86 : 1)],
      20: ['#a3e2f2', '#f4fdff', (x, y) => ((x + y) % 46 < 6 ? 1.14 : 1)],
    },
    paint(c, n, w, h) {
      if (!n) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#050b26'); g.addColorStop(0.6, '#123255'); g.addColorStop(1, '#245a6e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + (i % 8) / 11})`; c.fillRect((i * 733) % w, (i * 389) % (h * 0.75), 1 + (i % 3 === 0), 1 + (i % 3 === 0)); }
        // Northern lights: curtains of thin strokes.
        for (const [base, col, amp] of [[0.22, '90,255,170', 60], [0.34, '120,190,255', 44], [0.15, '200,120,255', 36]]) {
          for (let x = 0; x < w; x += 5) {
            const y = h * base + Math.sin(x * 0.006 + base * 40) * amp + Math.sin(x * 0.017) * 20; const l = 90 + Math.sin(x * 0.031 + amp) * 40 + Math.sin(x * 0.09) * 20;
            const q = c.createLinearGradient(0, y - l, 0, y + 20); q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.85, `rgba(${col},${0.22 + Math.sin(x * 0.045) * 0.1})`); q.addColorStop(1, `rgba(${col},0)`);
            c.fillStyle = q; c.fillRect(x, y - l, 5, l + 20);
          }
        }
        ell(c, w * 0.83, h * 0.16, 34, 34, '#eef8ff', null); ell(c, w * 0.83 + 13, h * 0.16 - 7, 28, 28, '#0b1a3a', null);
        return;
      }
      const base = h * (n === 1 ? 0.62 : 0.7); c.fillStyle = n === 1 ? '#163a58' : '#0c2238';
      c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) c.lineTo(x, base - (n === 1 ? Math.abs(((x / 290) % 1) - 0.5) * 150 : 0) + Math.sin(x * 0.013 + n) * 14);
      c.lineTo(w, h); c.fill();
      if (n === 2) for (let i = 0; i < 40; i++) { const x = i * 34 + ((i * 53) % 23); const y = base + Math.sin(x * 0.013 + 2) * 14 + 6; const s = 34 + ((i * 29) % 40); poly(c, [[x - s * 0.32, y], [x, y - s], [x + s * 0.32, y]], '#0c2238', null); }
    },
  },
  gear: [{ kind: 'pondGeyser', x: 1100, y: BED - 12, dir: 1 }, { kind: 'pondGeyser', x: 3450, y: BED - 12, dir: 1 }],
  parts: { pondGeyser: geyser },
  setup(sim) { sim.s.map.ice = PLATES.map(() => 0); },
  make(T, o) {
    const bump = noise1(o, 90); const bed = noise1(o, 110);
    // The lake bed, with hills and two deep pools.
    for (let x = 0; x < T.w; x++) {
      let y = BED - Math.max(0, bed(x) - 0.45) * 130;
      for (const g of this.gear) if (Math.abs(x - g.x) < 90) y = BED;
      if (x > 1870 && x < 2830) y = BED;
      if ((x > 1290 && x < 1345) || (x > 3170 && x < 3225)) continue;
      for (let j = Math.round(y); j < T.h; j++) T.mask[j * T.w + x] = 1;
    }
    // The ice sheet, with snow drifts.
    for (let x = 230; x < 4200; x++) {
      const y = Math.round(TOP - Math.max(0, bump(x) - 0.5) * 22);
      for (let j = y; j < UNDER; j++) T.mask[j * T.w + x] = SHEET;
    }
    for (const [x0, x1] of [[1180, 1270], [1710, 1890], [2660, 2860]]) for (let x = x0; x < x1; x++) for (let j = TOP - 14; j < TOP + 9; j++) if (T.at(x, j)) T.mask[j * T.w + x] = ICE;
    // Icicles under it.
    for (let x = 300; x < 4150; x += rint(o, 60, 130)) { const l = rint(o, 10, 30); for (let j = 0; j < l; j++) T.rect(x + (j * 7) / l, UNDER + j, 14 - (j * 14) / l, 1, ICE); }

    // Shelves of blue ice make the sunken caves.
    const shelf = (x0, x1, y) => { T.rect(x0, y, x1 - x0, 18, SHELF); T.circle(x0, y + 9, 9, SHELF); T.circle(x1, y + 9, 9, SHELF); for (let x = x0 + 30; x < x1 - 20; x += rint(o, 40, 90)) T.circle(x, y + 12, rint(o, 8, 13), SHELF); };
    for (const cx of STACKS) for (const y of [1150, 970, 790]) shelf(cx - 230 - rint(o, 0, 30), cx + 230 + rint(o, 0, 30), y);
    shelf(1830, 2720, 790); shelf(1850, 2700, 970); shelf(3620, 3760, 790);
    for (const cx of STACKS) {
      stairs(T, cx - 160, BED, cx + 40, 1156, WOODEN); T.rect(cx - 56, 1150, 90, 34, 0);
      stairs(T, cx + 160, 1150, cx - 40, 976, WOODEN); T.rect(cx - 34, 970, 90, 34, 0);
      stairs(T, cx - 160, 970, cx + 40, 796, WOODEN); T.rect(cx - 56, 790, 90, 34, 0);
      stairs(T, cx + 160, 790, cx - 40, 606, WOODEN); T.rect(cx - 40, TOP - 30, 108, UNDER - TOP + 62, 0);
    }
    // Hatches through the long caves.
    for (const [x, y] of [[2140, 790], [2420, 970]]) T.rect(x, y - 4, 76, 40, 0);
    // Pillars of old ice with a way through at the bottom and at each floor.
    for (const [x, y0] of [[830, UNDER], [1350, 1010], [3200, 1010], [3640, 808]]) {
      for (let y = y0; y < BED + 6; y++) { const k = Math.abs(y - (y0 + BED) / 2) / ((BED - y0) / 2); T.rect(x - 16 - k * k * 20, y, 32 + k * k * 40, 1, PILLAR); }
      T.rect(x - 50, BED - 56, 100, 56, 0);
    }
    // Ledges around the pillars so the geysers are not the only way.
    shelf(840, 960, 1180); shelf(3630, 3710, 1180);

    // Fishing holes and geyser holes go right through the sheet.
    for (const [x, w] of HOLES) T.rect(x - w / 2, TOP - 30, w, UNDER - TOP + 62, 0);
    // Thin plates that look like ice, but are not to be trusted.
    for (const x of PLATES) { T.rect(x - PLATE_W / 2, TOP - 30, PLATE_W, UNDER - TOP + 62, 0); T.rect(x - PLATE_W / 2 - 2, TOP, PLATE_W + 4, 12, THIN); }

    // Igloos.
    for (const cx of IGLOOS) {
      for (let x = -112; x <= 112; x++) {
        const out = Math.round(98 * Math.sqrt(1 - (x * x) / 12544));
        const inn = Math.abs(x) < 90 ? Math.round(72 * Math.sqrt(1 - (x * x) / 8100)) : 0;
        T.rect(cx + x, TOP - out, 1, out - inn, BLOCK);
        T.rect(cx + x, TOP - 2, 1, 4, BLOCK);
      }
      T.rect(cx - 114, TOP - 44, 44, 42, 0); T.rect(cx + 70, TOP - 44, 44, 42, 0);
    }

    // The wreck on the bottom: a hold, a deck with a hatch, and a cabin at the stern.
    ramp(T, 1960, 1196, 2040, BED + 4, WOODEN, 20); ramp(T, 2760, 1196, 2680, BED + 4, WOODEN, 20);
    T.rect(1960, 1220, 800, 16, WOODEN);
    T.rect(1975, 1245, 80, 48, 0); T.rect(2665, 1245, 80, 48, 0);
    stairs(T, 2180, BED, 2350, 1226, WOODEN); T.rect(2256, 1220, 88, 16, 0);
    for (const x of [2530, 2700]) { T.rect(x, 1104, 16, 116, WOODEN); T.rect(x, 1162, 16, 58, 0); }
    T.rect(2510, 1092, 226, 14, WOODEN);
    stairs(T, 2330, 1220, 2480, 1100, WOODEN);
    for (const x of [2090, 2420, 2620]) if (rnd(o) < 0.8) { T.circle(x, BED - 17, 17, WOODEN); T.rect(x - 17, BED - 17, 34, 17, WOODEN); }

    // The pier on a rocky shore.
    for (let x = 0; x < 232; x++) T.rect(x, x < 40 ? TOP + 40 - x : TOP, 1, T.h, x < 232 ? STONE : 1);
    T.rect(30, 540, 300, 16, WOODEN); T.rect(30, 556, 290, 46, STONE);
    ramp(T, 322, 547, 420, 606, WOODEN, 14);
    for (const x of [96, 316]) { T.rect(x, 470, 60, 8, WOODEN); }
    T.rect(140, 516, 40, 24, RED); T.rect(270, 508, 30, 32, WOODEN);

    // The lighthouse on its rock.
    for (let x = 4196; x < T.w; x++) T.rect(x, TOP - (x > 4560 ? (x - 4560) * 1.5 : 0), 1, T.h, STONE);
    for (const x of [4300, 4480]) { T.rect(x, 250, 18, 350, WHITE); T.rect(x, 330, 18, 80, RED); T.rect(x, 490, 18, 50, RED); for (const f of [600, 480, 360]) T.rect(x, f - 54, 18, 54, 0); }
    for (const y of [480, 360]) T.rect(4256, y, 286, 14, WHITE);
    stairs(T, 4392, 600, 4470, 486, WOODEN); T.rect(4384, 480, 84, 14, 0);
    stairs(T, 4418, 480, 4328, 366, WOODEN); T.rect(4332, 360, 84, 14, 0);
    T.rect(4270, 250, 258, 14, RED);
    stairs(T, 4392, 360, 4484, 256, WOODEN); T.rect(4400, 250, 80, 14, 0);
    // Ledge from the sheet to the pier, and standing room on the geysers.
    for (const g of this.gear) T.rect(g.x - 30, g.y - 30, 60, 41, 0);
    T.rect(1400, TOP - 26, 70, 26, BLOCK); T.rect(3050, TOP - 22, 56, 22, RED);
  },
  between(sim) {
    const s = sim.s; let any = false;
    for (let i = 0; i < PLATES.length; i++) {
      const x = sim.map.X(PLATES[i]);
      if (s.map.ice[i] > 1) continue;
      if (!sim.alive().some((h) => h.ground && Math.abs(h.x - x) < PLATE_W / 2 + 4 && Math.abs(h.y + 11 - TOP) < 16)) continue;
      s.map.ice[i]++;
      any = true;
      if (s.map.ice[i] === 1) sim.emit('fx', { x, y: TOP, n: 8, col: ['#fff', '#bfeaff'], say: 'Creak...', shake: 3 });
      else {
        for (let a = x - PLATE_W / 2 + 6; a <= x + PLATE_W / 2 - 6; a += 12) sim.crater(a, TOP + 6, 10);
        sim.emit('fx', { x, y: TOP, n: 22, col: ['#fff', '#cdeefc', '#6fc0ff'], v: [1, 4], g: 0.18, say: 'CRACK!', shake: 8 });
      }
    }
    return any;
  },
  back(c, view) {
    const t = view.time;
    const r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    // The sunken world.
    const g = c.createLinearGradient(0, TOP, 0, 1500); g.addColorStop(0, '#1f6d94'); g.addColorStop(0.35, '#13496e'); g.addColorStop(1, '#071d36');
    r(0, TOP + 6, 4600, 900, g); r(0, TOP + 6, 4600, 3, 'rgba(190,240,255,.55)');
    for (const x of [1100, 1950, 3140, 3450, 580, 1600, 2950, 3950, ...PLATES]) poly(c, [[x - 46, TOP + 8], [x + 46, TOP + 8], [x + 150, 1100], [x - 40, 1100]], 'rgba(170,230,255,.09)', null);
    for (let x = 60; x < 4600; x += 118) {
      const h = 60 + ((x * 37) % 130); const pts = [];
      for (let i = 0; i <= 6; i++) pts.push([x + Math.sin(i * 1.1 + x + t) * 9 * (i / 6), 1335 - (h * i) / 6]);
      line(c, pts, x % 3 ? 'rgba(40,150,110,.55)' : 'rgba(70,120,80,.5)', 8);
    }
    for (let i = 0; i < 34; i++) {
      const dir = i % 2 ? 1 : -1; const x = (((i * 613 + dir * t * (10 + (i % 5) * 6)) % 4700) + 4700) % 4700 - 50; const y = 720 + ((i * 271) % 540);
      fish(c, x, y + Math.sin(t + i) * 8, 0.55 + (i % 4) * 0.18, ['rgba(255,170,90,.55)', 'rgba(150,220,255,.45)', 'rgba(255,130,150,.5)', 'rgba(190,240,140,.45)'][i % 4], dir < 0);
    }
    for (let i = 0; i < 40; i++) ell(c, (i * 431) % 4600, 1320 - ((t * 24 + i * 97) % 640), 2 + (i % 3), 2 + (i % 3), null, 'rgba(220,245,255,.4)', 1.4);
    // The wreck: its belly, portholes, mast and torn sail.
    poly(c, [[1950, 1190], [2770, 1190], [2690, 1338], [2030, 1338]], '#4a2f2c', '#2a1a1c', 4);
    for (let y = 1250; y < 1330; y += 22) line(c, [[1990, y], [2730, y]], '#38221f', 3);
    for (let x = 2140; x < 2640; x += 120) { ell(c, x, 1278, 17, 17, '#8fd8d0', '#c9a45a', 5); }
    r(2545, 1106, 156, 114, '#6b4432'); box(c, 2592, 1128, 62, 40, 8, '#8fd8d0', '#c9a45a', 5);
    line(c, [[2130, 1218], [2160, 1000]], '#4a2f2c', 14); line(c, [[2080, 1040], [2250, 1062]], '#4a2f2c', 8);
    poly(c, [[2092, 1046], [2236, 1064], [2214, 1150], [2190, 1122], [2160, 1168], [2140, 1126], [2104, 1140]], 'rgba(225,215,190,.75)', '#4a2f2c', 2);
    // Lighthouse walls and lamp room.
    r(4310, 264, 180, 336, '#e8d8c0'); for (const y of [340, 490]) r(4310, y, 180, 56, '#d97a6a');
    for (const [x, y] of [[4380, 520], [4380, 390], [4380, 285]]) box(c, x, y, 36, 46, 18, '#ffe89a', '#7a5a48', 4);
    // The lamp on the gallery, under its red cap.
    for (const x of [4352, 4444]) r(x, 190, 8, 62, '#4a3a44');
    poly(c, [[4330, 192], [4398, 142], [4466, 192]], '#d9453c', INK, 3); box(c, 4384, 204, 28, 30, 8, '#ffe27a', INK, 2.5); line(c, [[4398, 142], [4398, 122]], INK, 4); r(4394, 234, 8, 18, '#4a3a44');
    // The pier: posts, a hut roof and a lantern.
    for (const x of [250, 330, 400]) { r(x, 556, 12, 100, '#3f2a26'); }
    line(c, [[100, 540], [100, 440], [200, 440], [200, 540]], '#5a3a2c', 8); poly(c, [[84, 446], [150, 398], [216, 446]], '#8a4a3a', INK, 3);
    line(c, [[310, 540], [310, 460]], '#3f2a26', 6); ell(c, 310, 452, 11, 13, '#ffd76a', INK, 2); ell(c, 310, 452, 34, 34, 'rgba(255,215,106,.18)', null);
    // Fishing rods by the holes.
    for (const x of [1950, 3140]) { line(c, [[x - 84, TOP], [x - 70, TOP - 62], [x - 4, TOP - 70]], '#c9a45a', 4); line(c, [[x - 4, TOP - 70], [x, TOP + 76]], 'rgba(230,240,255,.8)', 1.5); fish(c, x, TOP + 88, 0.5, '#ffb25a', false); }
    // A warm light inside every igloo.
    for (const x of IGLOOS) { c.beginPath(); c.ellipse(x, TOP + 2, 92, 78, 0, Math.PI, 0); c.fillStyle = '#9db8dd'; c.fill(); for (const [dy, hw] of [[20, 88], [40, 78], [60, 58]]) line(c, [[x - hw, TOP - dy], [x + hw, TOP - dy]], '#86a0c8', 2); ell(c, x, TOP - 28, 44, 34, 'rgba(255,200,110,.55)', null); ell(c, x, TOP - 28, 22, 18, 'rgba(255,230,150,.8)', null); }
  },
  wideFront: true,
  front(c, view) {
    const { X } = view.sim.map; const L = X(4398);
    const t = view.time; const s = view.sim.s;
    // Fish caught in the old pillars.
    c.globalAlpha = 0.45;
    for (const [x, y] of [[830, 900], [830, 1120], [1350, 1150], [3200, 1130], [3640, 1040]]) if (view.sim.T.solid(X(x), y)) fish(c, X(x), y, 0.62, '#ffd0a0', y % 3 === 0);
    c.globalAlpha = 1;
    // The lamp sweeps the night.
    const a = Math.sin(t * 0.7) * 0.22;
    for (const side of [Math.PI + a, a * 0.4]) poly(c, [[L, 218], [L + Math.cos(side - 0.07) * 700, 218 + Math.sin(side - 0.07) * 700], [L + Math.cos(side + 0.07) * 700, 218 + Math.sin(side + 0.07) * 700]], 'rgba(255,240,170,.13)', null);
    PLATES.map(X).forEach((x, i) => {
      if (s.map.ice?.[i] !== 1 || !view.sim.T.solid(x, TOP + 6)) return;
      for (const [dx, k] of [[-26, 1], [4, -1], [28, 1]]) line(c, [[x + dx, TOP], [x + dx + 8 * k, TOP + 5], [x + dx - 2 * k, TOP + 8], [x + dx + 6 * k, TOP + 12]], '#1c5a80', 2.2);
      line(c, [[x - 30, TOP + 4], [x + 30, TOP + 6]], '#1c5a80', 1.4);
    });
  },
};
