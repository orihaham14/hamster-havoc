import test from 'node:test';
import assert from 'node:assert/strict';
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
    if (!s.moved && rand() < 0.02) out.push(['s', Math.floor(rand() * s.hams.length)]);
    if (rand() < 0.02) {
      const h = sim.active; const all = [...CORE, ROLES[h.role].sig, ...h.items];
      const w = all[Math.floor(rand() * all.length)];
      out.push(['w', w]);
      if (sim.canUse(w)) used.add(w);
      const foe = sim.alive(1 - s.team)[0] || h;
      out.push(['f', Math.floor(rand() * 1800), 20 + rand() * 80, 1 + rand() * 4, foe.x + rand() * 100 - 50, w === 'plank' ? h.y - 60 : foe.y - 60 * rand()]);
    }
    return out;
  }, { used });
}

const used = new Set();
for (const map of MAP_IDS) {
  test(`${map}: two devices agree on a full match, and a rejoin stays in step`, () => {
    const c = cfg(map, 77 + map.length, ['cage', 'castle', 'meadow', 'canyon'].includes(map) ? 8 : 4);
    const a = new Sim(c); let b = new Sim(c);
    assert.equal(a.s.hams.length, c.size * 2);
    for (const h of a.s.hams) assert.ok(a.T.fits(h.x, h.y, 11), 'spawn is clear');
    const p = player(99 + map.length * 7);
    let turn = 0; let ticks = 0;
    while (a.s.phase !== 'over' && ticks < 60 * 60 * 60) {
      const cmds = p(a);
      a.step(cmds); b.step(JSON.parse(JSON.stringify(cmds)));
      a.takeEvents(); b.takeEvents(); ticks++;
      if (a.s.turn !== turn) {
        turn = a.s.turn;
        assert.equal(a.hash(), b.hash(), `turn ${turn}`);
        if (turn % 7 === 0) { b = new Sim(c, JSON.parse(JSON.stringify(a.save()))); assert.deepEqual(Buffer.compare(a.T.mask, b.T.mask), 0); }
      }
      for (const h of a.s.hams) assert.ok(Number.isFinite(h.x + h.y + h.vx + h.vy));
    }
    p.used.forEach((w) => used.add(w));
    assert.equal(a.s.phase, 'over', 'match ends');
    console.log(`  ${map}: ${a.s.turn} turns, ${a.s.round} rounds, ${(ticks / 3600).toFixed(1)} min, winner ${a.s.winner}, save ${JSON.stringify(a.s).length} bytes`);
  });
}
test('every weapon was used across the matches', () => {
  const all = Object.keys(WEAPONS).filter((w) => !used.has(w));
  assert.deepEqual(all, []);
});
test('junk commands from the network are harmless', () => {
  const s = new Sim(cfg('meadow', 5));
  const junk = [null, 5, 'm', ['m', 'x'], ['a', NaN, {}], ['f'], ['f', {}, [], null, 'q', 1e99], ['w', '__proto__'], ['w', 'constructor'], ['s', -1], ['s', '__proto__'], ['s', 99], ['zz']];
  for (const j of junk) s.step([j]);
  assert.ok(Number.isFinite(s.active.x));
});
