// Which surface each material number of each map is made of. Names are those at the top of js/sim/maps/<map>.js.
import { SOIL, ROCK, PLANK, BARK, METAL, PLASTIC, BRICK, SAND, SNOW, ICE, FABRIC, FOAM, CREAM, LEAF, CRYSTAL, LAVA } from './surfaces.js';

/** World units one tile of each surface covers. */
export const SCALE = [150, 190, 130, 90, 140, 120, 110, 110, 150, 180, 72, 130, 130, 80, 90, 150];
/** A material: surface, roughness, metal, glow strength, glow tint (times the paint). */
const M = (surface, rough, metal = 0, glow = 0, tint = '#ffffff') => ({ surface, rough, metal, glow, tint });

const wood = M(PLANK, 0.7); const bark = M(BARK, 0.9); const rock = M(ROCK, 0.85); const brick = M(BRICK, 0.85); const sand = M(SAND, 0.92);
const snow = M(SNOW, 0.7); const ice = M(ICE, 0.12); const cloth = M(FABRIC, 0.95); const sponge = M(FOAM, 0.9); const cream = M(CREAM, 0.38);
const leaf = M(LEAF, 0.7); const enamel = M(PLASTIC, 0.22); const plastic = M(PLASTIC, 0.35); const steel = M(METAL, 0.35, 0.7); const gold = M(METAL, 0.28, 0.75);
const chrome = M(METAL, 0.14, 0.75); const soil = M(SOIL, 0.9);

/** Numbers every map has. A map may give 20 to 22 its own look. */
const SHARED = { 1: soil, 2: wood, 3: sponge, 20: ice, 21: plastic, 22: M(CREAM, 0.1), 23: brick, 24: M(ROCK, 0.8), 25: M(BRICK, 0.6), 26: M(ROCK, 0.95), 27: wood };
const MATS = {
  // STEEL WHITE TOP TILE RED GREEN CHEESE BLUE BREAD DOOR
  bigkitchen: [steel, enamel, M(ROCK, 0.3, 0.2), enamel, enamel, enamel, sponge, enamel, sponge, wood],
  // BOARD WALL WALL QUILT QUILT PILLOW BLOCK BOOK RULER CARD PILLOW
  fort: [wood, cloth, cloth, cloth, cloth, cloth, wood, plastic, wood, brick, cloth],
  // BAG TIMBER STEEL FORT FORT TOOTH
  trenches: [cloth, wood, M(METAL, 0.6, 0.5), M(ROCK, 0.8), M(ROCK, 0.8), M(ROCK, 0.75)],
  // WOOD_P BARK LEAF CLAY RED WHITE WICKER TIN STONE ORANGE STEM YELLOW DIRT ROOF SKIN BOARD
  meadow: [wood, bark, leaf, brick, enamel, enamel, cloth, steel, rock, plastic, leaf, plastic, soil, brick, cream, wood],
  // PLANK ROOF ROCK STONE SNOW LOG
  peaks: [wood, brick, rock, rock, snow, bark],
  // ROCK PLANK TIMBER RED TEAL CACTUS GOLD BRICK WHITE
  canyon: [rock, wood, wood, wood, wood, M(LEAF, 0.55), gold, brick, wood],
  // STONE WOOD HULL WICKER BOW BOW BOW BOW WALL ROOF
  sky: [rock, wood, wood, cloth, enamel, enamel, enamel, enamel, brick, brick],
  // HULL RED GLASS STEEL RIND GOLD BLUEMOULD SOLAR CHEESE
  moon: [M(METAL, 0.4, 0.35), enamel, M(ICE, 0.06, 0, 0.08), steel, sponge, gold, M(FOAM, 0.8, 0, 0.1), M(PLASTIC, 0.1, 0.4, 0.22, '#9ac8ff'), M(FOAM, 0.65)],
  // CYAN PINK LIME WOOD STEEL GOLD SLATE BRICK
  caves: [M(CRYSTAL, 0.12, 0, 0.9), M(CRYSTAL, 0.12, 0, 0.9), M(CRYSTAL, 0.12, 0, 0.8), wood, steel, M(METAL, 0.28, 0.75, 0.05), rock, brick],
  // SHEET BLOCK WOODEN SHELF PILLAR RED WHITE STONE THIN
  pond: [ice, snow, wood, ice, ice, enamel, snow, rock, ice],
  // BAMBOO BASALT THATCH WOODEN OBSIDIAN RED MAGMA JUNGLE
  volcano: [M(PLANK, 0.4), rock, M(BARK, 0.9), wood, M(CRYSTAL, 0.12, 0.2), enamel, M(LAVA, 0.7, 0, 0.75, '#ffd0a0'), leaf],
  // SAND RED BLUE (unused) WOOD WAFFLE YELLOW WET LEAF TRUNK SHELL
  castle: [sand, enamel, enamel, sand, wood, brick, enamel, M(SAND, 0.3), leaf, bark, enamel],
  // SHAVE TRAY ORANGE GREEN PINK YELLOW RED BLUE LADDER HOUSE ROOF CERAMIC METAL SEED BARK
  cage: [sand, plastic, plastic, plastic, plastic, enamel, enamel, enamel, wood, wood, brick, M(PLASTIC, 0.12), steel, bark, bark],
  // CHINA WOOD HULL SUDS DUCK BEAK SOAP CHROME PLANK MINT GRAPE
  isles: [M(PLASTIC, 0.12), wood, wood, M(FOAM, 0.3), enamel, enamel, M(CREAM, 0.2), chrome, wood, plastic, plastic],
  // STALK RED PURPLE TEAL BARK INNER VINE PLASTER PINK STONE GLOW MOSS DIRT DECK
  toadstool: [cream, M(PLASTIC, 0.3, 0, 0.06), M(PLASTIC, 0.3, 0, 0.12), M(PLASTIC, 0.3, 0, 0.12), bark, wood, leaf, brick, brick, rock, M(CREAM, 0.5, 0, 1.3), leaf, soil, wood],
  // WAFER DOUGH ICING CHOC CANE MINT STEEL COPPER RED BLUE LEMON CREAM
  donut: [brick, sponge, M(CREAM, 0.3), M(CREAM, 0.25), M(PLASTIC, 0.1), enamel, steel, gold, enamel, enamel, enamel, cream],
};
const OWN = {
  trenches: { 22: M(SOIL, 0.25) }, castle: { 20: cream, 21: cloth }, sky: { 21: M(SNOW, 1) }, isles: { 21: sponge }, toadstool: { 21: M(PLASTIC, 0.25, 0, 0.1) }, donut: { 21: enamel },
};

/**
 * How the ground (material 1) is layered. top: living layer and how thick; soil below it; deep: rock below `at` units.
 * damp: dark wet edges. stones: how much the embedded stones stand out. wall: tint of the dug-out back wall.
 */
const G = (top, thick, soil, deep, at, { rough = 0.85, damp = 0, stones = 1, wall = '#8a8a9a' } = {}) => ({ top, thick, soil, deep, at, rough, damp, stones, wall });
const GROUND = {
  bigkitchen: G(PLANK, 9, BRICK, BRICK, 120, { rough: 0.6, stones: 0 }),
  fort: G(FABRIC, 13, SOIL, ROCK, 110, { rough: 0.95, stones: 0.4 }),
  trenches: G(SOIL, 14, SOIL, ROCK, 150, { damp: 0.8 }),
  meadow: G(LEAF, 17, SOIL, ROCK, 85),
  peaks: G(SNOW, 19, ROCK, ROCK, 110, { rough: 0.7, wall: '#7888b0' }),
  canyon: G(SAND, 13, SOIL, ROCK, 70),
  sky: G(LEAF, 17, SOIL, ROCK, 90),
  moon: G(CREAM, 12, FOAM, FOAM, 130, { rough: 0.6, stones: 0.3, wall: '#8a6a60' }),
  caves: G(SAND, 10, ROCK, ROCK, 90, { damp: 1, wall: '#70709a' }),
  pond: G(SNOW, 13, ROCK, ICE, 90, { rough: 0.6, damp: 0.5, stones: 0.5, wall: '#6890a8' }),
  volcano: G(ROCK, 10, SOIL, LAVA, 90, { wall: '#90707a' }),
  castle: G(SAND, 15, SAND, SAND, 130, { rough: 0.92, stones: 0.5, wall: '#a89070' }),
  cage: G(SAND, 13, PLANK, PLANK, 100, { rough: 0.95, stones: 0 }),
  isles: G(CREAM, 11, PLASTIC, PLASTIC, 120, { rough: 0.3, stones: 0 }),
  toadstool: G(LEAF, 16, SOIL, ROCK, 85, { damp: 0.7 }),
  donut: G(CREAM, 18, FOAM, FOAM, 80, { rough: 0.35, stones: 0, wall: '#a8786a' }),
};

export const ground = (id) => GROUND[id] || GROUND.meadow;
/** The lookup picture for a map, 32 x 2 texels: (surface, roughness, metal, scale / 4) over (glow tint, glow / 2). */
export function table(id) {
  const data = new Uint8Array(32 * 2 * 4);
  const all = { ...SHARED, ...Object.fromEntries((MATS[id] || []).map((m, i) => [i + 4, m])), ...OWN[id], 1: { ...soil, surface: ground(id).soil } };
  for (let i = 0; i < 32; i++) {
    const m = all[i] || all[2];
    data.set([m.surface, m.rough * 255, m.metal * 255, SCALE[m.surface] / 4], i * 4);
    data.set([1, 3, 5].map((k) => parseInt(m.tint.slice(k, k + 2), 16)).concat(Math.min(255, m.glow * 127)), (32 + i) * 4);
  }
  return data;
}
