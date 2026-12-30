// The light of each map. Colours are what you see on a screen (#rrggbb); the renderer makes them linear.
//   sun     direction TOWARDS the light: x right, y down (so negative is above), z towards the player
//   power   brightness of it; sunCol its colour; shade how dark its shadows are, 0..1
//   rain    how hard it rains, 0..1 (snow on peaks). Wet surfaces shine more
//   sky     ambient light from above; ground ambient light from below
const L = (sun, power, sunCol, shade, sky, ground, rain = 0) => ({ sun, power, sunCol, shade, sky, ground, rain });
export const LOOKS = {
  bigkitchen: L([-0.45, -0.7, 0.6], 2.0, '#ffe2b0', 0.6, '#cfd6e6', '#8a6a50'),
  fort: L([0.4, -0.7, 0.6], 2.0, '#b0c0ff', 0.7, '#9a90d8', '#80607c'),
  trenches: L([-0.5, -0.65, 0.6], 2.1, '#ffe6be', 0.65, '#a0aab0', '#6a5a44', 0.7),
  meadow: L([-0.5, -0.75, 0.55], 2.5, '#fff0c8', 0.65, '#a8cdf0', '#6a7a48'),
  peaks: L([0.6, -0.5, 0.55], 2.4, '#ffc890', 0.7, '#b8a8e8', '#7a80b0', 0.7),
  canyon: L([0.5, -0.7, 0.55], 2.6, '#ffe6b0', 0.7, '#a8d0e0', '#a06848'),
  sky: L([-0.4, -0.75, 0.55], 2.0, '#fff4d0', 0.55, '#a8d0ff', '#98b0d0', 0.6),
  moon: L([-0.6, -0.6, 0.5], 2.3, '#c4e0ff', 0.8, '#8484c8', '#846a9c'),
  caves: L([-0.3, -0.7, 0.7], 1.3, '#c0b8f8', 0.6, '#a098e0', '#74609c'),
  pond: L([0.5, -0.7, 0.6], 2.0, '#c8e8ff', 0.6, '#78a8d8', '#547c98'),
  volcano: L([0.35, -0.6, 0.6], 2.2, '#ffb878', 0.7, '#b0789c', '#c06c50'),
  castle: L([-0.45, -0.75, 0.55], 2.3, '#fff2cc', 0.65, '#a0d0f0', '#a89068'),
  cage: L([-0.5, -0.65, 0.6], 2.0, '#fff0d0', 0.55, '#c4e0d8', '#988060'),
  isles: L([0.4, -0.7, 0.6], 1.8, '#fff0ea', 0.5, '#c8c4e8', '#88b8b8', 0.4),
  toadstool: L([0.4, -0.7, 0.6], 1.8, '#c4e0ff', 0.7, '#7098c8', '#68689c', 1),
  donut: L([-0.45, -0.7, 0.6], 2.0, '#fff0e4', 0.55, '#e8c0dc', '#b07c78'),
};
