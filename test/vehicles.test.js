import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { MAPS, MAP_IDS } from '../js/sim/maps.js';
import { CARS } from '../js/sim/vehicles/index.js';
import { DEFAULT_TEAM } from '../js/sim/data.js';

const cfg = (map, seed, size = 4) => ({ map, seed, size, time: 30, teams: [0, 1].map(() => ({ name: 'x', roles: DEFAULT_TEAM.slice(0, size) })) });
const run = (sim, n) => { for (let i = 0; i < n; i++) sim.step(); };
const endTurn = (sim) => { sim.step([['e']]); let n = 0; while (sim.s.phase === 'settle') { sim.step(); assert.ok(n++ < 880, 'turn ends'); } };
/** The active hamster beside one vehicle on a long flat floor, with a lake at the right end. */
function lab(kind, x = 1000) {
  const sim = new Sim(cfg('bigkitchen', 4)); const { s, T } = sim; const h = sim.active; const K = CARS[kind];
  s.gear = []; s.props = []; s.crates = []; s.bowls = []; s.cars = []; T.boxes = [];
  T.mask.fill(0); T.rect(0, 1540, 3000, 200); T.rect(4000, s.water - 45, 800, 200);
  s.hams.forEach((o, i) => { Object.assign(o, { x: 4300 + i * 40, y: s.water - 56, ground: true, role: 'gunner' }); });
  const y = K.floats ? s.water - K.draft : 1540 - K.r - 1;
  s.cars.push({ id: 900, kind, x, y, v: 0, vx: 0, vy: 0, face: 1, hp: K.hp, fuel: K.fuel, ammo: K.ammo, nitro: 0, by: -1, ground: true, hits: [] });
  Object.assign(h, { x: K.floats ? 4014 : x, y: K.floats ? s.water - 57 : 1528, face: 1 });
  return { sim, s, h, car: s.cars[0], foe: s.hams.find((o) => o.team !== h.team), K };
}
const board = (l) => { assert.ok(l.sim.boardable(), 'can climb in'); l.sim.step([['u']]); assert.equal(l.h.in, 900); };

test('a tank drives until its fuel is gone, fires once per turn and carries few shells', () => {
  const l = lab('tank'); const { sim, s, h, car, foe } = l; board(l);
  assert.equal(s.weapon, 'cannon'); sim.step([['w', 'bazooka']]); assert.equal(s.weapon, 'cannon');
  sim.step([['m', 1]]); run(sim, 700); assert.ok(car.x > 1450 && car.x < 1700, `drove to ${car.x}`); assert.equal(car.fuel, 0); assert.equal(h.x, car.x);
  sim.step([['m', 0]]);
  Object.assign(foe, { x: car.x + 300, y: 1528 }); sim.step([['f', 0, 100, 3, 0, 0]]); assert.equal(car.ammo, 3); assert.equal(sim.canUse('cannon'), false);
  run(sim, 90); assert.ok(foe.hp < foe.max, 'hit'); assert.equal(h.hp, h.max);
  endTurn(sim); assert.equal(h.in, 900, 'stays inside'); assert.equal(car.fuel, CARS.tank.fuel);
});
test('a tank pushes through planks and walls but not through plain ground', () => {
  for (const [v, through] of [[2, true], [25, true], [1, false]]) {
    const l = lab('tank'); board(l); l.sim.T.rect(1100, 1440, 30, 100, v); l.sim.step([['m', 1]]); run(l.sim, 400);
    assert.equal(l.car.x > 1140, through, `ground ${v}: ${l.car.x}`);
  }
});
test('a vehicle takes the damage, and throws its driver out when it blows up', () => {
  const l = lab('car'); const { sim, s, h, car } = l; board(l);
  sim.explode(car.x + 30, car.y, 40, 30, -1); assert.equal(h.hp, h.max); assert.ok(car.hp < 60);
  sim.hurt(h, 500); assert.equal(h.in, 0); assert.equal(s.cars.filter((c) => !c.gone).length, 0); assert.ok(h.hp > 60 && h.hp < h.max); assert.ok(!h.ground);
  run(sim, 2); assert.equal(s.cars.length, 0);
});
test('driving a car into enemies is an attack; friends and later turns are safe', () => {
  const l = lab('car'); const { sim, s, h, car, foe } = l; const pal = s.hams.find((o) => o.team === h.team && o !== h);
  Object.assign(pal, { x: 1200, y: 1528 }); Object.assign(foe, { x: 1400, y: 1528 }); board(l);
  sim.step([['f', 0, 100, 1, 0, 0], ['m', 1]]); assert.ok(car.nitro > 0); assert.equal(s.acted, false); run(sim, 120);
  assert.equal(pal.hp, pal.max); assert.ok(foe.hp < foe.max - 20); assert.ok(foe.hp > foe.max - 60); assert.equal(s.acted, true); assert.equal(s.phase, 'retreat');
  sim.step([['j']]); assert.equal(h.in, 0); assert.equal(sim.canUse('bazooka'), false);
});
test('a helicopter climbs, hovers, shoots, and comes down by itself at the end of the turn', () => {
  const l = lab('heli'); const { sim, s, h, car, foe } = l; board(l); Object.assign(foe, { x: 1500, y: 1528 });
  sim.step([['v', 1]]); run(sim, 80); sim.step([['v', 0]]); run(sim, 30); const y = car.y; assert.ok(y < 1400); run(sim, 30); assert.ok(Math.abs(car.y - y) < 3, 'hovers');
  sim.step([['m', 1]]); run(sim, 60); assert.ok(car.x > 1080); sim.step([['m', 0]]);
  const a = Math.round((Math.atan2(car.y - foe.y, foe.x - car.x) * 1800) / Math.PI + 3600) % 3600; sim.step([['f', a, 100, 1, 0, 0]]); run(sim, 80); assert.ok(foe.hp < foe.max);
  endTurn(sim); assert.ok(car.ground); assert.equal(h.in, 900); assert.equal(h.hp, h.max); assert.equal(car.hp, CARS.heli.hp);
});
test('a helicopter that goes down over water takes its pilot with it', () => {
  const l = lab('heli'); const { sim, s, h, car } = l; board(l); Object.assign(car, { x: 3500, y: 1500, ground: false }); endTurn(sim);
  assert.ok(h.dead); assert.equal(s.cars.length, 0);
});
test('a gunboat floats, stays on the water when it rises, stops at the shore and lets its crew ashore', () => {
  const l = lab('boat', 3950); const { sim, s, h, car, K } = l; board(l);
  sim.step([['m', -1]]); run(sim, 60); assert.ok(car.x < 3900); sim.step([['m', 0]]); run(sim, 90); s.water -= 60; run(sim, 90); assert.ok(Math.abs(car.y - (s.water - K.draft)) < 2);
  s.water += 60; run(sim, 60); sim.step([['m', 1]]); run(sim, 200); assert.ok(car.x > 3940 && car.x < 3965, `at the shore: ${car.x}`);
  sim.step([['f', 500, 80, 1, 0, 0]]); assert.equal(s.shotsFlying.length, 3); assert.equal(car.ammo, K.ammo - 1); run(sim, 60);
  sim.step([['j']]); run(sim, 120); assert.ok(!h.dead && h.ground && h.x > 4000, 'ashore');
});
test('a gunboat parks by itself on open water next to a shore', async () => {
  const { park } = await import('../js/sim/vehicles/index.js'); const { sim, s } = lab('boat'); s.cars = []; sim.T.rect(0, s.water - 45, 3000, 200); park(sim);
  const b = s.cars.find((c) => c.kind === 'boat'); assert.ok(b && b.x > 3000 && b.x < 4000);
});
for (const id of MAP_IDS) {
  test(`${id}: vehicles stand still where they are parked, on both halves of the map`, () => {
    for (const seed of [1, 2, 3]) {
      const sim = new Sim(cfg(id, seed, 8)); const at = sim.s.cars.map((c) => [c.x, c.y]); assert.ok(at.length >= (MAPS[id].vehicles ? 1 : 2), 'has vehicles');
      run(sim, 60); sim.s.cars.forEach((c, i) => assert.ok(Math.abs(c.x - at[i][0]) < 3 && Math.abs(c.y - at[i][1]) < 6, `${c.kind} moved from ${at[i]} to ${c.x},${c.y}`));
    }
  });
  test(`${id}: two devices agree on a match full of driving`, () => {
    const c = cfg(id, 31 + id.length); const a = new Sim(c); let b = new Sim(c); let r = 7 + id.length; const rand = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
    let turn = 0; let ticks = 0; let wait = 0; let rides = 0;
    while (a.s.phase !== 'over' && a.s.turn < 40 && ticks < 60000) {
      if (a.s.turn !== turn) {
        turn = a.s.turn; assert.equal(a.hash(), b.hash(), `turn ${turn}`); if (turn % 6 === 0) b = new Sim(c, JSON.parse(JSON.stringify(a.save())));
        // Put whoever plays next beside a vehicle, so that every turn has a ride.
        for (const q of [a, b]) { const h = q.active; const free = q.s.cars.filter((v) => v.by < 0 && v.ground); const v = free[turn % (free.length || 1)]; if (!h.in && v) { h.x = v.x; h.y = v.y; h.ground = false; } }
      }
      const s = a.s; const cmds = [];
      if (s.phase === 'play' || s.phase === 'retreat') {
        if (rand() < 0.03) cmds.push(['m', Math.floor(rand() * 3) - 1]); if (rand() < 0.03) cmds.push(['v', Math.floor(rand() * 3) - 1]);
        if (!a.active.in && a.boardable() && rand() < 0.2) { cmds.push(['u']); rides++; } else if (rand() < 0.002) cmds.push(['j']);
        if (rand() < 0.01) cmds.push(['f', Math.floor(rand() * 1800), 20 + rand() * 80, 3, 0, 0]);
      }
      a.step(cmds); b.step(JSON.parse(JSON.stringify(cmds))); a.takeEvents(); b.takeEvents(); ticks++;
      wait = s.phase === 'settle' ? wait + 1 : 0; assert.ok(wait < 880, `turn ${s.turn} does not end: ${JSON.stringify(s.cars.filter((q) => !q.ground || q.v))}`);
      for (const q of s.cars) assert.ok(Number.isFinite(q.x + q.y + q.v + q.vx + q.vy)); for (const h of s.hams) assert.ok(!h.in || s.cars.some((q) => q.id === h.in && q.by === h.id), 'driver and vehicle agree');
    }
    assert.ok(rides > 3, `${rides} rides`);
  });
}
