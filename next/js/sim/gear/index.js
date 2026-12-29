import burner from './burner.js';
import toaster from './toaster.js';
import pipe from './pipe.js';

/**
 * Working parts of a map. A map lists them in `gear: [{ kind, x, y, ... }]`; x,y is where a hamster's centre would be.
 *   step(sim, g)        every tick; set g.gone to remove it
 *   between(sim, g)     after every turn, before the next one. Return true if something happened
 *   heat(sim, g, h)     true while it burns hamster h
 *   label, use(sim, g, h)  a button for the hamster standing here
 *   draw(c, g, view)    drawn at x,y
 */
export const GEAR = { burner, toaster, pipe };
