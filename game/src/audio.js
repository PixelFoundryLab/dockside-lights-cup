// Sound, synthesised with WebAudio — no files, no network. A kick is a short low
// thump, the whistle is two tones, and a goal is a swell of filtered noise from
// the stands. Everything is guarded: if the browser has no audio, the game plays
// on in silence.

let audio = null;

function ensureAudio() {
  if (audio) return audio;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
  } catch {
    return null;
  }
  return audio;
}

/** Call from the first user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function thump(ctx, when, frequency, gainValue, duration) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, when);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.4), when + duration);
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

function whistleTone(ctx, when, frequency, duration) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(frequency, when);
  gain.gain.setValueAtTime(0.06, when);
  gain.gain.setValueAtTime(0.06, when + duration - 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

function crowdNoise(ctx, when, duration, gainValue) {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(when);
}

/** The boot of a pass or a shot. */
export function playKick() {
  const ctx = ensureAudio();
  if (!ctx) return;
  thump(ctx, ctx.currentTime, 150, 0.25, 0.12);
}

/** The referee's whistle: one short blast, or two for half and full time. */
export function playWhistle(blasts) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < blasts; i += 1) {
    whistleTone(ctx, now + i * 0.45, 2200, 0.35);
  }
}

/** The stands erupting after a goal. */
export function playCheer() {
  const ctx = ensureAudio();
  if (!ctx) return;
  crowdNoise(ctx, ctx.currentTime, 2.2, 0.35);
}

/** A soft glove sound when the keeper saves. */
export function playSave() {
  const ctx = ensureAudio();
  if (!ctx) return;
  thump(ctx, ctx.currentTime, 220, 0.18, 0.1);
  crowdNoise(ctx, ctx.currentTime, 0.7, 0.12);
}
