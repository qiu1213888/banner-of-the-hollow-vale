// WebAudio sound effects, all synthesized: no files, no network. The
// context wakes on the first user gesture, as browsers require.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.06),
  step: () => noise(0.05, 0.03, 0, 700),
  sword: () => { noise(0.12, 0.12, 0, 3200); tone(220, 0.1, "square", 0.04, 90); },
  bow: () => { noise(0.08, 0.08, 0, 2400); tone(880, 0.12, "sine", 0.05, 440); },
  fire: () => { noise(0.35, 0.16, 0, 900); tone(140, 0.3, "sawtooth", 0.05, 60); },
  heal: () => { tone(523, 0.16, "sine", 0.07); tone(784, 0.22, "sine", 0.07, null, 0.1); },
  hurt: () => tone(180, 0.14, "square", 0.07, 110),
  miss: () => noise(0.09, 0.05, 0, 1800),
  fall: () => { tone(320, 0.4, "triangle", 0.1, 70); noise(0.2, 0.06, 0.05, 500); },
  horn: () => { tone(392, 0.28, "triangle", 0.11); tone(523, 0.34, "triangle", 0.11, null, 0.16); },
  enemyHorn: () => { tone(311, 0.28, "triangle", 0.1); tone(233, 0.36, "triangle", 0.1, null, 0.16); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.09, null, i * 0.17)),
};
