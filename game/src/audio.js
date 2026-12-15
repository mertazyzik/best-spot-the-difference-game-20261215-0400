// Synthesised WebAudio only — no audio files, no network.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.14, type = 'sine', gain = 0.16, when = 0, slide = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + when;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  found(combo = 0) { const b = 620 + Math.min(combo, 8) * 60; tone(b, 0.12, 'sine', 0.18); tone(b * 1.5, 0.18, 'sine', 0.14, 0.07); },
  wrong() { tone(180, 0.2, 'sawtooth', 0.07, 0, -70); },
  hint() { tone(880, 0.12, 'triangle', 0.12); tone(1174, 0.16, 'triangle', 0.1, 0.09); },
  click() { tone(440, 0.06, 'triangle', 0.08); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.24, 'triangle', 0.15, i * 0.11)); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, 0.26, 'triangle', 0.13, i * 0.16)); },
  tick() { tone(990, 0.05, 'square', 0.04); },
};
