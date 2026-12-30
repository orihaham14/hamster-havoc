// The air of each map, read by atmosphere.js.
//   fog     haze over the far background (optical depth), mist the extra that lies low over the water, fall how high it reaches
//   tint    colour of the haze; shaft strength of the sun beams; glow how much lamps light up the air
//   dust    what floats about: kind 0 motes, 1 twinkles, 2 bubbles, 3 blown sand. amount 0..1 of places taken,
//           col its colour (power above 1 glows by itself), rise units a second, blow how hard the wind takes it
//   ash     colour of dark flakes falling in the far layer, if any
const D = (kind, col, amount, rise = 3, blow = 22, power = 1) => ({ kind, col, amount, rise, blow, power });
const W = (fog, mist, fall, tint, shaft, glow, dust, ash = null) => ({ fog, mist, fall, tint, shaft, glow, dust, ash });
export const WEATHER = {
  bigkitchen: W(0.07, 0.06, 260, '#ffe6c4', 0.09, 0.5, D(0, '#fff0cc', 0.4, 2, 9)),
  fort: W(0.16, 0.14, 300, '#4a4480', 0.04, 1, D(0, '#c4ccff', 0.35, 2, 7)),
  trenches: W(0.17, 0.3, 320, '#c4bda4', 0.05, 0.8, D(0, '#e8dcc0', 0.25, 3, 30)),
  meadow: W(0.11, 0.1, 280, '#cfeaff', 0.07, 0.4, D(0, '#ffe45c', 0.3, 5, 30, 1.3)),
  peaks: W(0.18, 0.28, 360, '#c8bcec', 0.07, 0.6, D(1, '#ffffff', 0.08, -4, 20)),
  canyon: W(0.13, 0.18, 320, '#ffd4a0', 0.07, 0.4, D(3, '#ffe0a8', 0.3, -3, 140)),
  sky: W(0.1, 0.12, 300, '#d4e0ff', 0.055, 0.4, D(0, '#ffffff', 0.18, 4, 40)),
  moon: W(0.14, 0.22, 340, '#46448c', 0.018, 0.9, D(1, '#bfe0ff', 0.22, 1, 3, 1.6)),
  caves: W(0.26, 0.3, 500, '#2c3668', 0.05, 1.3, D(1, '#a8f4ff', 0.26, 2, 4, 2.2)),
  pond: W(0.22, 0.55, 220, '#5c8cb8', 0.045, 1, D(0, '#d8f0ff', 0.28, -5, 16)),
  volcano: W(0.24, 0.4, 420, '#8a3438', 0.05, 1, D(0, '#ff8a28', 0.42, 34, 24, 3.5), '#2a2028'),
  castle: W(0.08, 0.1, 260, '#d4f2ff', 0.07, 0.4, D(1, '#fff4c8', 0.1, -2, 26)),
  cage: W(0.09, 0.07, 260, '#e6f0d8', 0.09, 0.5, D(0, '#fff2cc', 0.42, 2, 6)),
  isles: W(0.11, 0.24, 240, '#e4f4ff', 0.05, 0.5, D(2, '#f0fcff', 0.24, 22, 10)),
  toadstool: W(0.27, 0.45, 380, '#285870', 0.035, 1.2, D(0, '#70ffb8', 0.2, 9, 12, 2.6)),
  donut: W(0.09, 0.12, 280, '#ffcce4', 0.05, 0.5, D(1, '#ffffff', 0.2, -6, 14, 1.3)),
};
