#!/usr/bin/env node
// Synthesizes the soundtrack: 120 BPM synth-pop loop, written as a 16-bit stereo WAV.
// Pure math + a seeded noise generator: same duration in, same bytes out. No samples,
// no downloads, no copyright.
import { writeFileSync } from 'node:fs';

import { waveform } from './soundtrack.mjs';
export { BPM } from './soundtrack.mjs';

export function synth(seconds, dropBars = []) {
  return Buffer.from(waveform(seconds, dropBars).buffer);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seconds = Number(process.argv[2] ?? 30);
  const out = process.argv[3] ?? 'music.wav';
  writeFileSync(out, synth(seconds));
  console.log(`música: ${out} (${seconds}s)`);
}
