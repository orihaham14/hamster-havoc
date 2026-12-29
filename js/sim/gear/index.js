import burner from './burner.js';
import toaster from './toaster.js';
import pipe from './pipe.js';

import { MAPS } from '../maps/index.js';

/**
 * Working parts of a map. A map lists them in `gear: [{ kind, x, y, ... }]`; x,y is where a hamster's centre would be.
 *   step(sim, g)        every tick; set g.gone to remove it
 *   between(sim, g)     after every turn, before the next one. Return true if something happened
 *   heat(sim, g, h)     true while it burns hamster h
 *   label, use(sim, g, h)  a button for the hamster standing here
 *   busy(g)             true while it moves; the next turn waits for it
 *   box(g)              its solid part as {x, y, w, h} in the world. Move it with sim.shift(g, dx, dy)
 *   draw(c, g, view)    drawn at x,y
 * A map may bring its own kinds in `parts: { kind: { ... } }`.
 */
export const GEAR = Object.assign({ burner, toaster, pipe }, ...Object.values(MAPS).map((m) => m.parts || {}));
