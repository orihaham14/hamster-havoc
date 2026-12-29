import { bouncer } from './lib.js';
import { line, walnut } from '../../draw.js';

export default {
  name: 'Golden Walnut', kind: 'throw', dmg: 90, r: 104, speed: 11, delay: 180, loot: 1, rare: 5, size: 0.95,
  text: 'Rare and huge. Three seconds to hide.',
  step: bouncer,
  icon(c) { c.save(); c.globalAlpha *= 0.5; for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); line(c, [[0, 12], [0, 16]], '#ffd23f', 2.6); } c.restore(); walnut(c, 0, 0, 1.25, '#ffc629', '#fff6bf'); },
};
