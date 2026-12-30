// Air pass: fog, light shafts, dust and rain.
export class Atmosphere {
  constructor(R) { this.R = R; }
  setMap() {}
  resize() {}
  /** Return false when this map or quality needs none: then src goes straight on. Otherwise read src, write dst and return true. */
  render(R, src, dst) { return false; }
}
