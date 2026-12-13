// audio.js — every sound synthesised with WebAudio: sword clangs, bow
// strings, ember magic, mending chimes, and a low war-drum under it all.
let ctx = null, master = null, muted = false, drumTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startDrums();
  } catch { /* silent is fine */ }
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
function startDrums() {
  // A slow heartbeat drum + a fifth drone: tension without a melody loop.
  let beat = 0;
  drumTimer = setInterval(() => {
    if (!ctx || muted) return;
    tone(beat % 4 === 0 ? 72 : 58, 0.32, 'sine', 0.10, 40);
    if (beat % 8 === 0) { tone(110, 2.4, 'triangle', 0.025); tone(165, 2.4, 'triangle', 0.018); }
    beat += 1;
  }, 620);
}

export function playSfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'select': tone(660, 0.07, 'triangle', 0.08); break;
    case 'move': noise(0.09, 0.05, 500); tone(220, 0.06, 'triangle', 0.04); break;
    case 'sword': noise(0.12, 0.16, 2600); tone(880, 0.14, 'square', 0.05, 320); break;
    case 'bow': noise(0.08, 0.10, 1800); tone(520, 0.16, 'sawtooth', 0.05, 180); break;
    case 'magic': tone(340, 0.4, 'sawtooth', 0.07, 980); noise(0.35, 0.08, 900); break;
    case 'slam': tone(90, 0.3, 'sine', 0.30, 45); noise(0.2, 0.18, 300); break;
    case 'heal': [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, null, i * 0.09)); break;
    case 'roar': tone(98, 0.7, 'sawtooth', 0.16, 65); noise(0.6, 0.10, 240); break;
    case 'hurt': tone(180, 0.15, 'square', 0.08, 110); break;
    case 'turn': tone(440, 0.12, 'triangle', 0.09); tone(587, 0.16, 'triangle', 0.09, null, 0.1); break;
    case 'victory': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.13, null, i * 0.14)); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, i * 0.18)); break;
    case 'click': tone(740, 0.05, 'triangle', 0.06); break;
  }
}
