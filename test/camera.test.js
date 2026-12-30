import test from 'node:test';
import assert from 'node:assert/strict';
import { Shaker, leash, CLOSE } from '../js/camera.js';

test('shakes are felt, stay bounded and die out at any frame rate', () => {
  for (const fps of [10, 30, 60, 120]) {
    const s = new Shaker(); let top = 0;
    for (let i = 0; i < 20; i++) { s.hit(18); s.tremble(1.4); s.kick(-1, 0, 16); }
    for (let i = 0; i < fps * 8; i++) { s.step(1 / fps); if (i > fps / 2) top = Math.max(top, Math.abs(s.x), Math.abs(s.y)); assert.ok(Math.abs(s.roll) < 0.035); }
    assert.ok(top > 2 && top < 60, `${fps} fps: ${top}`);
    assert.ok(Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.roll) < 0.01, `${fps} fps never settles`);
  }
  const one = new Shaker(); one.kick(-1, 0, 8); let least = 0; for (let i = 0; i < 20; i++) { one.step(1 / 60); least = Math.min(least, one.x); }
  assert.ok(least < -2 && least > -20, `recoil ${least}`);
});

test('the close-up view stays on a short leash', () => {
  assert.deepEqual(leash(10, 10, 0, 0), [10, 10]);
  assert.equal(Math.round(leash(5000, 0, 100, 0)[0]), 100 + CLOSE.x);
});
