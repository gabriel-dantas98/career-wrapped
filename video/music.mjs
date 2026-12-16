#!/usr/bin/env node
// Synthesizes the soundtrack: original arrangements at 120 BPM, written as a 16-bit stereo WAV.
// Seeded synthesis keeps the same arrangement and scene timings reproducible offline.
import { writeFileSync } from 'node:fs';

import { waveform } from './soundtrack.mjs';
export { BPM } from './soundtrack.mjs';

export function synth(seconds, dropBars = [], soundtrack) {
  return Buffer.from(waveform(seconds, dropBars, soundtrack).buffer);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seconds = Number(process.argv[2] ?? 30);
  const out = process.argv[3] ?? 'music.wav';
  writeFileSync(out, synth(seconds, [], process.argv[4]));
  console.log(`música: ${out} (${seconds}s)`);
}
