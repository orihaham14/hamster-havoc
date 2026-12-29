import { bouncer } from './lib.js';
import { acorn } from '../../draw.js';

export default {
  name: 'Acorn Grenade', core: 1, kind: 'throw', dmg: 45, r: 38, push: 1.5, speed: 12, fuse: 1, size: 0.62,
  text: 'Bounces, and throws hamsters far. Set the fuse from 1 to 5 seconds.',
  step: bouncer,
  icon(c) { acorn(c, 0, 1, 1.35); },
};
