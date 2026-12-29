import { shell } from './lib.js';
import { ell, box, tube } from '../../draw.js';

export default {
  name: 'Seed Bazooka', core: 1, kind: 'throw', dmg: 44, r: 50, speed: 14, wind: 1,
  text: 'Digs a big hole. Flies far and bends with the wind.',
  step: shell,
  icon(c) { tube(c, -14, -5, 27, 9, '#5fa845', '#ffd23f'); box(c, -5, 3, 5, 8, 1.5, '#7a4a22'); ell(c, -13, -0.5, 3, 5.5, '#3f7a2d'); },
};
