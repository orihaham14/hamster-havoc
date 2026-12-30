// Roles, names and the lists built from the weapon files.

import { WEAPONS } from './weapons/index.js';
export { WEAPONS };
export { RULES } from './rules.js';

const all = Object.entries(WEAPONS);
export const CORE = all.filter(([, w]) => w.core).map(([id]) => id);
/** How often each item turns up in crates and snack bowls. */
export const LOOT = all.filter(([, w]) => w.loot).map(([id, w]) => [id, w.loot]);
export const BIG_LOOT = all.filter(([, w]) => w.loot).map(([id, w]) => [id, w.rare || w.loot]);

/** What each team owns together: a number of uses per match, some only after a few rounds. */
export const STOCK = Object.fromEntries(all.filter(([, w]) => w.stock).map(([id, w]) => [id, w.stock]));

export const ROLES = {
  gunner: { name: 'Gunner', sig: 'storm', hp: 100, perk: 'Sees a much longer aiming line.' },
  medic: { name: 'Medic', sig: 'heal', hp: 100, perk: 'Teammates close by heal 5 at the start of your turn.' },
  engineer: { name: 'Engineer', sig: 'sentry', hp: 100, perk: 'Builds one free plank every turn, and repairs the vehicle it drives.' },
  digger: { name: 'Digger', sig: 'drill', hp: 100, perk: 'Digs more than twice as far. Half fall damage.' },
  scout: { name: 'Scout', sig: 'rope', hp: 90, perk: 'Faster, jumps higher, carries four items.' },
  sniper: { name: 'Sniper', sig: 'rifle', hp: 90, perk: 'Wind pushes this hamster\'s shots half as much.' },
  bomber: { name: 'Bomber', sig: 'keg', hp: 100, perk: 'Explosions do 20% more damage.' },
  guard: { name: 'Guard', sig: 'shield', hp: 130, perk: 'Tough, and hard to knock around. A bit slow.' },
};
export const ROLE_IDS = Object.keys(ROLES);
export const DEFAULT_TEAM = ['gunner', 'medic', 'engineer', 'scout', 'digger', 'sniper', 'bomber', 'guard'];

export const NAMES = [
  ['Pip', 'Nibbles', 'Waffle', 'Biscuit', 'Peanut', 'Momo', 'Pickle', 'Tofu'],
  ['Bandit', 'Rolo', 'Crumbs', 'Ziggy', 'Mochi', 'Fudge', 'Olive', 'Turbo'],
];
