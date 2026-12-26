import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const folder = new URL('../../assets/sounds/', import.meta.url);

describe('sound files', () => {
  // Android stays silent on the first play of a sound that fits whole in its buffer (up to 0.75 s).
  it.each(readdirSync(folder))('%s lasts at least a second', (file) => {
    const wav = readFileSync(new URL(file, folder));
    const bytesPerSecond = wav.readUInt32LE(28);
    expect((wav.length - 44) / bytesPerSecond).toBeGreaterThanOrEqual(1);
  });
});
