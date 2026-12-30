# Hamster Havoc

A turn-based artillery game for two players, made for tablets in landscape. Plain
JavaScript modules and canvas: no build step and no image files.

## Run it

    npm start        # http://localhost:8080
    npm test         # plays a full match on every map on two simulated devices

Two tabs of one browser can play each other with `?net=tab` in the address.

## How online play works

Both tablets run the same simulation at 60 ticks a second. The player whose turn it
is sends button presses and the other tablet replays them. At every turn both
compare a fingerprint of the match; if they ever differ, player one's copy wins.
The same copy is what a player receives when rejoining with the room code.

`js/net.js` finds the other tablet in one of two ways: a Claude artifact room, or,
when hosted elsewhere, a direct connection through PeerJS and its free public broker.
Some networks block direct connections, so two free public MQTT relays carry the same
messages whenever the direct line is silent. Anyone who knows a room code can read its
messages there, so nothing private may be sent. `window.HH_RELAYS` replaces the relays in tests.

## The bot

`js/bot.js` plays team two on the same tablet through the same button presses as a person. It copies the match, tries walks, drives and
shots there with the real rules, and picks what scored best, thinking a few milliseconds per frame. New maps and vehicles need nothing.
A new weapon needs a line in `KIND`, or the bot never uses it.

## Where things are

| Path | What it holds |
| --- | --- |
| `js/sim/weapons/` | One file per weapon: rules, picture and text. `index.js` lists them and explains the fields |
| `js/sim/maps/` | One file per map |
| `js/sim/vehicles/` | Tank, car, gunboat and helicopter: driving, damage, parking and looks. `index.js` explains the fields |
| `js/sim/gear/` | Working parts of maps: burners, toasters, pipes |
| `js/sim/sim.js` | Turns, movement, damage, and the shared fire, foam and steering |
| `js/sim/rules.js`, `js/sim/data.js` | Game-wide numbers, and roles |
| `js/match.js`, `js/net.js` | Keeping two tablets in step |
| `js/bot.js` | The computer player and its four levels. `LEVELS` at the top holds every number that makes it easier or harder |
| `js/view.js`, `js/art.js`, `js/sound.js` | Painting of characters, props and maps, and sound |
| `js/camera.js` | The close-up camera (`cfg.close`, a room setting) and shakes and rattles (chosen on each tablet) |
| `js/gfx/` | The WebGL2 drawing on top of that: see below |
| `js/main.js` | Screens, lobby and touch controls |
| `tools/` | Pictures of a map, a weapon at work, or the finished look (`look.cjs`) |

Code in `js/sim/` must give identical results in every browser. Use `dsin`, `dcos`, `len` and
`rnd` from `core.js`, never `Math.sin`, `Math.hypot`, `Math.pow` or `Math.random`.
Raise `version` in `js/sim/rules.js` when old saves or older copies can no longer play along.

`npm test` also checks that a hamster can walk to nearly every part of each map.

## How the picture is made

Characters, props and painted ground are ordinary canvas drawings. `js/gfx/renderer.js` puts them together on the
graphics chip, one pass per file: `materials` (surfaces and layers), `lighting` (sun, lamps, shadows), `particles`,
`echo` (a small copy of the last picture, for bounced light and shiny things), `water` (reflections), `atmosphere` (fog, dust, rain) and `post` (glow and colours). The battlefield look comes from
`scenery.js` (sky, ruins on the horizon, wreckage, torn backdrops), `ruins.js` (paints houses, trees, sandbags, wire, guns)
and `war.js` (per map: sky, mud, puddles, damage). None of it is solid. Settings per map are also in `looks.js`,
`lamps.js`, `matmap.js`, `liquids.js`, `weather.js` and `grades.js`. A new map needs a line in each, or it borrows the garden's.

Depth is drawn, never simulated: the match stays flat. `R.eye` is a spot a little above the middle of the picture, and all depth runs towards it.
`materials` paints the sides of the ground that run back to it (`flank`), the backdrop is drawn a little smaller behind them (`R.behind` gives the place of a spot there),
and ruins and skylines slide past more slowly. The front edge of the ground is still exactly where hamsters stand and shots hit.
`DEEP` and `eye` in `renderer.js` set how strong it is. Fine detail (boards, nails, roots, chipped paint, grass) is made in `materials`, at medium and high only.

The menu's Graphics button picks high, medium, low or classic. Auto starts high and steps down when frames come too slowly.
Classic is the plain canvas drawing, also used where WebGL2 is missing.

`node tools/look.cjs <map>[,<map>] [out.png]` takes pictures of a real match. Its options are at the top of the file.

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
| `vehicles` | Optional. How many of each, as `{ tank: 2, car: 2, heli: 1, boat: 1 }`, or exact places, as `[{ kind, x, y }]`. Left out, the game parks the usual ones on flat ground, and a boat on open water at least 420 px wide beside a shore |
| `step(sim)`, `between(sim)`, `setup(sim)` | Map-wide rules each tick, after each turn, and at the start. Keep changing data in `sim.s.map` (plain JSON) |
| `sides: [[x0, x1], [x0, x1]]` | Each team starts on its own side |
| `throw` | Makes everything thrown or shot fly faster, 1.35 for about 80% more distance |
| `barrels`, `traps` | How many lie around |
| `back(c, view)`, `front(c, view)` | Painted behind and in front of the solid parts, in world units |

Special ground: `ICE` (slides), `BOUNCE` (springs you up when you drop onto it), `HONEY` (slow, no jumping), from `terrain.js`.
Hamsters have radius 11, climb steps of up to 5 px, jump about 45 px high and 90 px far, and need about 30 px of headroom.
Falling far hurts. Ramps up to about 60 degrees work if the surface is smooth.

`node tools/map.cjs <map> [seed] [out.png] [x y w h]` draws a map and marks the places nobody can walk to.

## Wide maps and buildings

Every map file describes its old, narrower map. `FRONTS` in `js/sim/maps/index.js` lists where each one is pulled apart
(`cuts`), and `js/sim/maps/wide.js` fills the gap with ground, shell holes, a lake or buildings. Its header explains every field.
Code of a map that needs the final position of something uses `sim.map.X(oldX)`. Keep maps under 8192 wide.

`js/sim/buildings.js` builds houses, flats, works and bunkers out of panels: walls, floors, stairs, roofs, chimneys. A panel falls
when too little of it is left, when what carries it falls, or when a wall has no floor left to hold it. Falling pieces hurt (9 each,
27 at most per hamster and turn) and turn into heaps of rubble. `sim.s.blds` says which panels stand and `sim.s.falls` holds the
pieces in the air. `js/sim/loose.js` does the same for any other piece of a map: after each hole it follows what is around it,
and whatever no longer hangs on the ground or on something big falls. `js/rooms.js` paints the rooms and the falling pieces.

`trenches.js` is built at full width by itself: it exports its own `specs` and `plans` for the buildings, and raises them in `make`.

## Making a weapon

The fields are listed in `js/sim/weapons/index.js`; `lib.js`, `plane.js`, `foam.js` and `chili.js` are good examples.
`sim.emit('fx', { x, y, n, col: [...], say, shake, sfx })` shows puffs of any colour, a floating word, a shake and a sound from `js/sound.js`.

`node tools/weapon.cjs <weapon> [angle] [power] [dx dy]` fires it in the real game and saves a strip of pictures.

Guns and bombs are painted with `paint.js` (`steel`, `wood`, `brass`, `bomb`), so that they look like one set. `sim.trace` finds what a bullet meets,
`sim.hitscan` is one ordinary shot and `sim.strike` damages whatever was met. Shots carry their weapon's id in `w`: `js/sound.js` and `js/gfx/effects.js`
choose the bang and the muzzle flash by it. Gas clouds are in `sim.s.gas`; `sim.stepGas` hurts, moves and thins them after each turn.

## Rules for both

State lives in `sim.s` and must survive `JSON.parse(JSON.stringify())`. Functions, `undefined` and `NaN` must not go in.
Ground may only change through `sim.crater`, `sim.coat` or `sim.change(op)` once a match runs, because rejoining replays those.

PeerJS (`vendor/`) is MIT licensed.
