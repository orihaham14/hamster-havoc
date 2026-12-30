// The light of each map. Colours are what you see on a screen (#rrggbb); the renderer makes them linear.
//   sun     direction TOWARDS the light: x right, y down (so negative is above), z towards the player
//   power   brightness of it; sunCol its colour; shade how dark its shadows are, 0..1
//   rain    how hard it rains, 0..1 (snow on peaks). Wet surfaces shine more
//   sky     ambient light from above; ground ambient light from below
const L = (sun, power, sunCol, shade, sky, ground, rain = 0) => ({ sun, power, sunCol, shade, sky, ground, rain });
export const LOOKS = {
  bigkitchen: L([-0.45, -0.7, 0.6], 2.2, '#ffe2b0', 0.6, '#cfd6e6', '#8a6a50'),
  fort: L([0.4, -0.7, 0.6], 1.2, '#9fb4ff', 0.7, '#59599a', '#4a3448'),
  meadow: L([-0.5, -0.75, 0.55], 2.5, '#fff0c8', 0.65, '#a8cdf0', '#6a7a48'),
  peaks: L([0.6, -0.5, 0.55], 2.2, '#ffc890', 0.65, '#a59ad8', '#6a70a0', 0.7),
  canyon: L([0.5, -0.7, 0.55], 2.6, '#ffe6b0', 0.7, '#a8d0e0', '#a06848'),
  sky: L([-0.4, -0.75, 0.55], 2.6, '#fff4d0', 0.6, '#b0d8ff', '#a8c0e0', 0.6),
  moon: L([-0.6, -0.6, 0.5], 1.9, '#b8dcff', 0.8, '#40407c', '#54406a'),
  caves: L([-0.3, -0.7, 0.7], 0.9, '#a8a0e8', 0.7, '#4a4480', '#33284e'),
  pond: L([0.5, -0.7, 0.6], 1.3, '#bfe0ff', 0.6, '#3f6a90', '#28465e'),
  volcano: L([0.35, -0.6, 0.6], 1.5, '#ffb070', 0.7, '#7a4468', '#8a3a28'),
  castle: L([-0.45, -0.75, 0.55], 2.6, '#fff2cc', 0.65, '#a8dcf4', '#c0a070'),
  cage: L([-0.5, -0.65, 0.6], 2.2, '#fff0d0', 0.55, '#c4e0d8', '#a08460'),
  isles: L([0.4, -0.7, 0.6], 2.1, '#fff0ea', 0.5, '#d8d0f0', '#90c8c8', 0.4),
  toadstool: L([0.4, -0.7, 0.6], 1.1, '#b8d8ff', 0.7, '#40608c', '#3a3a60', 1),
  donut: L([-0.45, -0.7, 0.6], 2.2, '#fff0e4', 0.55, '#f0c4e0', '#b87a78'),
};
