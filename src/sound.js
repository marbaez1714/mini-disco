// A few squeaks and pops. Off until asked for.
let ctx;
export const sound = { on: false };
export function play(kind) {
  if (!sound.on) return;
  try {
    ctx ??= new AudioContext();
    const tone = (from, to, len, type = 'triangle', at = 0, vol = 0.12) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
    };
    if (kind === 'grab') tone(420, 700, 0.09);
    if (kind === 'drop') tone(520, 250, 0.14);
    if (kind === 'wear') { tone(300, 900, 0.07, 'sine'); tone(900, 1300, 0.08, 'sine', 0.06); }
    if (kind === 'pose') tone(220, 660, 0.2);
    if (kind === 'honk') for (const [at, k, len] of [[0, 1, 0.13], [0.17, 0.72, 0.26]]) { tone(330 * k, 290 * k, len, 'sawtooth', at, 0.09); tone(415 * k, 360 * k, len, 'square', at, 0.05); }
    if (kind === 'squeak') { tone(700, 1500, 0.08, 'sine'); tone(1400, 800, 0.12, 'sine', 0.09); }
    const noise = (len, at = 0, vol = 0.1, pitch = 900) => {      // a hiss, for breath and clucks
      const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at; for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = pitch; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(ctx.destination); s.start(t);
    };
    if (kind === 'growl') { tone(55, 70, 0.32, 'sawtooth', 0, 0.13); tone(55, 74, 0.26, 'sawtooth', 0.42, 0.13); tone(110, 60, 0.4, 'sawtooth', 0.72, 0.14); }
    if (kind === 'roar') { tone(210, 70, 0.7, 'sawtooth', 0, 0.12); tone(150, 48, 0.8, 'square', 0.04, 0.07); noise(0.7, 0, 0.12, 500); }
    if (kind === 'cluck') { for (const at of [0, 0.13, 0.26]) tone(520, 380, 0.06, 'square', at, 0.06); tone(480, 980, 0.12, 'square', 0.42, 0.07); tone(980, 560, 0.24, 'square', 0.54, 0.07); }
    if (kind === 'croak') for (const at of [0, 0.3]) { for (let i = 0; i < 6; i++) tone(170 + i * 9, 120 + i * 8, 0.035, 'sawtooth', at + i * 0.03, 0.12); }
    if (kind === 'beep') [880, 1320, 660, 990].forEach((f, i) => tone(f, f, 0.08, 'square', i * 0.1, 0.05));
    if (kind === 'radio') { noise(0.16, 0, 0.1, 2200); tone(1500, 1500, 0.2, 'sine', 0.2, 0.07); noise(0.22, 0.42, 0.08, 1800); }
    if (kind === 'howl') { tone(260, 620, 0.35, 'triangle', 0, 0.13); tone(620, 560, 0.6, 'triangle', 0.33, 0.13); tone(560, 280, 0.4, 'triangle', 0.9, 0.1); }
    if (kind === 'waah') for (const at of [0, 0.42]) { tone(420, 760, 0.12, 'sawtooth', at, 0.05); tone(760, 430, 0.26, 'sawtooth', at + 0.11, 0.05); }
    if (kind === 'rattle') for (let i = 0; i < 9; i++) tone(900 + (i % 3) * 260, 700 + (i % 3) * 200, 0.035, 'square', i * 0.055, 0.05);
    if (kind === 'flex') { tone(140, 420, 0.2, 'square', 0, 0.06); tone(420, 840, 0.18, 'triangle', 0.2, 0.12); }
    if (kind === 'giggle') [660, 784, 660, 880].forEach((f, i) => tone(f, f * 1.2, 0.07, 'triangle', i * 0.1));
    if (kind === 'party') [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.22, 'triangle', i * 0.09));
  } catch { sound.on = false; }
}
