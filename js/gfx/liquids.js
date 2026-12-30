// What fills the bottom of each map. The colour comes from the map's theme; this says how it behaves.
//   kind    one of the KINDS below (the water shader branches on it)
//   mirror  how strongly it reflects, 0..1
//   murk    units of depth after which little shows through
//   ripple  how much the mirror picture breaks up
//   wave    height of the waves in units; speed how fast they move
//   edge    what floats on the line: 0 a little foam, 1 bath suds, 2 ice floes, 3 sea surf
export const KINDS = { water: 0, chocolate: 1, lava: 2, slime: 3, cloud: 4 };
const L = (kind, mirror, murk, ripple, wave, speed, edge = 0) => ({ kind: KINDS[kind], mirror, murk, ripple, wave, speed, edge });
const WATER = L('water', 0.92, 60, 1, 1, 1);
const OWN = {
  donut: L('chocolate', 0.3, 8, 0.5, 0.8, 0.45),
  volcano: L('lava', 0, 8, 0, 0.9, 0.35),
  moon: L('slime', 0.5, 24, 0.6, 1.1, 0.5),
  sky: L('cloud', 0, 30, 0, 1, 0.5),
  pond: L('water', 1, 45, 0.55, 0.5, 0.7, 2),
  peaks: L('water', 0.95, 50, 0.7, 0.8, 0.8, 2),
  isles: L('water', 0.85, 70, 0.9, 0.9, 1, 1),
  bigkitchen: L('water', 0.9, 70, 0.8, 0.7, 0.9, 1),
  castle: L('water', 0.85, 65, 1.3, 1.3, 1.15, 3),
  cage: L('water', 0.9, 80, 0.7, 0.6, 0.8),
  caves: L('water', 0.95, 55, 0.6, 0.6, 0.7),
};
export const liquid = (id) => OWN[id] || WATER;
