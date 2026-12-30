// All sounds are made on the spot with WebAudio.
let ac; let out; let noise;
export let muted = false;
try { muted = localStorage.getItem('hh.muted') === '1'; } catch { /* storage is optional */ }
export function setMuted(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.5; try { localStorage.setItem('hh.muted', v ? '1' : '0'); } catch { /* optional */ } }

/** Browsers only allow audio after a tap, so this runs on the first one. */
export function wake() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
  } catch { ac = null; }
}
function tone(f0, f1, len, type = 'sine', vol = 0.3, at = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + at; const o = ac.createOscillator(); const g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
function hiss(f0, f1, len, vol = 0.4, type = 'lowpass', at = 0) {
  if (!ac || muted) return;
  const t = ac.currentTime + at; const s = ac.createBufferSource(); const f = ac.createBiquadFilter(); const g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len);
}
export const SFX = {
  fx: (e) => { if (e.sfx && e.sfx !== 'fx') SFX[e.sfx]?.(e); }, boing: () => tone(180, 640, 0.22, 'sine', 0.35), coat: () => hiss(900, 300, 0.12, 0.2),
  ignite: () => hiss(400, 2400, 0.5, 0.35, 'bandpass'), burn: () => hiss(3000, 900, 0.25, 0.3, 'bandpass'), puff: () => tone(200, 500, 0.12, 'sine', 0.2),
  foam: () => { hiss(2400, 900, 0.05, 0.4, 'bandpass'); tone(500, 900, 0.05, 'square', 0.07); }, toast: () => { tone(1300, 1300, 0.12, 'triangle', 0.25); hiss(600, 2600, 0.25, 0.25, 'bandpass'); },
  boom: (e) => { const k = Math.min(1.5, (e.r || 40) / 50); hiss(1800, 60, 0.5 + 0.4 * k, 0.55 + 0.2 * k); tone(130, 32, 0.45 * k + 0.2, 'sine', 0.8); hiss(5200, 700, 0.07, 0.4); hiss(420, 70, 1.1 * k + 0.3, 0.22 * k, 'lowpass', 0.14); },
  throw: (e) => {
    if (e.w === 'mortar') { tone(210, 60, 0.2, 'sine', 0.8); hiss(900, 160, 0.16, 0.4); } else if (e.w === 'cannon' || e.w === 'broadside') { hiss(3000, 90, 0.5, 0.6); tone(120, 34, 0.4, 'sine', 0.8); } else if (e.w === 'bazooka' || e.w === 'homing') { hiss(3200, 300, 0.14, 0.5); tone(150, 60, 0.16, 'sine', 0.5); hiss(900, 2400, 0.6, 0.22, 'bandpass', 0.05); } else {
      if (e.w === 'grenade' || e.w === 'walnut') tone(2400, 1900, 0.04, 'triangle', 0.12); hiss(500, 2200, 0.2, 0.22, 'bandpass', 0.03);
    }
  },
  /** A crack, a thump and an echo. Heavier guns have more of each. */
  shot: (e) => {
    if (e.still) return; const k = { atrifle: 1.7, rifle: 1.3, shotgun: 1.5, pea: 1, sentry: 0.9 }[e.w] || 0.6;
    hiss(7000, 900, 0.05 + 0.03 * k, 0.45 + 0.12 * k); hiss(1400, 160, 0.1 + 0.12 * k, 0.4 * k); tone(190, 45, 0.07 + 0.07 * k, 'sine', 0.55 * k);
    if (k >= 1) { hiss(700, 120, 0.5 * k, 0.13 * k, 'lowpass', 0.09); hiss(1100, 300, 0.3 * k, 0.05 * k, 'bandpass', 0.24); }
    if (e.w === 'shotgun') { hiss(2600, 1600, 0.05, 0.25, 'bandpass', 0.42); hiss(1900, 2800, 0.05, 0.25, 'bandpass', 0.54); } else if (e.w === 'rifle' || e.w === 'atrifle') { tone(1500, 1100, 0.03, 'square', 0.05, 0.5); tone(1100, 1500, 0.03, 'square', 0.05, 0.62); }
    if (e.w === 'sentry') for (const at of [0.09, 0.18]) { hiss(6000, 700, 0.07, 0.4, 'lowpass', at); tone(180, 50, 0.09, 'sine', 0.4, at); }
  },
  jet: () => { hiss(500, 1500, 0.95, 0.5, 'bandpass'); hiss(260, 120, 1.1, 0.5); }, gas: () => { hiss(5200, 1800, 1.4, 0.22, 'bandpass'); tone(150, 90, 0.12, 'sine', 0.4); },
  incoming: () => tone(2300, 420, 0.75, 'sine', 0.1), engine: () => { for (const f of [62, 66, 93]) tone(f, f * 0.86, 2.6, 'sawtooth', 0.07); }, shards: () => { for (let i = 0; i < 4; i++) tone(2600 + i * 500, 1500 + i * 260, 0.08, 'triangle', 0.05, 0.03 + i * 0.045); },
  collapse: (e) => { hiss(500, 70, 1.1 + Math.min(1, e.n / 14), 0.7); tone(70, 28, 1.2, 'sine', 0.6); for (let i = 0; i < 5; i++) hiss(1500, 300, 0.12, 0.35, 'bandpass', 0.1 + i * 0.16); },
  rubble: () => { hiss(900, 120, 0.35, 0.4); tone(90, 40, 0.2, 'sine', 0.4); },
  jump: () => tone(300, 620, 0.13, 'triangle', 0.2),
  dent: () => { hiss(3200, 500, 0.12, 0.4, 'bandpass'); tone(340, 150, 0.18, 'square', 0.16); }, wreck: () => { hiss(2600, 120, 0.8, 0.5); tone(220, 40, 0.6, 'sawtooth', 0.25); },
  board: () => { tone(90, 60, 0.12, 'square', 0.25); for (let i = 0; i < 5; i++) tone(70 + i * 12, 60 + i * 12, 0.1, 'sawtooth', 0.16, 0.14 + i * 0.09); },
  whack: () => { hiss(900, 200, 0.12, 0.5); tone(240, 90, 0.16, 'square', 0.2); },
  swing: () => hiss(700, 2000, 0.14, 0.2, 'bandpass'),
  dig: () => hiss(700, 200, 0.12, 0.4),
  drill: () => { for (let i = 0; i < 9; i++) hiss(900, 400, 0.1, 0.25, 'bandpass', i * 0.1); },
  hurt: () => tone(1100, 620, 0.16, 'triangle', 0.22),
  die: () => { tone(880, 120, 0.6, 'triangle', 0.3); },
  heal: () => { tone(520, 540, 0.12, 'sine', 0.2); tone(780, 800, 0.2, 'sine', 0.2, 0.1); },
  grab: () => { tone(660, 670, 0.08, 'square', 0.1); tone(990, 1000, 0.14, 'square', 0.1, 0.08); },
  gain: () => { tone(740, 750, 0.09, 'triangle', 0.2); tone(1110, 1120, 0.16, 'triangle', 0.2, 0.08); },
  tick: () => tone(420, 260, 0.05, 'triangle', 0.14),
  beep: () => { for (let i = 0; i < 4; i++) tone(1500, 1500, 0.06, 'square', 0.1, i * 0.18); },
  splash: () => hiss(2600, 400, 0.4, 0.35, 'bandpass'),
  whistle: () => tone(1900, 500, 0.9, 'sine', 0.14),
  rope: () => hiss(900, 3000, 0.16, 0.22, 'bandpass'),
  tube: () => { tone(300, 1300, 0.25, 'sine', 0.2); tone(1300, 400, 0.25, 'sine', 0.2, 0.22); },
  place: () => tone(200, 140, 0.1, 'square', 0.12), build: () => { for (let i = 0; i < 3; i++) hiss(2200, 900, 0.06, 0.35, 'bandpass', i * 0.12); }, plank: () => SFX.build(),
  shield: () => tone(300, 900, 0.35, 'triangle', 0.2), cloud: () => tone(500, 1000, 0.4, 'sine', 0.2),
  nope: () => tone(180, 140, 0.16, 'square', 0.14), thud: () => tone(120, 50, 0.16, 'sine', 0.5),
  turn: () => { tone(523, 525, 0.12, 'triangle', 0.2); tone(784, 786, 0.2, 'triangle', 0.2, 0.12); },
  clock: () => tone(1000, 1000, 0.04, 'square', 0.08), tap: () => tone(600, 720, 0.05, 'triangle', 0.12),
  flood: () => hiss(300, 900, 1.2, 0.35), crate: () => tone(900, 700, 0.3, 'sine', 0.08),
  over: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.25, i * 0.14)),
};
