// Particles: smoke, fire, sparks, debris, splashes. Moves them here and draws them with the GPU.
export class Particles {
  constructor(R) { this.R = R; }
  setMap() {}
  resize() {}
  /** Something happened in the game. The kinds are those in View.events (js/view.js). */
  event(e, view) {}
  /** View.puff's options, called by weapons and gear too. */
  puff(n, x, y, o) {}
  /** Moves everything on, and adds effects that never stop (fuses, flames, trails). Runs before anything is drawn, so R.light works here. */
  update(R, dt, view) {}
  /** Draws on top of dst, which already holds the lit scene in linear light. */
  render(R, dst) {}
}
