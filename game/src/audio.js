// Tiny synthesized sound: no audio files, just WebAudio oscillators.
// Starts on the first user gesture; M toggles mute.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  card: () => tone(520, 0.09, 'triangle', 0.06, 240),
  hit: () => tone(150, 0.14, 'sawtooth', 0.07, -70),
  block: () => tone(320, 0.1, 'square', 0.04),
  hurt: () => tone(110, 0.2, 'sawtooth', 0.08, -40),
  coin: () => { tone(880, 0.08, 'sine', 0.06); setTimeout(() => tone(1320, 0.12, 'sine', 0.06), 70); },
  heal: () => tone(440, 0.25, 'sine', 0.06, 220),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 160)),
  step: () => tone(240, 0.07, 'triangle', 0.05, 60),
};

export function toggleMute() {
  muted = !muted;
  return muted;
}
export const isMuted = () => muted;
