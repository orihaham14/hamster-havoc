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

`js/net.js` finds the other tablet in one of two ways: a Claude artifact room, or a
direct connection through PeerJS and its free public broker when hosted elsewhere.

## Where things are

| Path | What it holds |
| --- | --- |
| `js/sim/data.js` | Weapons, roles, loot and rules. Tune the game here |
| `js/sim/maps.js` | The 14 maps |
| `js/sim/sim.js` | Turns, movement, weapons and damage |
| `js/match.js`, `js/net.js` | Keeping two tablets in step |
| `js/view.js`, `js/art.js`, `js/sound.js` | Drawing and sound |
| `js/main.js` | Screens, lobby and touch controls |

Code in `js/sim/` must give identical results in every browser. Use `dsin`, `dcos`
and `rnd` from `core.js`, never `Math.sin`, `Math.pow` or `Math.random`.

PeerJS (`vendor/`) is MIT licensed.
