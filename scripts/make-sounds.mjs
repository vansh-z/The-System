// Makes the System's sounds from plain waves, so every one is original (plan §14.6).
// Run: node scripts/make-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 44_100;
const PEAK = 0.5;
/** Shorter sounds end in silence: Android skips the first play of one that fits whole in its buffer (up to 0.75 s). */
const MIN_SECONDS = 1;

/**
 * One voice: a pitch that glides from `from` to `to` Hz, starting at `at` seconds.
 * `ring` is how fast it fades (higher is shorter) and `bright` adds overtones.
 */
const voice = (at, length, from, { to = from, gain = 1, ring = 5, bright = 0.2, attack = 0.004 } = {}) => ({ at, length, from, to, gain, ring, bright, attack });

const SOUNDS = {
  // A soft, quick sweep: heard often, so it stays small.
  panel: [voice(0, 0.12, 520, { to: 1040, ring: 4, bright: 0.1, gain: 0.5 })],
  // Two crisp blips and a high shimmer: a window locks into place.
  quest: [voice(0, 0.07, 740, { ring: 3 }), voice(0.07, 0.22, 1110, { ring: 5 }), voice(0.09, 0.3, 2220, { gain: 0.25, ring: 6 })],
  // A two-tone bell.
  notice: [voice(0, 0.45, 1175, { ring: 6, bright: 0.35 }), voice(0.11, 0.6, 1568, { ring: 6, bright: 0.35 })],
  // Three quick steps up.
  complete: [voice(0, 0.2, 784), voice(0.08, 0.2, 988), voice(0.16, 0.55, 1319, { ring: 6, bright: 0.3 })],
  // A low swell under a rising sweep, then one bell.
  window: [
    voice(0, 0.55, 110, { to: 165, gain: 0.8, ring: 2, attack: 0.08 }),
    voice(0, 0.28, 330, { to: 1320, gain: 0.45, ring: 2, attack: 0.05 }),
    voice(0.24, 0.6, 988, { gain: 0.7, ring: 6, bright: 0.35 }),
  ],
  // A climb that lands on a held chord.
  level_up: [
    ...[392, 523, 659, 784].map((note, step) => voice(step * 0.09, 0.25, note, { gain: 0.7 })),
    ...[523, 659, 784, 1047].map((note) => voice(0.38, 1.1, note, { gain: 0.6, ring: 4, bright: 0.3 })),
    voice(0.42, 0.9, 2093, { gain: 0.2, ring: 4 }),
  ],
  // Two falling, rough pulses.
  penalty: [voice(0, 0.2, 233, { to: 196, ring: 1.5, bright: 0.8 }), voice(0.24, 0.45, 185, { to: 110, ring: 2.5, bright: 0.8 })],
};

function render(voices) {
  const seconds = Math.max(MIN_SECONDS, ...voices.map(({ at, length }) => at + length));
  const samples = new Float64Array(Math.ceil(seconds * RATE));
  for (const { at, length, from, to, gain, ring, bright, attack } of voices) {
    const count = Math.floor(length * RATE);
    const first = Math.floor(at * RATE);
    let phase = 0;
    for (let i = 0; i < count && first + i < samples.length; i++) {
      const t = i / count;
      phase += (2 * Math.PI * from * (to / from) ** t) / RATE;
      const wave = Math.sin(phase) + bright * (Math.sin(2 * phase) + Math.sin(3 * phase) / 2);
      // Fades in and reaches zero at the end, so nothing clicks.
      const level = Math.min(1, i / RATE / attack) * Math.exp(-ring * t) * Math.min(1, (1 - t) * 10);
      samples[first + i] += wave * gain * level;
    }
  }
  return samples;
}

function wav(samples, volume) {
  const loudest = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // PCM
  data.writeUInt16LE(1, 22); // mono
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, i) => data.writeInt16LE(Math.round((sample / loudest) * volume * 32_767), 44 + i * 2));
  return data;
}

const folder = new URL('../assets/sounds/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const [name, voices] of Object.entries(SOUNDS)) {
  writeFileSync(new URL(`${name}.wav`, folder), wav(render(voices), name === 'panel' ? PEAK / 2 : PEAK));
}
