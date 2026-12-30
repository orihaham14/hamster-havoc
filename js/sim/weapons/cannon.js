import { shell } from './lib.js';
import { INK, box, poly } from '../../draw.js';

/** Fired from a tank. */
export default {
  name: 'Tank Cannon', hidden: 1, kind: 'throw', dmg: 50, r: 56, speed: 15.5, muzzle: 40, push: 1.1,
  text: 'A heavy shell that wind cannot bend. Each tank carries only a few.',
  step: shell,
  icon(c) { poly(c, [[-14, -6], [4, -6], [15, 0], [4, 6], [-14, 6]], '#c9a23c', INK, 2); box(c, -15, -7, 7, 14, 1.5, '#8a6a22', INK, 1.6); },
  draw(c, p) { c.rotate(Math.atan2(p.vy, p.vx)); c.scale(0.62, 0.62); this.icon(c); },
};
