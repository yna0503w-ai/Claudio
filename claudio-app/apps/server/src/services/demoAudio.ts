import type { Track } from "../schemas";

const sampleRate = 22_050;
const audioCache = new Map<string, Buffer>();

function frequencyForTrack(trackId: string) {
  const sum = [...trackId].reduce((total, char) => total + char.charCodeAt(0), 0);
  return 180 + (sum % 180);
}

export function createDemoAudioWav(track: Track) {
  const cacheKey = `${track.id}:${track.durationSec}`;
  const cached = audioCache.get(cacheKey);
  if (cached) return cached;

  const durationSec = Math.max(8, Math.min(track.durationSec, 30));
  const sampleCount = Math.floor(sampleRate * durationSec);
  const dataSize = sampleCount * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  const frequency = frequencyForTrack(track.id);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const fadeIn = Math.min(1, time / 0.25);
    const fadeOut = Math.min(1, (durationSec - time) / 0.5);
    const envelope = Math.max(0, Math.min(fadeIn, fadeOut));
    const carrier = Math.sin(2 * Math.PI * frequency * time);
    const harmonic = Math.sin(2 * Math.PI * frequency * 1.5 * time) * 0.34;
    const slowPulse = 0.62 + Math.sin(2 * Math.PI * 0.42 * time) * 0.16;
    const sample = Math.round((carrier + harmonic) * slowPulse * envelope * 9_000);
    buffer.writeInt16LE(sample, 44 + index * 2);
  }

  audioCache.set(cacheKey, buffer);
  return buffer;
}
