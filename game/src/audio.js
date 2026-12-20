// Aurora Sorties — synthesized sound, no audio files.
// Engine tone follows the throttle, wind noise follows airspeed, and small
// chimes mark objectives, warnings and touchdown. Everything is WebAudio
// oscillators and filtered noise, started on the first user gesture.

let ctx = null;
let engineOsc = null, engineGain = null, engineFilter = null;
let windGain = null, masterGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return; }
  masterGain = ctx.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(ctx.destination);

  // Engine: two detuned saws through a lowpass, pitch tracks RPM.
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineFilter.connect(engineGain).connect(masterGain);
  engineOsc = [0, 7].map((detune) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 58;
    osc.detune.value = detune;
    osc.connect(engineFilter);
    osc.start();
    return osc;
  });

  // Wind: looping filtered noise, gain tracks airspeed.
  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 780;
  windFilter.Q.value = 0.55;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(windFilter).connect(windGain).connect(masterGain);
  noise.start();
}

export function updateAudio(f, flying) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rpm = flying && f.fuel > 0 ? 0.25 + f.throttle * 0.95 : 0;
  const freq = 52 + rpm * 118;
  for (const osc of engineOsc) osc.frequency.setTargetAtTime(freq, t, 0.08);
  engineFilter.frequency.setTargetAtTime(320 + rpm * 1250, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.028 + rpm * 0.075 : 0, t, 0.12);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.16, f.speed / 620) : 0, t, 0.2);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(masterGain);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function sfx(name) {
  if (!ctx) return;
  if (name === 'objective') { tone(880, 0.16, 'sine', 0.14); tone(1318, 0.24, 'sine', 0.12, 0.1); }
  else if (name === 'click') tone(660, 0.06, 'triangle', 0.08);
  else if (name === 'buy') { tone(1046, 0.12, 'triangle', 0.12); tone(1568, 0.2, 'triangle', 0.1, 0.08); }
  else if (name === 'deny') tone(196, 0.22, 'square', 0.06);
  else if (name === 'damage') tone(120, 0.35, 'sawtooth', 0.16, 0, 55);
  else if (name === 'touchdown') tone(90, 0.22, 'sine', 0.18, 0, 48);
  else if (name === 'shutter') { tone(2100, 0.05, 'square', 0.05); tone(1500, 0.07, 'square', 0.05, 0.06); }
  else if (name === 'drop') tone(720, 0.5, 'sine', 0.07, 0, 240);
  else if (name === 'fanfare') { [523, 659, 784, 1046].forEach((n, i) => tone(n, 0.34, 'triangle', 0.13, i * 0.13)); }
  else if (name === 'stall') tone(1175, 0.14, 'square', 0.045);
}

export function toggleMute() {
  muted = !muted;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.9;
  return muted;
}
