// Everything that is tuned by playtesting lives here.

/** kind: how it is used. free: does not use up the turn's one action. */
export const WEAPONS = {
  // Core kit: every hamster, unlimited.
  bazooka: { name: 'Seed Bazooka', core: 1, kind: 'throw', dmg: 45, r: 44, speed: 14, wind: 1, text: 'Flies far and bends with the wind.' },
  grenade: { name: 'Acorn Grenade', core: 1, kind: 'throw', dmg: 45, r: 44, speed: 12, fuse: 1, text: 'Bounces. Set the fuse from 1 to 5 seconds.' },
  bat: { name: 'Carrot Bat', core: 1, kind: 'aim', dmg: 25, text: 'Knocks a neighbour flying.' },
  shovel: { name: 'Shovel', core: 1, kind: 'aim', free: 1, text: 'Digs toward your aim. Does not use your action.' },

  // Cheek items: found on the map, one use each.
  pea: { name: 'Pea Shooter', kind: 'aim', dmg: 24, shots: 2, text: 'Two straight shots. Ignores wind.' },
  ball: { name: 'Hamster Ball', kind: 'aim', dmg: 50, r: 50, text: 'Rolls along the ground and down tunnels, then bursts.' },
  walnut: { name: 'Walnut Cluster', kind: 'throw', dmg: 24, r: 30, speed: 12, fuse: 1, text: 'Splits into five smaller blasts.' },
  rain: { name: 'Acorn Rain', kind: 'target', dmg: 24, r: 30, text: 'Tap a spot. Six acorns fall from the sky.' },
  trap: { name: 'Mouse Trap', kind: 'use', dmg: 42, r: 46, text: 'A mine. Goes off when any hamster comes close.' },
  plank: { name: 'Plank', kind: 'target', text: 'Tap nearby to build a bridge or a wall.' },
  tube: { name: 'Tunnel Tube', kind: 'target', text: 'Tap any open spot to travel there.' },
  medkit: { name: 'Snack Pack', kind: 'use', text: 'Heals this hamster by 40.' },
  golden: { name: 'Golden Walnut', kind: 'throw', dmg: 90, r: 104, speed: 11, text: 'Rare and huge. Three seconds to hide.' },

  // Signature moves: one per role, with a recharge counted in your own turns.
  storm: { name: 'Pea Storm', kind: 'aim', dmg: 6, cd: 3, text: 'Ten fast peas in a spray.' },
  heal: { name: 'Healing Cloud', kind: 'use', cd: 3, text: 'Heals you and nearby teammates by 35.' },
  sentry: { name: 'Sentry', kind: 'use', cd: 4, text: 'Builds a turret that shoots the nearest enemy after each of your turns.' },
  drill: { name: 'Drill', kind: 'aim', cd: 2, free: 1, text: 'Bores a long tunnel and carries you through it. Does not use your action.' },
  rope: { name: 'Vine Rope', kind: 'aim', cd: 1, free: 1, text: 'Swing across the map, up to three grabs. Does not use your action.' },
  rifle: { name: 'Long Rifle', kind: 'aim', dmg: 45, cd: 3, text: 'One precise shot. Ignores wind.' },
  keg: { name: 'Popcorn Keg', kind: 'use', dmg: 75, r: 80, cd: 3, text: 'Drop it, then run. Four seconds.' },
  shield: { name: 'Shield Wall', kind: 'use', cd: 3, text: 'Halves damage to you and nearby teammates until your next turn.' },
};
export const CORE = ['bazooka', 'grenade', 'bat', 'shovel'];

export const ROLES = {
  gunner: { name: 'Gunner', sig: 'storm', hp: 100, perk: 'Sees a much longer aiming line.' },
  medic: { name: 'Medic', sig: 'heal', hp: 100, perk: 'Teammates close by heal 5 at the start of your turn.' },
  engineer: { name: 'Engineer', sig: 'sentry', hp: 100, perk: 'Builds one free plank every turn.' },
  digger: { name: 'Digger', sig: 'drill', hp: 100, perk: 'Digs more than twice as far. Half fall damage.' },
  scout: { name: 'Scout', sig: 'rope', hp: 90, perk: 'Faster, jumps higher, carries four items.' },
  sniper: { name: 'Sniper', sig: 'rifle', hp: 90, perk: 'Wind pushes this hamster\'s shots half as much.' },
  bomber: { name: 'Bomber', sig: 'keg', hp: 100, perk: 'Explosions do 20% more damage.' },
  guard: { name: 'Guard', sig: 'shield', hp: 130, perk: 'Tough, and hard to knock around. A bit slow.' },
};
export const ROLE_IDS = Object.keys(ROLES);
export const DEFAULT_TEAM = ['gunner', 'medic', 'engineer', 'scout', 'digger', 'sniper', 'bomber', 'guard'];

/** How often each item turns up in crates and snack bowls. */
export const LOOT = [['pea', 5], ['ball', 4], ['walnut', 4], ['rain', 3], ['trap', 4], ['plank', 4], ['tube', 3], ['medkit', 4], ['golden', 1]];

export const NAMES = [
  ['Pip', 'Nibbles', 'Waffle', 'Biscuit', 'Peanut', 'Momo', 'Pickle', 'Tofu'],
  ['Bandit', 'Rolo', 'Crumbs', 'Ziggy', 'Mochi', 'Fudge', 'Olive', 'Turbo'],
];

export const RULES = {
  gravity: 0.16, radius: 11, retreat: 300, bowlRest: 3, suddenRound: 10, waterStep: 36,
  digs: 5, diggerDigs: 12, cheeks: 3, scoutCheeks: 4,
};
