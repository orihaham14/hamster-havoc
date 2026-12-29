// One file per weapon. Add a weapon: write its file, then list it here.
import bazooka from './bazooka.js';
import grenade from './grenade.js';
import bat from './bat.js';
import shovel from './shovel.js';
import pea from './pea.js';
import ball from './ball.js';
import walnut from './walnut.js';
import rain from './rain.js';
import trap from './trap.js';
import plank from './plank.js';
import tube from './tube.js';
import medkit from './medkit.js';
import golden from './golden.js';
import plane from './plane.js';
import foam from './foam.js';
import chili from './chili.js';
import storm from './storm.js';
import heal from './heal.js';
import sentry from './sentry.js';
import drill from './drill.js';
import rope from './rope.js';
import rifle from './rifle.js';
import keg from './keg.js';
import shield from './shield.js';
import bit from './bit.js';

/**
 * What a weapon file may hold:
 *   name, text       shown to the player
 *   kind             'throw' (hold for power), 'aim' (direction), 'target' (tap a spot), 'use'
 *   core / loot      every hamster has it / how often crates hold it (`rare`: in golden bowls)
 *   cd               recharge in own turns, for a role's special move
 *   free, ready()    does not use the turn's action, and when it may be used
 *   dmg, r, speed, wind, fuse, delay
 *   fire(sim, h, c)  what the Fire button does. 'throw' weapons need none. Call c.spend() and c.act()
 *   step(sim, p)     moves its projectile one tick. lib.js has `shell` and `bouncer`
 *   hit(sim, p)      replaces the normal blast; after(sim, p) runs once after it
 *   trigger          sim.pilot(p) lets the player steer p; this labels the button that sets it off
 *   icon(c), draw(c, p, view), size, face, upright   how it looks
 *   reach, through, ring, reachRing, button          the aiming guide and the Fire button's label
 * Everything except icon and draw runs on both tablets: only use maths from core.js.
 */
export const WEAPONS = { bazooka, grenade, bat, shovel, pea, ball, walnut, rain, trap, plank, tube, medkit, golden, plane, foam, chili, storm, heal, sentry, drill, rope, rifle, keg, shield, bit };
