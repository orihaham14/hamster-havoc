import { shell } from './lib.js';
import { steel, ell, INK } from './paint.js';

/** A bomblet, k = 1 is 16 tall. */
export const mini = (c, x, y, k) => { c.save(); c.translate(x, y); c.scale(k, k); steel(c, -2.5, -10, 5, 5, 0.8, 1); ell(c, 0, 1, 7, 7, '#6e7450', INK, 1.6); ell(c, -2.2, -1.2, 2, 1.6, 'rgba(255,255,255,.45)', null); ell(c, 0, 1, 7, 2, null, 'rgba(20,24,12,.6)', 1.2); c.restore(); };
/** One of the five pieces of a Cluster Bomb. Never held by a hamster. */
export default { name: 'Bomblet', hidden: 1, kind: 'throw', dmg: 24, r: 30, size: 0.7, step: shell, icon: (c) => mini(c, 0, 0, 1) };
