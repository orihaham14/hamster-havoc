import test from 'node:test';
import assert from 'node:assert/strict';
import { unreached } from './reach.js';
import { MAPS } from '../js/sim/maps.js';
import { FOAM } from '../js/sim/terrain.js';
import { rnd } from '../js/sim/core.js';
import { Sim } from '../js/sim/sim.js';
import { MAP_IDS } from '../js/sim/maps.js';
import { DEFAULT_TEAM, WEAPONS, ROLES, CORE } from '../js/sim/data.js';

const cfg = (map, seed, size = 4) => ({ map, seed, size, time: 30, teams: [0, 1].map(() => ({ name: 'x', roles: DEFAULT_TEAM.slice(0, size) })) });

/** A random but seeded player. Presses every kind of button. */
function player(seed) {
  let r = seed;
  const rand = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  const used = new Set();
  return Object.assign((sim) => {
    const s = sim.s; const out = [];
    if (s.phase === 'settle' || s.phase === 'over') return out;
    if (rand() < 0.04) out.push(['m', Math.floor(rand() * 3) - 1]);
    if (rand() < 0.02) out.push(['v', Math.floor(rand() * 3) - 1]);
    if (rand() < 0.01) out.push(['j']);
    if ((sim.usable() || sim.boardable()) && rand() < 0.05) out.push(['u']);
    if (s.pilot && rand() < 0.1) out.push(rand() < 0.1 ? ['x'] : ['t', Math.floor(rand() * 3600)]);
    if (!s.moved && rand() < 0.02) out.push(['s', Math.floor(rand() * s.hams.length)]);
    if (rand() < 0.02) {
      const h = sim.active; const all = [...CORE, ROLES[h.role].sig, ...(h.in ? Array(60).fill(s.weapon) : []), ...h.items, ...h.items, ...Object.keys(s.stock[s.team])];
      const w = all[Math.floor(rand() * all.length)];
      out.push(['w', w]);
      if (sim.canUse(w)) used.add(w);
      const foe = sim.alive(1 - s.team)[0] || h;
      out.push(['f', Math.floor(rand() * 1800), 20 + rand() * 80, 1 + rand() * 4, foe.x + rand() * 100 - 50, w === 'plank' ? h.y - 60 : foe.y - 60 * rand()]);
    }
    return out;
  }, { used });
}

const used = new Set(); let played = 0;
for (const map of MAP_IDS) {
  test(`${map}: two devices agree on a full match, and a rejoin stays in step`, () => {
    const c = cfg(map, 77 + map.length, ['bigkitchen', 'cage', 'castle', 'meadow', 'canyon'].includes(map) ? 8 : 4);
    if (map.length % 2) for (const q of c.teams) q.roles = DEFAULT_TEAM.slice().reverse().slice(0, c.size);
    const a = new Sim(c); let b = new Sim(c);
    assert.equal(a.s.hams.length, c.size * 2);
    for (const h of a.s.hams) assert.ok(a.T.fits(h.x, h.y, 11), 'spawn is clear');
    const p = player(101 + map.length * 7);
    let turn = 0; let ticks = 0; let wait = 0;
    while (a.s.phase !== 'over' && ticks < 60 * 60 * 60) {
      const cmds = p(a);
      a.step(cmds); b.step(JSON.parse(JSON.stringify(cmds)));
      a.takeEvents(); b.takeEvents(); ticks++;
      wait = a.s.phase === 'settle' ? wait + 1 : 0; assert.ok(wait < 880, `turn ${a.s.turn} does not end`);
      if (a.s.turn !== turn) {
        turn = a.s.turn;
        assert.equal(a.hash(), b.hash(), `turn ${turn}`);
        if (turn % 7 === 0) { b = new Sim(c, JSON.parse(JSON.stringify(a.save()))); assert.deepEqual(Buffer.compare(a.T.mask, b.T.mask), 0); }
      }
      for (const h of a.s.hams) assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy));
    }
    p.used.forEach((w) => used.add(w)); played++;
    assert.equal(a.s.phase, 'over', 'match ends');
    console.log(`  ${map}: ${a.s.turn} turns, ${a.s.round} rounds, ${(ticks / 3600).toFixed(1)} min, winner ${a.s.winner}, save ${JSON.stringify(a.s).length} bytes`);
  });
}
test('every weapon works: the few that chance left out of the matches are fired here', () => {
  const all = Object.keys(WEAPONS).filter((w) => !used.has(w) && !WEAPONS[w].hidden);
  assert.ok(all.length < 6 || played < MAP_IDS.length, `never used: ${all}`);
  for (const w of all) {
    const { sim, s, h } = lab(w); s.round = 9; h.role = Object.keys(ROLES).find((q) => ROLES[q].sig === w) || 'gunner'; h.hp = 50; s.digs = 5; const foe = s.hams.find((o) => o.team !== h.team); foe.x = h.x + 60;
    const twin = new Sim(cfg('bigkitchen', 4), JSON.parse(JSON.stringify(sim.save()))); assert.ok(sim.canUse(w), w); const before = sim.hash();
    const shot = ['f', 300, 60, 2, Math.round(h.x + 60), Math.round(h.y - 4)]; for (const m of [sim, twin]) { m.step([shot]); run(m, 700); } assert.notEqual(sim.hash(), before, w); assert.equal(sim.hash(), twin.hash(), w);
  }
});
test('junk commands from the network are harmless', () => {
  const s = new Sim(cfg('meadow', 5));
  const junk = [null, 5, 'm', ['m', 'x'], ['a', NaN, {}], ['t', 'q'], ['x', 1], ['u', {}], ['f'], ['f', {}, [], null, 'q', 1e99], ['w', '__proto__'], ['w', 'constructor'], ['s', -1], ['s', '__proto__'], ['s', 99], ['zz']];
  for (const j of junk) s.step([j]);
  assert.ok(Number.isFinite(s.active.x));
});

const { X } = MAPS.bigkitchen;
const run = (sim, n) => { for (let i = 0; i < n; i++) sim.step(); };
/** A match where the active hamster stands on open floor, holding one item. */
function lab(item) {
  const sim = new Sim(cfg('bigkitchen', 4)); const s = sim.s; const h = sim.active;
  s.props = []; s.crates = []; s.bowls = [];
  s.hams.filter((o) => o !== h).forEach((o, i) => { o.x = X(1300) + i * 30; o.y = 1528; o.ground = true; });
  Object.assign(h, { x: X(2250), y: 1528, ground: true, items: [item], role: 'gunner' }); s.weapon = item;
  return { sim, s, h };
}
test('a flying bomb turns toward the finger, and popping it hands the clock back', () => {
  const { sim, s } = lab('plane');
  sim.step([['f', 100, 100, 3, 0, 0]]); assert.ok(s.pilot);
  sim.step([['t', 450]]); run(sim, 12);
  const p = s.shotsFlying[0]; assert.equal(p.a, 450); assert.ok(p.vx > 2.8 && p.vy < -2.8);
  sim.step([['t', 0]]); run(sim, 25); assert.equal(p.a, 0);
  sim.step([['x']]); assert.equal(s.pilot, 0); assert.ok(s.timer <= 300); assert.equal(s.shotsFlying.length, 0);
});
test('foam becomes ground, never traps a hamster inside it, and fire makes it explode', () => {
  const { sim, s, h } = lab('foam'); const foe = s.hams.find((o) => o.team !== h.team);
  foe.x = X(2400); const hp = foe.hp;
  s.foams.push({ x: X(2400), y: 1520, n: 0 }); run(sim, 60);
  const count = () => sim.T.mask.reduce((a, v) => a + (v === FOAM ? 1 : 0), 0);
  const before = count(); assert.ok(before > 3000); assert.ok(sim.T.fits(foe.x, foe.y, 11)); assert.equal(foe.hp, hp);
  sim.flame(X(2365), 1490, 0.5, 0, 2); run(sim, 200);
  assert.ok(count() < before / 2, 'most of it blew up'); assert.ok(foe.hp < hp);
});
test('fire hurts once per turn and goes out', () => {
  const { sim, s, h } = lab('chili'); const foe = s.hams.find((o) => o.team !== h.team); foe.x = X(2500); foe.y = 1528;
  for (let i = -3; i < 4; i++) sim.flame(X(2500) + i * 8, 1535, 0, 0, 3);
  run(sim, 120); assert.equal(foe.hp, foe.max - 15);
  for (let i = 0; i < 4; i++) { sim.step([['e']]); while (s.phase === 'settle') sim.step(); }
  assert.equal(s.flames.length, 0);
});
/** Puts one enemy `far` px to the right of the active hamster, everyone else out of the way. */
function duel(item, far) { const q = lab(item); const foe = q.s.hams.find((o) => o.team !== q.h.team); foe.x = q.h.x + far; Object.assign(foe, { hp: 100, max: 100, role: 'gunner' }); return { ...q, foe }; }
const lost = (item, far, a = 0, n = 200) => { const { sim, foe } = duel(item, far); sim.step([['f', a, 100, 3, 0, 0]]); run(sim, n); return 100 - foe.hp; };
test('a shotgun is strong up close and weak from afar, a flamethrower does not reach far', () => {
  const near = lost('shotgun', 50); const far = lost('shotgun', 240); assert.ok(near > 45 && near <= 63, `${near}`); assert.ok(far > 0 && far < 30, `${far}`);
  assert.ok(lost('flamer', 70) > 35); assert.equal(lost('flamer', 260), 0);
});
test('an anti-tank bullet goes through a wall, and a revolver bullet does not', () => {
  const wall = (item) => { const { sim, h, foe } = duel(item, 160); sim.T.rect(h.x + 60, h.y - 60, 50, 70, 1); sim.step([['f', 0, 100, 3, 0, 0]]); return 100 - foe.hp; };
  assert.equal(wall('atrifle'), 36); assert.equal(wall('pea'), 0);
});
test('a shot at the head with the sniper rifle hurts more', () => { const shoot = (up) => { const { sim, s, h, foe } = duel('rifle', 200); s.hams[h.id].role = 'sniper'; foe.y = 1528 + up; sim.step([['f', 0, 100, 3, 0, 0]]); return 100 - foe.hp; }; assert.equal(shoot(0), 42); assert.equal(shoot(5), 58); });
test('shrapnel hurts in the open and not behind a wall', () => {
  const at = (wall) => { const { sim, h, foe } = duel('grenade', 400); if (wall) sim.T.rect(foe.x - 60, 1440, 20, 100, 1); const p = sim.launch(h, 'grenade', { x: foe.x - 105, y: 1530, vx: 0, vy: 0, fuse: 2 }); run(sim, 5); assert.ok(p.gone); return 100 - foe.hp; };
  assert.equal(at(false), 8); assert.equal(at(true), 0);
});
test('gas hurts after each of the next three turns, drifts with the wind, and stays outside vehicles', () => {
  const { sim, s, h, foe } = duel('gas', 300); s.phase = 'play'; s.winds = [5, 5, 5, 5]; s.crates = []; sim.launch(h, 'gas', { x: foe.x, y: 1500, vx: 0, vy: 2, fuse: 0 }); run(sim, 40);
  assert.equal(foe.hp, 90); const x = s.gas[0].x; const seen = [];
  for (let i = 0; i < 4; i++) { sim.step([['e']]); while (s.phase === 'settle') sim.step(); seen.push(100 - foe.hp); }
  assert.deepEqual(seen.slice(0, 2), [10, 20]); assert.ok(seen[3] <= 40); assert.equal(s.gas.length, 0); assert.ok(x > 0);
});
test('an artillery barrage drops nine shells, and saving in the middle of it or of a burst changes nothing', () => {
  for (const w of ['artillery', 'flamer', 'mortar', 'rain']) {
    const { sim, s, h } = lab(w); s.round = 9; let booms = 0; sim.step([['f', 600, 70, 3, Math.round(h.x + 300), 1500]]); run(sim, 90); const twin = new Sim(cfg('bigkitchen', 4), JSON.parse(JSON.stringify(sim.save())));
    for (const e of sim.takeEvents()) if (e.t === 'boom') booms++;
    for (let i = 0; i < 700; i++) { sim.step(); twin.step(); for (const e of sim.takeEvents()) if (e.t === 'boom') booms++; }
    assert.equal(sim.hash(), twin.hash(), w); if (w === 'artillery') assert.ok(booms >= 9, `${booms}`);
  }
});
/** Lets the active hamster fall from x,y and returns the ticks until it stands (or drowns). */
function drop(sim, x, y, vx, vy, tumble) {
  const h = sim.active; sim.s.phase = 'settle'; let t = 0;
  Object.assign(h, { x, y, vx, vy, tumble, ground: false, dead: false, hp: 1e6, slide: 0, boing: 0, soft: false, jam: null });
  while (t < 900 && !h.dead && !h.ground) { sim.stepHam(h); t++; }
  return t;
}
test('a hamster that catches the corner of the train slips off and the turn ends', () => {
  const sim = new Sim(cfg('canyon', 7, 1));
  for (const [x, y, vx, vy] of [[1709.43, 845.97, 3.23, -0.8], [1660.56, 851.66, 3.16, -1.91]]) assert.ok(drop(sim, MAPS.canyon.X(x), y, vx, vy, false) < 200);
});
for (const id of MAP_IDS) {
  test(`${id}: a falling hamster always comes to rest`, () => {
    const sim = new Sim(cfg(id, 7, 1)); const { T, s } = sim; const o = { rng: 42 };
    for (let i = 0; i < 80; i++) { const x = rnd(o) * T.w; const y = rnd(o) * s.water; if (T.solid(x, y)) T.circle(x, y, 20 + rnd(o) * 40, 0); }
    for (let i = 0; i < 1200; i++) {
      const b = T.boxes.length && i % 2 ? T.boxes[i % T.boxes.length] : null;
      const x = b ? b.x - 25 + rnd(o) * (b.w + 50) : 20 + rnd(o) * (T.w - 40); const y = b ? b.y - 60 + rnd(o) * 70 : rnd(o) * s.water;
      if (!T.fits(x, y, 11)) continue;
      assert.ok(drop(sim, x, y, rnd(o) * 12 - 6, rnd(o) * 12 - 8, rnd(o) < 0.7) < 900, `hangs after falling from ${x},${y}`);
    }
  });
}
for (const id of MAP_IDS.filter((m) => MAPS[m].big)) {
  test(`${id}: a hamster can get almost everywhere on foot`, () => {
    for (const seed of [1, 2, 3, 4]) { const sim = new Sim(cfg(id, seed)); const lost = unreached(sim).length; assert.ok(lost < 80, `seed ${seed}: ${lost} spots cannot be reached`); }
  });
  if (!MAPS[id].sides) test(`${id}: everyone starts near an enemy`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) for (const size of [1, 4, 8]) { const { hams } = new Sim(cfg(id, seed, size)).s; for (const h of hams) assert.ok(hams.some((o) => o.team !== h.team && Math.hypot(o.x - h.x, o.y - h.y) < 1000), `seed ${seed} size ${size}`); }
  });
}

test('a powder keg going off inside brings the house down, a grenade does not', () => {
  for (const [r, falls] of [[80, true], [38, false]]) { const { sim, q, up } = yard(); const n = up(); sim.explode(q.x + 90, q.y - 10, r, 0, 0); settle(sim); assert.equal(up() < n * 0.7, falls, `${up()} of ${n}`); }
});
/** The second building of a map, with everyone else moved out of the way. */
function yard(map = 'meadow') {
  const sim = new Sim(cfg(map, 3)); const { s } = sim; const q = sim.map.specs[1]; s.props = []; s.crates = []; s.bowls = [];
  return { sim, s, q, up: () => s.blds[1].up.filter(Boolean).length };
}
const settle = (sim, most = 900) => { let n = 0; do { sim.step(); n++; } while (sim.s.falls.length && n < most); return n; };
for (const id of MAP_IDS.filter((m) => MAPS[m].specs)) {
  test(`${id}: every building stands until it is hit, then comes down and lets everyone out`, () => {
    const start = new Sim(cfg(id, 2)); const n = start.s.blds.length; assert.ok(n > 0); run(start, 200);
    for (const b of start.s.blds) assert.ok(b.up.every(Boolean), 'stands on its own');
    for (let k = 0; k < n; k++) {
      const sim = new Sim(cfg(id, 2)); const { s, T } = sim; const q = sim.map.specs[k]; const w = q.f.length * 166; const b = s.blds[k]; s.props = [];
      s.hams.slice(0, 4).forEach((h, i) => { const x = Math.round(q.x + (w * (i + 0.5)) / 4); for (let y = q.y - 12; y > q.y - 90; y--) if (T.fits(x, y, 11)) { Object.assign(h, { x, y, ground: true }); break; } });
      for (let x = q.x; x <= q.x + w; x += 80) { sim.explode(x, q.y - 30, 60, 1, 0); }
      assert.ok(settle(sim) < 900, 'the dust settles'); run(sim, 200);
      assert.ok(b.up.filter(Boolean).length <= b.up.length * 0.4, `building ${k} still has ${b.up.filter(Boolean).length} of ${b.up.length} parts`);
      for (const h of s.hams) assert.ok(h.dead || T.fits(h.x, h.y - 2, 9), 'nobody is buried');
    }
  });
}
test('a match saved while a building falls goes on the same way', () => {
  const { sim, q } = yard(); sim.explode(q.x + 170, q.y - 2, 50, 30, 0); run(sim, 4); assert.ok(sim.s.falls.length);
  const twin = new Sim(cfg('meadow', 3), JSON.parse(JSON.stringify(sim.save())));
  for (let i = 0; i < 400; i++) { sim.step(); twin.step(); } assert.equal(sim.hash(), twin.hash()); assert.equal(Buffer.compare(sim.T.mask, twin.T.mask), 0);
});
test('falling walls hurt, but one collapse cannot kill a healthy hamster', () => {
  const { sim, s, q, up } = yard(); const h = s.hams[0]; Object.assign(h, { x: q.x + 80, y: q.y - 13, ground: true }); const hp = h.hp;
  sim.explode(q.x + 170, q.y - 2, 50, 0, 0); settle(sim); assert.ok(up() < 12, `${up()} parts left`); assert.ok(h.hp < hp && h.hp >= hp - 40, `${hp} to ${h.hp}`);
});
test('a piece of the map that is shot loose falls, hurts who is under it and leaves rubble', () => {
  const sim = new Sim(cfg('toadstool', 1)); const { s, T } = sim; const x = 2020; assert.equal(T.at(x, 900), 4, 'a mushroom stem');
  const h = s.hams[0]; s.props = []; s.cars = [];
  sim.explode(x, 1040, 50, 0, 0); run(sim, 200); assert.ok(T.solid(x, 900), 'the upper part hangs on the cap');
  let y = 1115; while (!T.solid(x, y)) y++; Object.assign(h, { x, y: y - 13, vx: 0, vy: 0, ground: true, tumble: false }); const hp = h.hp;
  sim.explode(x, 760, 50, 0, 0); sim.step(); assert.equal(s.loose.length, 1); assert.ok(!T.solid(x, 900));
  const twin = new Sim(cfg('toadstool', 1), JSON.parse(JSON.stringify(sim.save())));
  for (let i = 0; i < 300; i++) { sim.step(); twin.step(); }
  assert.equal(s.loose.length, 0); assert.ok(h.hp < hp && h.hp > 0, `${hp} to ${h.hp}`); assert.ok(T.fits(h.x, h.y - 2, 9)); assert.equal(sim.hash(), twin.hash()); assert.equal(Buffer.compare(T.mask, twin.T.mask), 0);
});

/** The active hamster drives a vehicle of No Man's Land from its parking place towards x. Returns where it ends up. */
function drive(kind, dir, before) {
  const sim = new Sim(cfg('trenches', 3)); const { s } = sim; const h = sim.active; s.props = []; s.hams.forEach((o) => { if (o !== h) o.x = 7700; });
  const c = s.cars.find((q) => q.kind === kind && q.x < 3900); before?.(sim); Object.assign(h, { x: c.x, y: c.y - 2, ground: true }); sim.step([['u']]); assert.equal(h.in, c.id);
  for (let i = 0; i < 900; i++) { c.fuel = 99; s.timer = 999; sim.step([['m', dir]]); } return { x: c.x, sim, c };
}
test('trenches: a tank is stopped by the barriers until they are blown away, and flattens the wire', () => {
  const { x, sim } = drive('tank', -1); assert.ok(x > 2880 && x < 2950, `stopped at ${x}`); assert.equal(sim.s.gear.length, 1);
  const open = drive('tank', -1, (m) => { for (const q of [2758, 2812, 2866]) m.explode(q, 1140, 38, 0, -1); }).x; assert.ok(open < 2700, `got to ${open}`);
  assert.ok(drive('tank', 1).x > 3700, 'the bridge carries a tank');
});
test('trenches: the car gets from the fort to the front, and the barriers stop it there', () => { const { x } = drive('car', 1); assert.ok(x > 2640 && x < 2745, `stopped at ${x}`); });
test('trenches: wire slows a hamster down', () => {
  const walk = (cut) => { const sim = new Sim(cfg('trenches', 3)); const { s } = sim; const h = sim.active; s.cars = []; s.props = []; if (cut) s.gear = []; Object.assign(h, { x: 2990, y: 1158, ground: true, items: [], role: 'gunner' }); for (let i = 0; i < 60; i++) sim.step([['m', -1]]); return 2990 - h.x; };
  assert.ok(walk(false) < walk(true) * 0.5, `${walk(false)} and ${walk(true)}`);
});
