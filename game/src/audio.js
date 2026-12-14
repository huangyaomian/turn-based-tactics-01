(function () {
// Emberfall Banner — every sound synthesized with WebAudio: sword
// clashes, bowstrings, ember bursts, healing chimes and a low war-drum
// under the enemy phase. No audio files, works offline.

let ctx = null;
let muted = false;

function setMuted(m) { muted = m; }
function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const osc = a.createOscillator(), gain = a.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.1, freq = 1200, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const filter = a.createBiquadFilter(); filter.type = 'bandpass';
  filter.frequency.value = freq; filter.Q.value = 0.8;
  const gain = a.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(a.destination);
  src.start(t);
}

const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => noise(0.12, 0.05, 500),
  sword: () => { noise(0.16, 0.16, 2600); tone(190, 0.14, 'square', 0.05, 90); },
  bow: () => { noise(0.1, 0.1, 1800); tone(880, 0.18, 'sine', 0.05, 440); },
  nova: () => { noise(0.45, 0.22, 300); tone(120, 0.45, 'sawtooth', 0.1, 40); },
  heal: () => { tone(523, 0.25, 'sine', 0.08); tone(784, 0.35, 'sine', 0.08, null, 0.12); },
  miss: () => noise(0.14, 0.08, 3200),
  crit: () => { tone(1175, 0.2, 'triangle', 0.12); noise(0.2, 0.18, 3000, 0.02); },
  death: () => tone(220, 0.5, 'triangle', 0.1, 55),
  stun: () => { tone(340, 0.16, 'square', 0.07, 170); tone(340, 0.16, 'square', 0.07, 170, 0.2); },
  drum: () => tone(72, 0.35, 'sine', 0.22, 48),
  turn: () => tone(494, 0.12, 'triangle', 0.07),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.2)),
};

window.EB.audio = { sfx, setMuted, isMuted };
})();
