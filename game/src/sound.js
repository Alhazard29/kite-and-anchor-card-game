// sound.js — tiny WebAudio synth: card thocks, clash bells, harbour
// gulls and a win flourish. No audio files, no network; starts on the
// first user gesture and can be muted with M.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, length, type = 'sine', gain = 0.12) {
  if (muted) return;
  const ac = audio();
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  amp.gain.setValueAtTime(gain, ac.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + length);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + length);
}

export const sfx = {
  deal() { tone(520, 0, 0.08, 'triangle', 0.05); tone(760, 0.05, 0.08, 'triangle', 0.04); },
  play() { tone(180, 0, 0.12, 'sine', 0.16); tone(920, 0.02, 0.07, 'triangle', 0.06); },
  select() { tone(660, 0, 0.05, 'triangle', 0.05); },
  clash() { tone(1244, 0, 0.35, 'sine', 0.12); tone(1866, 0.03, 0.3, 'sine', 0.07); tone(90, 0, 0.25, 'sine', 0.18); },
  hurt() { tone(220, 0, 0.2, 'sawtooth', 0.06); tone(164, 0.1, 0.25, 'sawtooth', 0.06); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.12, 0.4, 'triangle', 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.4, 'triangle', 0.1)); },
  gull() { tone(1400, 0, 0.09, 'sine', 0.03); tone(1150, 0.1, 0.12, 'sine', 0.03); },
};
