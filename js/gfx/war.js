// The battlefield side of each map: its sky, its wreckage and how far the war has eaten into it.
//   sky     [high, horizon] seen colours; cloud 0..1 cover; stars 0..1; fire glow on the horizon; plume columns of smoke
//   sun     [x, y] in the picture and colour of the sun or moon behind the clouds; null hides it
//   haze    how much distance swallows the far ruins; town: houses on the skyline
//   mud     colour of the churned top; mudness 0..1 how much lies on floors; pool 0..1 how many puddles
//   top     colours of what still grows (or lies) on the ground
//   fade    how much colour the paint of the map has lost; torn how many holes the backdrop has, above y = floor; row: where the ruins stand, if not on that floor
//   water   colour of the water (null keeps the map's); look: changes to looks.js; mute: colour taken out of the whole picture; decor: number of things standing around; solid: leaves out painted wire and hedgehogs, as the map has real ones; fires: burning drums
const STYLE = { brick: '#8a5542', plaster: '#b3a68e', stone: '#8d877c', wood: '#7a6046', bark: '#5a4c40', bag: '#a8916a', steel: '#6b5a50', town: true };
const W = (o) => ({ cloud: 0.7, stars: 0, fire: 0.3, plume: 1, sun: null, haze: 0.5, mudness: 0.8, pool: 0.6, fade: 0.5, torn: 0.5, floor: 1200, water: null, look: {}, decor: 1, mute: 0, fires: 1, ...o, style: { ...STYLE, mud: o.mud, ...o.style } });
export const WAR = {
  // bombed-out kitchen, open to a grey morning
  bigkitchen: W({ sky: ['#6e7b86', '#d9c4a0'], sun: [0.68, 0.62, '#ffdca4'], mud: '#5b4a38', top: ['#7a6a50', '#55452f'], fade: 0.42, pool: 0.45, floor: 1530, water: '#4d6a6c', look: { sunCol: '#ffd9a8', sky: '#a9b4c0' }, style: { plaster: '#c4b08a' } }),
  // night raid, searchlights and fires
  fort: W({ sky: ['#141a30', '#5a4048'], cloud: 0.62, stars: 0.5, fire: 0.9, sun: [0.3, 0.7, '#c4d0f0'], mud: '#4a3d34', top: ['#5c4c3a', '#3c3126'], mute: 0.3, fade: 0.55, floor: 1170, water: '#2b3a52', haze: 0.45 }),
  // the Western Front: rain, mud and burning farms
  trenches: W({ sky: ['#4f595d', '#cbb894'], cloud: 0.88, fire: 0.55, plume: 1.3, sun: [0.5, 0.6, '#ffe2ac'], mud: '#4f3d2b', top: ['#6b5c3c', '#463723'], mute: 0.08, fade: 0.25, mudness: 1, pool: 1, torn: 0, floor: 1170, water: '#4f5344', haze: 0.55, decor: 0.7, solid: 1, look: { rain: 0.7 } }),
  // the garden after the front came through: rain, mud, burnt lawn
  meadow: W({ sky: ['#56636c', '#c9bfa6'], cloud: 0.86, sun: [0.76, 0.6, '#ffe6b8'], mud: '#54412e', top: ['#6f7038', '#4a4526'], fade: 0.5, pool: 1, torn: 0.62, floor: 1236, water: '#5a5f4c', look: { sunCol: '#ffe2b4', power: 2.2, sky: '#a3b0b8', ground: '#6a5a44', rain: 0.5 }, decor: 1.3 }),
  // frozen mountain front
  peaks: W({ sky: ['#4c5878', '#e0b490'], cloud: 0.6, sun: [0.7, 0.62, '#ffd09a'], mud: '#d4dbe6', top: ['#e9eef4', '#aab6ca'], mute: 0.08, fade: 0.45, mudness: 0.25, pool: 0.25, torn: 0.35, floor: 1420, kind: 'peaks', style: { mud: '#aeb8c8', brick: '#6e5a52', plaster: '#a39c94' }, haze: 0.55 }),
  // dust and burning wagons
  canyon: W({ row: 1225, mute: 0.12, sky: ['#7d8a86', '#e8bd80'], cloud: 0.42, sun: [0.66, 0.5, '#ffe0a0'], mud: '#8a5f3c', top: ['#b08a54', '#7c5a34'], fade: 0.42, pool: 0.3, torn: 0.4, floor: 880, water: '#5c5a40', haze: 0.62, style: { brick: '#a5623c', plaster: '#c9a274', stone: '#a8865e' } }),
  // storm over the airships
  sky: W({ sky: ['#4d6078', '#c8c4b8'], cloud: 0.92, sun: [0.3, 0.45, '#fff0c8'], mud: '#5a4a34', top: ['#6c7a3c', '#454c28'], mute: 0.05, fade: 0.5, pool: 0.8, torn: 0.3, floor: 1e5, fire: 0.2, haze: 0.66, decor: 0.6 }),
  // wrecked colony
  moon: W({ fires: 0, water: '#46583a', sky: ['#070914', '#2c2838'], cloud: 0.12, stars: 1, sun: [0.8, 0.3, '#cfe4ff'], mud: '#8a7440', top: ['#c0a860', '#8a703a'], mute: 0.25, fade: 0.6, mudness: 0.5, pool: 0, torn: 0.3, floor: 1160, fire: 0.25, plume: 0.4, haze: 0.4, style: { town: false } }),
  // flooded tunnels
  caves: W({ sky: ['#15141f', '#2a2636'], kind: 'cave', cloud: 0, mud: '#453a36', top: ['#74686a', '#4a4046'], mute: 0.35, fade: 0.75, pool: 0.9, torn: 0, fire: 0, plume: 0, decor: 0.8, style: { town: false } }),
  // winter harbour at night
  pond: W({ fires: 0, sky: ['#0c1526', '#34485a'], cloud: 0.5, stars: 0.7, sun: [0.8, 0.25, '#dcecff'], mud: '#4c5a60', top: ['#a9bcc4', '#66808c'], mute: 0.12, fade: 0.55, mudness: 0.3, pool: 0, torn: 0, fire: 0.5, haze: 0.5, decor: 0.6 }),
  // ash and fire
  volcano: W({ row: 1516, mute: 0.1, sky: ['#241a22', '#b0502c'], cloud: 0.8, sun: [0.5, 0.72, '#ff9a50'], mud: '#4a3834', top: ['#7a5a4a', '#4c3630'], fade: 0.45, mudness: 0.7, pool: 0, torn: 0, fire: 1, haze: 0.5, plume: 1.4, style: { town: false } }),
  // the landing beach
  castle: W({ row: 1374, sky: ['#76868e', '#dcd2b8'], cloud: 0.8, sun: [0.7, 0.5, '#fff0cc'], mud: '#8a7452', top: ['#c0a878', '#8c754e'], fade: 0.48, pool: 0.9, torn: 0.4, floor: 1240, water: '#4c6a70', haze: 0.6, decor: 1.3, look: { sky: '#aebcc2' }, style: { plaster: '#c2b08a' } }),
  // the last house standing
  cage: W({ sky: ['#707c7c', '#d8c8a0'], sun: [0.35, 0.55, '#ffe4b0'], mud: '#5e4c36', top: ['#94784c', '#664f30'], fade: 0.45, pool: 0.5, torn: 0.22, floor: 1470, water: '#4a6068', look: { sky: '#b0bcb8' } }),
  // naval battle in the bath
  isles: W({ row: 1345, sky: ['#5d6b78', '#c8c4bc'], cloud: 0.9, sun: [0.28, 0.5, '#fff0dc'], mud: '#5c5648', top: ['#a09a88', '#6e6858'], fade: 0.5, pool: 0.7, torn: 0.5, floor: 1200, water: '#4a6a74', fire: 0.45, haze: 0.62, look: { rain: 0.6, sky: '#a8b2bc' } }),
  // night fight in a wrecked wood
  toadstool: W({ row: 1558, sky: ['#0d1424', '#34424c'], cloud: 0.75, stars: 0.3, sun: [0.16, 0.2, '#d4e4f4'], mud: '#3f3830', top: ['#4a5a3c', '#2f3626'], mute: 0.15, fade: 0.55, pool: 1, torn: 0, water: '#33525c', fire: 0.55, haze: 0.45, style: { town: false } }),
  // the shelled factory
  donut: W({ mute: 0.14, sky: ['#6c6470', '#d8a890'], cloud: 0.75, sun: [0.7, 0.6, '#ffd8b0'], mud: '#54402f', top: ['#8a6a66', '#5c443e'], fade: 0.5, pool: 0.7, torn: 0.36, floor: 1390, fire: 0.6, look: { sky: '#b8a8b0', sunCol: '#ffe0c4' }, style: { brick: '#96584a' } }),
};
