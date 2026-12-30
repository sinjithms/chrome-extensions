// Small synthesized sounds (no audio files). Stays silent until the first tap, as browsers require.
let ac = null, enabled = true;
export const setSound = on => { enabled = on; };
function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur = 0.12, type = 'sine', vol = 0.12, when = 0) {
  if (!enabled) return;
  const a = ctx(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  tap: () => tone(660, 0.07, 'triangle', 0.08),
  good: () => { tone(660, 0.1, 'triangle'); tone(990, 0.16, 'triangle', 0.1, 0.08); },
  bad: () => { tone(220, 0.16, 'square', 0.05); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, i * 0.09)),
  level: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, 'sine', 0.12, i * 0.08)),
  slide: () => tone(420 + Math.random() * 80, 0.05, 'sine', 0.06),
};
