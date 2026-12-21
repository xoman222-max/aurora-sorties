// Aurora Sorties v2 — audio.js
// Synthesized engine, wind and chimes with WebAudio. No audio files,
// no network: oscillators and filtered noise, started on first input.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const noiseLen = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 700;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(windFilter).connect(windGain).connect(ctx.destination);
  noise.start();
}

export function setEngine(throttle, speed, rough) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 96 + (rough ? Math.sin(t * 31) * 7 : 0), t, 0.08);
  engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.09, speed / 1400), t, 0.15);
}

export function silenceEngine() {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(0, t, 0.1);
  windGain.gain.setTargetAtTime(0, t, 0.1);
}

export function chime(good = true) {
  if (!ctx || muted) return;
  const notes = good ? [784, 1047] : [330, 262];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const start = ctx.currentTime + i * 0.14;
    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.45);
  });
}

export function toggleMute() {
  muted = !muted;
  if (muted) silenceEngine();
  return muted;
}
