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
import airstrike from './airstrike.js';
import mouse from './mouse.js';
import honey from './honey.js';
import ice from './ice.js';
import glove from './glove.js';
import magnet from './magnet.js';
import jetpack from './jetpack.js';
import driller from './driller.js';
import fakecrate from './fakecrate.js';
import bees from './bees.js';
import vacuum from './vacuum.js';
import catpaw from './catpaw.js';
import stampede from './stampede.js';
import homing from './homing.js';
import trampoline from './trampoline.js';
import shotgun from './shotgun.js';
import flamer from './flamer.js';
import mortar from './mortar.js';
import gas from './gas.js';
import atrifle from './atrifle.js';
import artillery from './artillery.js';
import bit from './bit.js';
import cannon from './cannon.js';
import broadside from './broadside.js';
import minigun from './minigun.js';
import nitro from './nitro.js';

/**
 * What a weapon file may hold:
 *   name, text       shown to the player
 *   kind             'throw' (hold for power), 'aim' (direction), 'target' (tap a spot), 'use'
 *   core / loot      every hamster has it / how often crates hold it (`rare`: in golden bowls)
 *   stock, after     uses each team shares per match, and the number of rounds before they unlock
 *   cd               recharge in own turns, for a role's special move
 *   free, ready()    does not use the turn's action, and when it may be used
 *   dmg, r, speed, wind, fuse, delay
 *   fire(sim, h, c)  what the Fire button does. 'throw' weapons need none. Call c.spend() and c.act()
 *   step(sim, p)     moves its projectile one tick. lib.js has `shell` and `bouncer`
 *   hit(sim, p)      replaces the normal blast; done(sim, p) runs once after it
 *   trigger          sim.pilot(p) lets the player steer p; this labels the button that sets it off
 *   flip             a 'target' weapon with a Left/Right button; c.dx is then 1 or -1
 *   ride(sim, h)     moves the hamster each tick while sim.s.ride = { w: id, ... } is set, using s.inp.m and s.inp.v.
 *                    Jump ends it. pop(sim, h) is the Fire button meanwhile (label: trigger). drawRide(c, h, view)
 *   prop(sim, p)     a thing left on the map with sim.addProp(id, x, y, team), each tick. turn(sim, p) runs after every
 *                    turn. Set p.trig to blow it up in that many ticks (propBlow(sim, p) replaces the blast). propSize, drawProp(c, p, view)
 *   direct           extra damage from `shell` to whoever it strikes itself;  head: extra from `sim.hitscan` for a hit up high
 *   every, spray(sim, h, b, calm)   fires over time while sim.s.burst = { n, a, by, w } is set: called n times, `every` ticks apart.
 *                    `calm` is the bot trying it out: leave out what is random. Without spray it is a stream of bullets
 *   muzzle           how far from the hamster its shots start, 16 when left out (vehicles have long barrels)
 *   icon(c), draw(c, p, view), size, face, upright   how it looks
 *   reach, through, ring, reachRing, button          the aiming guide and the Fire button's label
 * Everything except icon and draw runs on both tablets: only use maths from core.js.
 */
export const WEAPONS = { bazooka, grenade, bat, shovel, pea, ball, walnut, rain, trap, plank, tube, medkit, golden, plane, foam, chili, airstrike, mouse, honey, ice, glove, magnet, jetpack, driller, fakecrate, bees, vacuum, catpaw, stampede, homing, trampoline, shotgun, flamer, mortar, gas, atrifle, artillery, storm, heal, sentry, drill, rope, rifle, keg, shield, bit, cannon, broadside, minigun, nitro };
