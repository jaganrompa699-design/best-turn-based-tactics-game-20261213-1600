// audio.js — procedural WebAudio sound for Emberfall Banner. No audio files:
// every sword swing, bowstring, fireball and fanfare is synthesised live.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.connect(ctx.destination);
    ctx._out = comp;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac._out || ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac._out || ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  step() { noise(0.05, 0.025, 500); },
  sword() { noise(0.14, 0.12, 2600); tone(320, 0.1, 'square', 0.03, 140); },
  bow() { tone(900, 0.16, 'sawtooth', 0.04, 300); noise(0.08, 0.05, 3400); },
  magic() { tone(520, 0.3, 'sine', 0.1, 1180); tone(780, 0.24, 'triangle', 0.06, 1560, 0.05); },
  blast() { noise(0.45, 0.22, 300); tone(120, 0.4, 'sine', 0.18, 45); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.09)); },
  shield() { tone(196, 0.25, 'triangle', 0.1); tone(294, 0.25, 'triangle', 0.07, null, 0.06); },
  teleport() { tone(1400, 0.22, 'sine', 0.07, 240); },
  hit() { noise(0.1, 0.14, 900); tone(160, 0.12, 'square', 0.06, 90); },
  miss() { noise(0.12, 0.05, 4200); },
  death() { tone(300, 0.5, 'triangle', 0.1, 70); },
  levelup() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, null, i * 0.08)); },
  turn() { tone(440, 0.09, 'triangle', 0.05); tone(587, 0.12, 'triangle', 0.05, null, 0.08); },
  enemyTurn() { tone(233, 0.14, 'triangle', 0.07); tone(175, 0.18, 'triangle', 0.07, null, 0.1); },
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14)); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.2)); },
};
