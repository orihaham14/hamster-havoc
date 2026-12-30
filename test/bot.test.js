import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { MAP_IDS } from '../js/sim/maps.js';
import { DEFAULT_TEAM } from '../js/sim/data.js';
import { Bot, LEVEL_IDS } from '../js/bot.js';
import { Match } from '../js/match.js';

const cfg = (map, seed, size = 4) => ({ map, seed, size, time: 45, teams: [0, 1].map(() => ({ name: 'x', roles: DEFAULT_TEAM.slice(0, size) })) });
function dice(seed) { let r = seed; return () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; }; }

// A few turns on every map: the bot must act, keep the match running, and never change it while it thinks.
MAP_IDS.forEach((map, k) => test(`${map}: the bot plays without breaking anything`, (t) => {
  const failed = t.mock.method(console, 'error', () => {});
  const sim = new Sim(cfg(map, 31 + k)); const bots = [0, 1].map((n) => new Bot(LEVEL_IDS[(k + n) % 3], dice(k * 7 + n + 1)));
  let acted = 0; let turn = 0;
  for (let i = 0; i < 60 * 60 * 6 && sim.s.turn <= 6 && sim.s.phase !== 'over'; i++) {
    let cmds;
    if (sim.s.phase !== 'settle') {
      const check = sim.s.tick % 40 === 0 || bots[sim.s.team].job; const before = check && sim.hash();
      cmds = bots[sim.s.team].act(sim, Infinity);
      if (check) assert.equal(sim.hash(), before, 'thinking changes nothing');
    }
    sim.step(cmds); sim.takeEvents();
    if (sim.s.acted && turn !== sim.s.turn) { turn = sim.s.turn; acted++; }
  }
  assert.ok(sim.s.turn > 6 || sim.s.phase === 'over', 'turns go by');
  assert.equal(failed.mock.callCount(), 0, String(failed.mock.calls[0]?.arguments[1]?.stack));
  if (map !== 'fort') assert.ok(acted > 1, `attacked in ${acted} turns`);
}));

test('a match against the bot runs on one tablet, and only takes your buttons on your turn', () => {
  const sent = []; const m = new Match({ cfg: cfg('meadow', 3, 2), me: 0, bot: new Bot('easy', dice(5)), send: (o) => sent.push(o) });
  let hers = 0;
  for (let i = 0; i < 60 * 60 * 4 && m.s.turn < 6 && m.s.phase !== 'over'; i++) { assert.ok(!(m.mine && m.s.team === 1)); if (m.mine) m.input('e'); else if (m.s.team === 1) hers++; assert.equal(m.tick(), true); }
  assert.ok(hers > 100); assert.equal(sent.length, 0);
});
