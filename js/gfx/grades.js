// The colour mood of each map, used by post.js. Small numbers go a long way.
//   exp     exposure; temp white balance (+ warm, - cool); tint (+ pink, - green)
//   lift    added to the darks, gain multiplies the lights, gamma bends the middle (above 1 is brighter)
//   dark    colour pushed into shadows; light colour pushed into highlights (split toning, as offsets)
//   sat     saturation; vib extra saturation for dull colours only; con contrast (S curve)
//   vig     how dark the corners get; bloom how strong the glow is
const BASE = { exp: 1, temp: 0, tint: 0, lift: [0, 0, 0], gain: [1, 1, 1], gamma: 1, dark: [0, 0, 0], light: [0, 0, 0], sat: 1, vib: 0, con: 0.1, vig: 0.15, bloom: 1 };
const G = (o) => ({ ...BASE, ...o });
export const GRADES = {
  // warm, clean morning light
  bigkitchen: G({ temp: 0.05, dark: [0.012, -0.004, -0.008], light: [0.025, 0.008, -0.03], vib: 0.14, con: 0.16 }),
  // storybook dusk: plum shadows, lamp-orange lights
  fort: G({ temp: 0.02, tint: 0.04, gamma: 1.03, dark: [0.035, -0.012, 0.045], light: [0.06, 0.012, -0.05], sat: 1.05, vib: 0.15, con: 0.14, vig: 0.3, bloom: 1.25 }),
  // old photograph: brown lights, green-grey shadows
  trenches: G({ temp: 0.04, tint: -0.02, dark: [-0.004, 0.006, 0.004], light: [0.035, 0.016, -0.04], sat: 0.94, vib: 0.1, con: 0.18, vig: 0.24, bloom: 1.05 }),
  // golden morning garden
  meadow: G({ temp: 0.07, dark: [-0.012, 0.006, 0.022], light: [0.045, 0.018, -0.05], vib: 0.2, con: 0.18, vig: 0.17, bloom: 0.9 }),
  // crisp cold shadows under a sunset
  peaks: G({ temp: -0.03, dark: [-0.012, -0.006, 0.05], light: [0.055, 0.006, -0.025], sat: 1.06, vib: 0.14, con: 0.24, bloom: 0.9 }),
  // dusty western: ochre lights, teal-brown shadows
  canyon: G({ temp: 0.08, lift: [0.02, 0.008, 0], dark: [-0.008, 0, 0.012], light: [0.04, 0.012, -0.065], sat: 0.98, vib: 0.1, con: 0.22, vig: 0.24, bloom: 0.85 }),
  // breezy, airy and bright
  sky: G({ temp: -0.02, gamma: 1.04, lift: [0.006, 0.01, 0.024], light: [0.018, 0.006, -0.008], sat: 1.04, vib: 0.18, con: 0.09, vig: 0.1 }),
  // moonlight with purple shadows
  moon: G({ temp: -0.06, tint: 0.02, dark: [0.03, -0.012, 0.055], light: [-0.012, 0.008, 0.035], vib: 0.18, con: 0.2, vig: 0.28, bloom: 1.2 }),
  // neon crystal mine
  caves: G({ gamma: 1.08, dark: [0.012, -0.012, 0.04], light: [-0.02, 0.025, 0.035], sat: 1.14, vib: 0.3, con: 0.15, vig: 0.23, bloom: 1.5 }),
  // under water: teal all the way down
  pond: G({ temp: -0.06, tint: -0.03, dark: [-0.022, 0.022, 0.035], light: [-0.03, 0.022, 0.012], vib: 0.18, con: 0.14, vig: 0.28, bloom: 1.2 }),
  // hot and smoky
  volcano: G({ temp: 0.07, gamma: 1.05, lift: [0.018, 0, 0], dark: [0.03, -0.012, -0.004], light: [0.055, 0.008, -0.06], sat: 1.07, vib: 0.1, con: 0.16, vig: 0.24, bloom: 1.35 }),
  // sun-bleached beach
  castle: G({ exp: 1.02, temp: 0.03, gamma: 1.02, lift: [0.028, 0.026, 0.02], light: [0.022, 0.014, -0.022], sat: 0.95, vib: 0.14, con: 0.12, vig: 0.1, bloom: 1.05 }),
  // cozy corner by the window
  cage: G({ temp: 0.09, dark: [0.02, 0, -0.014], light: [0.028, 0.008, -0.035], vib: 0.14, con: 0.14, vig: 0.2, bloom: 0.9 }),
  // bathroom pastel: soft and cool
  isles: G({ temp: -0.01, tint: 0.02, gamma: 1.03, lift: [0.022, 0.012, 0.032], light: [0.012, -0.004, 0.012], sat: 1.02, vib: 0.2, con: 0.07, vig: 0.12, bloom: 0.85 }),
  // stormy night with glowing teal
  toadstool: G({ temp: -0.05, tint: -0.02, dark: [-0.016, 0.006, 0.038], light: [-0.028, 0.038, 0.022], sat: 1.04, vib: 0.22, con: 0.22, vig: 0.3, bloom: 1.4 }),
  // candy shop
  donut: G({ tint: 0.04, gamma: 1.03, dark: [0.026, -0.006, 0.032], light: [0.022, -0.004, 0.012], sat: 1.07, vib: 0.2, con: 0.1, vig: 0.14 }),
};
/** The same map once sudden death has begun: harder, redder, closing in. */
export const sudden = (g) => ({ ...g, exp: g.exp * 0.93, dark: [g.dark[0] + 0.05, g.dark[1] - 0.03, g.dark[2] + 0.012], light: [g.light[0] + 0.045, g.light[1] - 0.016, g.light[2] - 0.06], sat: g.sat * 0.94, con: g.con + 0.18, vig: g.vig + 0.22 });
/** War film: thinner colour, colder shadows, warmer lights, harder contrast. */
export const film = (g, mute = 0) => ({ ...g, sat: g.sat * (0.8 - mute), vib: g.vib * 0.4, con: g.con + 0.14, vig: g.vig + 0.12, dark: [g.dark[0] - 0.012, g.dark[1] + 0.002, g.dark[2] + 0.014], light: [g.light[0] + 0.012, g.light[1] + 0.004, g.light[2] - 0.014] });
