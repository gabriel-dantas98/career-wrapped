#!/usr/bin/env node
// Synthesizes the soundtrack: 120 BPM synth-pop loop, written as a 16-bit stereo WAV.
// Pure math + a seeded noise generator: same duration in, same bytes out. No samples,
// no downloads, no copyright.
import { writeFileSync } from 'node:fs';

export const BPM = 120;
const SR = 44100;

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// Am - F - C - G, one chord per bar.
const CHORDS = [
  [57, 60, 64], // A C E
  [53, 57, 60], // F A C
  [48, 52, 55], // C E G
  [55, 59, 62], // G B D
];
const BASS = [45, 41, 36, 43];

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

/**
 * @param {number} seconds total length
 * @param {number[]} dropBars bars where a scene starts (gets a crash + riser before it)
 */
export function synth(seconds, dropBars = []) {
  const n = Math.ceil(seconds * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const beat = 60 / BPM, bar = beat * 4, step = beat / 4;
  const noise = rng(2026);
  const totalBars = Math.ceil(seconds / bar);
  const drops = new Set(dropBars);

  const add = (buf, i, v) => { if (i >= 0 && i < n) buf[i] += v; };
  const both = (i, v, pan = 0) => { add(L, i, v * (1 - pan)); add(R, i, v * (1 + pan)); };

  for (let b = 0; b < totalBars; b++) {
    const t0 = b * bar;
    const chord = CHORDS[b % 4];
    const intro = b < 2;
    const outro = b >= totalBars - 2;
    const full = !intro && !outro;

    // Pad: detuned saw-ish stack, slow attack, ducked by the kick later.
    for (let k = 0; k < Math.floor(bar * SR); k++) {
      const t = k / SR, i = Math.floor((t0 + t) * SR);
      const env = Math.min(1, t / 0.25) * Math.min(1, (bar - t) / 0.08);
      let v = 0;
      for (const note of chord) {
        const f = midi(note);
        for (const d of [-0.12, 0.12]) {
          const ph = 2 * Math.PI * f * (1 + d / 100) * (t0 + t);
          v += Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph);
        }
      }
      both(i, v * env * 0.022, 0);
    }

    for (let s = 0; s < 16; s++) {
      const ts = t0 + s * step;
      const iS = Math.floor(ts * SR);
      const onBeat = s % 4 === 0;

      // Kick: four on the floor (half-time in the intro).
      if ((full || outro) ? onBeat : s % 8 === 0) {
        for (let k = 0; k < 0.35 * SR; k++) {
          const t = k / SR;
          const f = 45 + 110 * Math.exp(-t * 28);
          const ph = 2 * Math.PI * (45 * t + (110 / 28) * (1 - Math.exp(-t * 28)));
          both(iS + k, Math.sin(ph) * Math.exp(-t * 9) * 0.55 * (f > 0 ? 1 : 0));
        }
      }
      // Clap on 2 and 4.
      if (full && (s === 4 || s === 12)) {
        let prev = 0;
        for (let k = 0; k < 0.22 * SR; k++) {
          const t = k / SR, x = noise(), hp = x - prev; prev = x;
          const env = Math.exp(-t * 22) + 0.6 * Math.exp(-((t - 0.012) ** 2) / 0.00002);
          both(iS + k, hp * env * 0.13, (k % 2 ? 0.15 : -0.15));
        }
      }
      // Hats: offbeat 8ths, plus 16ths ghost notes when full.
      if ((!intro && s % 4 === 2) || (full && s % 2 === 1)) {
        let prev = 0;
        const open = s % 4 === 2;
        for (let k = 0; k < (open ? 0.09 : 0.03) * SR; k++) {
          const t = k / SR, x = noise(), hp = x - prev; prev = x;
          both(iS + k, hp * Math.exp(-t * (open ? 45 : 120)) * (open ? 0.07 : 0.035), 0.3);
        }
      }
      // Bass: 8ths on the root, octave bounce.
      if (!intro && s % 2 === 0) {
        const f = midi(BASS[b % 4] + (s % 4 === 2 ? 12 : 0));
        for (let k = 0; k < step * 1.8 * SR; k++) {
          const t = k / SR, ph = 2 * Math.PI * f * t;
          const v = Math.sin(ph) + 0.3 * Math.tanh(3 * Math.sin(ph));
          both(iS + k, v * Math.exp(-t * 7) * 0.2);
        }
      }
      // Arp: 16th plucks over the chord, an octave up.
      if (full) {
        const note = chord[[0, 1, 2, 1][s % 4]] + 12 + (s >= 8 && s % 4 === 3 ? 12 : 0);
        const f = midi(note);
        for (let k = 0; k < step * 0.9 * SR; k++) {
          const t = k / SR, ph = 2 * Math.PI * f * t;
          const sq = Math.tanh(4 * Math.sin(ph));
          both(iS + k, sq * Math.exp(-t * 16) * 0.035, s % 2 ? 0.35 : -0.35);
        }
      }
    }

    // Scene change: riser in the bar before, crash on the downbeat.
    if (drops.has(b + 1) && b >= 1) {
      for (let k = 0; k < bar * 0.5 * SR; k++) {
        const t = k / SR, i = Math.floor((t0 + bar * 0.5 + t) * SR);
        both(i, noise() * (t / (bar * 0.5)) ** 2 * 0.06);
      }
    }
    if (drops.has(b) && b > 0) {
      let prev = 0;
      for (let k = 0; k < 1.4 * SR; k++) {
        const t = k / SR, x = noise(), hp = x - prev; prev = x;
        both(Math.floor(t0 * SR) + k, hp * Math.exp(-t * 3.2) * 0.08, Math.sin(t * 9) * 0.4);
      }
    }
  }

  // Sidechain-style pumping on everything but the kick is approximated by a gentle
  // beat-synced gain dip, then soft clip and fades.
  const fadeIn = 0.3 * SR, fadeOut = 2.5 * SR;
  const pcm = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const tb = (i / SR) % beat;
    const pump = 0.78 + 0.22 * Math.min(1, tb / 0.18);
    let g = pump * Math.min(1, i / fadeIn) * Math.min(1, (n - i) / fadeOut);
    const l = Math.tanh(L[i] * g * 1.4) * 0.9, r = Math.tanh(R[i] * g * 1.4) * 0.9;
    pcm.writeInt16LE(Math.round(l * 32767), i * 4);
    pcm.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24); header.writeUInt32LE(SR * 4, 28); header.writeUInt16LE(4, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const seconds = Number(process.argv[2] ?? 30);
  const out = process.argv[3] ?? 'music.wav';
  writeFileSync(out, synth(seconds));
  console.log(`música: ${out} (${seconds}s)`);
}
