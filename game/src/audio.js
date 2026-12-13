// Tiny WebAudio synth: every sound is made here, no audio files at all.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  cast() { tone(520, 0.22, 'sine', 0.05, 980); },
  splash() { noiseBurst(0.28, 0.16); tone(210, 0.18, 'sine', 0.06, 90); },
  bite() { tone(1320, 0.14, 'triangle', 0.14); tone(1760, 0.18, 'triangle', 0.12, null, 0.09); },
  strike() { noiseBurst(0.16, 0.14); tone(340, 0.2, 'sawtooth', 0.05, 620); },
  reelTick() { tone(1900, 0.03, 'square', 0.025); },
  snap() { noiseBurst(0.1, 0.2); tone(1500, 0.25, 'sawtooth', 0.08, 220); },
  escape() { tone(620, 0.35, 'sine', 0.09, 240); },
  coin() { tone(1568, 0.1, 'triangle', 0.1); tone(2093, 0.16, 'triangle', 0.1, null, 0.07); },
  catchJingle(rarity) {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, null, i * 0.09));
    if (rarity >= 4) tone(1568, 0.4, 'triangle', 0.12, null, 0.38);
  },
  buy() { sfx.coin(); tone(880, 0.18, 'triangle', 0.09, null, 0.14); },
  deny() { tone(196, 0.18, 'square', 0.05); },
  dayEnd(win) {
    const notes = win ? [523, 659, 784, 1047, 1319] : [392, 330, 262];
    notes.forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.14));
  },
};
