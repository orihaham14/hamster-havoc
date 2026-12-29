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
