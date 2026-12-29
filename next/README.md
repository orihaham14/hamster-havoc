# Test version

A complete copy of the game with bigger maps and new weapons, served at `/hamster-havoc/next/`.
The main game at the root is untouched. Saves and room codes are kept apart (`version` in `js/sim/rules.js`).

| Path | What it holds |
| --- | --- |
| `js/sim/weapons/` | One file per weapon: rules, picture and text. `index.js` lists them and explains the fields |
| `js/sim/maps/` | One file per map. `bigkitchen.js` shows `big`, `gear`, `back` and coloured cells |
| `js/sim/gear/` | Working parts of maps: burners, toasters, pipes |
| `js/sim/sim.js` | Turns, movement, damage, and the shared fire, foam and steering |
| `js/sim/rules.js`, `js/sim/data.js` | Game-wide numbers, and roles |

Code in `js/sim/` must give identical results in every browser. Use `dsin`, `dcos`, `len` and
`rnd` from `core.js`, never `Math.sin`, `Math.hypot`, `Math.pow` or `Math.random`.

`npm test` plays full matches on every map, and checks that a hamster can walk to nearly every
part of each big map and always starts near an enemy.

## Making a map

Copy the approach of `js/sim/maps/bigkitchen.js`. A map file exports:

| Field | Meaning |
| --- | --- |
| `name`, `text` | Shown when choosing. `text` is one short line on what is special here |
| `theme`, `colors` | `theme: '<own id>'` and `colors: { sky, far, soil, top, top2, water, sun, shape, mats, paint }`, in the format of `THEMES` in `js/art.js` |
| `colors.mats` | Look of cell values 4 to 19: `{ 4: [body, top edge, pattern] }`. A pattern is a tile size or `(x, y) => brightness` |
| `colors.paint(c, n, w, h)` | Optional own background, called for the still layers n = 0 (far), 1, 2 (near) |
| `w`, `h`, `big: 1`, `waterStep` | Size, larger rules, and how far the water rises in sudden death |
| `gravity` | Optional, default 0.16 |
| `make(T, o)` | Builds the ground with `T.rect(x, y, w, h, v)`, `T.circle(x, y, r, v)` and `lib.js`. `v = 0` is air. `o` is the seed for `rnd(o)` |
| `gear`, `parts` | Working parts, and the map's own kinds of them. Interface in `js/sim/gear/index.js` |
| `step(sim)`, `between(sim)`, `setup(sim)` | Map-wide rules each tick, after each turn, and at the start. Keep changing data in `sim.s.map` (plain JSON) |
| `sides: [[x0, x1], [x0, x1]]` | Each team starts on its own side |
| `barrels`, `traps` | How many lie around |
| `back(c, view)`, `front(c, view)` | Painted behind and in front of the solid parts, in world units |

Special ground: `ICE` (slides), `BOUNCE` (springs you up when you drop onto it), `HONEY` (slow, no jumping), from `terrain.js`.
Hamsters have radius 11, climb steps of up to 5 px, jump about 45 px high and 90 px far, and need about 30 px of headroom.
Falling far hurts. Ramps up to about 60 degrees work if the surface is smooth.

`node tools/map.cjs <map> [seed] [out.png] [x y w h]` draws a map and marks the places nobody can walk to.

## Making a weapon

The fields are listed in `js/sim/weapons/index.js`; `lib.js`, `plane.js`, `foam.js` and `chili.js` are good examples.
`sim.emit('fx', { x, y, n, col: [...], say, shake, sfx })` shows puffs of any colour, a floating word, a shake and a sound from `js/sound.js`.

`node tools/weapon.cjs <weapon> [angle] [power] [dx dy]` fires it in the real game and saves a strip of pictures.

## Rules for both

State lives in `sim.s` and must survive `JSON.parse(JSON.stringify())`. Functions, `undefined` and `NaN` must not go in.
Ground may only change through `sim.crater`, `sim.coat` or `sim.change(op)` once a match runs, because rejoining replays those.
