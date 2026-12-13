// audio.js — every sound is synthesized with WebAudio: plucked notes for
// UI, filtered noise for splashes, a ratchet for the reel. No audio files.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, { freq = 900, gain = 0.25, delay = 0, q = 0.8 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  cast() { noiseBurst(0.35, { freq: 1600, gain: 0.10 }); tone(520, 0.25, { type: 'triangle', gain: 0.05, slideTo: 980 }); },
  plop() { tone(340, 0.18, { gain: 0.22, slideTo: 90 }); noiseBurst(0.16, { freq: 700, gain: 0.16 }); },
  nibble() { tone(880, 0.09, { type: 'triangle', gain: 0.10 }); },
  bite() { tone(1320, 0.16, { type: 'triangle', gain: 0.22 }); tone(1760, 0.22, { type: 'triangle', gain: 0.18, delay: 0.07 }); noiseBurst(0.25, { freq: 1100, gain: 0.22 }); },
  hook() { tone(220, 0.2, { type: 'sawtooth', gain: 0.06, slideTo: 440 }); noiseBurst(0.3, { freq: 500, gain: 0.2 }); },
  splash(big = false) { noiseBurst(big ? 0.6 : 0.3, { freq: big ? 600 : 900, gain: big ? 0.34 : 0.18 }); },
  reelClick() { tone(1900, 0.03, { type: 'square', gain: 0.035 }); },
  surge() { tone(140, 0.4, { type: 'sawtooth', gain: 0.07, slideTo: 90 }); },
  snap() { noiseBurst(0.12, { freq: 2600, gain: 0.3, q: 2 }); tone(900, 0.3, { gain: 0.12, slideTo: 200 }); },
  coin() { tone(1568, 0.12, { type: 'triangle', gain: 0.16 }); tone(2093, 0.2, { type: 'triangle', gain: 0.14, delay: 0.08 }); },
  buy() { tone(784, 0.12, { type: 'triangle', gain: 0.16 }); tone(1047, 0.18, { type: 'triangle', gain: 0.16, delay: 0.09 }); },
  denied() { tone(196, 0.18, { type: 'triangle', gain: 0.14 }); },
  landed() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.16, delay: i * 0.09 }));
    noiseBurst(0.5, { freq: 650, gain: 0.22 });
  },
  quest() { [659, 880, 1319].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.15, delay: i * 0.11 })); },
  dusk() { [392, 330, 262].forEach((f, i) => tone(f, 0.7, { type: 'sine', gain: 0.12, delay: i * 0.22 })); },
};
