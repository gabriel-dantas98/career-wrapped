// Each row is a bar in 4/4. Positions and lengths in a phrase are sixteenth notes.
// Chords use close voicings above a separate bass line.
const scores = {
  disco: {
    chords: [[57,60,64,67], [55,59,62,67], [53,57,60,64], [55,59,62,65]],
    bass: [45,43,41,43],
    melody: [
      [[0,76,2],[3,79,1],[5,81,2],[8,84,2],[10,81,1],[12,79,2],[15,76,1]],
      [[0,74,2],[3,79,3],[7,83,2],[10,81,2],[13,79,2]],
      [[0,77,2],[3,81,1],[5,84,2],[8,88,2],[11,84,2],[14,81,1]],
      [[0,79,2],[3,77,2],[6,74,3],[10,71,2],[14,74,1]],
      [[0,76,2],[2,79,2],[4,81,1],[7,84,2],[10,88,3],[14,84,1]],
      [[0,83,2],[3,79,1],[6,74,2],[9,79,2],[12,83,2]],
      [[0,81,1],[2,84,2],[5,81,2],[8,77,2],[11,76,2],[14,72,1]],
      [[0,74,3],[4,77,2],[7,79,2],[10,83,2],[13,79,1],[15,77,1]],
    ],
  },
  'samba-rock': {
    chords: [[54,57,59,62], [55,59,62,64], [52,55,59,62], [55,57,61,64],
      [54,57,61,64], [54,57,59,62], [52,55,59,62], [55,57,61,64]],
    bass: [38,43,40,45,42,35,40,45],
    melody: [
      [[0,74,2],[3,78,1],[5,81,2],[8,83,1],[10,81,2],[13,78,2]],
      [[0,79,1],[2,83,2],[5,86,2],[8,83,2],[11,79,1],[14,76,1]],
      [[0,76,2],[3,79,1],[5,83,2],[8,86,1],[10,83,2],[13,79,2]],
      [[0,81,2],[3,79,2],[6,76,2],[9,73,1],[11,76,1],[14,81,1]],
      [[0,78,1],[2,81,2],[5,85,2],[8,88,1],[10,85,2],[13,81,1]],
      [[0,83,2],[3,81,1],[6,78,2],[9,74,2],[12,71,2]],
      [[0,76,2],[3,79,2],[6,83,2],[9,86,1],[11,83,2],[14,79,1]],
      [[0,81,2],[3,76,1],[5,73,2],[8,79,1],[10,76,1],[13,73,2]],
    ],
  },
  arcade: {
    chords: [[50,53,57], [46,50,53], [53,57,60], [48,52,55]],
    bass: [38,34,41,36],
    melody: [
      [[0,74,2],[3,77,2],[6,81,3],[10,77,2],[12,74,2]], [[0,70,3],[4,74,2],[7,77,4],[12,74,2]],
      [[0,72,2],[2,74,2],[4,77,4],[10,81,2],[13,84,2]], [[0,79,5],[6,76,2],[10,72,2],[14,76,2]],
      [[0,74,2],[3,77,2],[6,81,3],[10,84,2],[12,86,2]], [[0,82,4],[6,77,3],[10,74,3]],
      [[0,81,2],[2,77,2],[4,72,4],[9,69,2],[12,72,2]], [[0,76,3],[4,79,3],[8,84,2],[11,79,2],[14,76,2]],
    ],
  },
};

// FM electric piano, plucked strings, brass and band-limited pulse/triangle waves.
function voice(kind, phase, t, decay) {
  const sin = Math.sin;
  switch (kind) {
    case 'keys': return sin(phase + 1.5 * decay * sin(phase * 2.003)) + 0.18 * sin(phase * 1.003);
    case 'string': return sin(phase) + decay * (0.48 * sin(phase * 2.002) + 0.24 * sin(phase * 3.008));
    case 'horn': {
      const p = phase + 0.11 * sin(t * 33);
      return sin(p) + decay * (0.49 * sin(2 * p) + 0.27 * sin(3 * p) + 0.13 * sin(4 * p));
    }
    case 'pulse': return sin(phase) + 0.52 * sin(2 * phase) + 0.24 * sin(5 * phase) + 0.12 * sin(7 * phase);
    case 'triangle': return sin(phase) - sin(3 * phase) / 9 + sin(5 * phase) / 25;
    case 'bass': return sin(phase) + 0.32 * sin(phase * 2) + 0.19 * decay * sin(phase * 3);
  }
}

export function arrange(style, { sr, bar, totalBars, drops, noise, both, midi }) {
  if (!Object.hasOwn(scores, style)) throw new Error('Trilha desconhecida: ' + style);
  const score = scores[style];
  const disco = style === 'disco', samba = style === 'samba-rock', chip = style === 'arcade';
  const step = bar / 16;
  const trim = samba ? 0.9 : disco ? 0.71 : 0.96;
  const start = pos => Math.round((pos + (samba && pos % 2 === 1 ? 0.09 : 0)) * step * sr);
  function note(kind, pitch, pos, length, gain, pan = 0) {
    const offset = start(pos), size = Math.round(length * step * sr);
    const freq = 2 * Math.PI * midi(pitch);
    const attack = kind === 'horn' ? 0.014 : kind === 'keys' ? 0.005 : 0.003;
    const rate = kind === 'string' ? 6 : kind === 'keys' ? 2.3 : chip ? 0.65 : 1.3;
    for (let k = 0; k < size; k++) {
      const t = k / sr, decay = Math.exp(-rate * t);
      const env = Math.min(1, t / attack, (size - k) / (sr * 0.028));
      both(offset + k, voice(kind, freq * t, t, decay) * gain * env * decay * trim, pan);
    }
  }

  function hit(pos, kind, volume) {
    const offset = start(pos), kick = kind === 'kick', rim = kind === 'rim';
    const duration = kick ? 0.35 : rim ? 0.17 : 0.09;
    let last = 0;
    for (let k = 0; k < sr * duration; k++) {
      const t = k / sr;
      let sample;
      if (kick) {
        sample = Math.sin(2 * Math.PI * (52 * t + 2.7 * (1 - Math.exp(-36 * t)))) * Math.exp(-13 * t);
      } else {
        const x = noise();
        const hi = x - last;
        last = x;
        sample = rim ? (0.45 * hi + Math.sin(t * (samba ? 5200 : 1360))) * Math.exp(-t * (samba ? 60 : 27))
          : hi * Math.exp(-t * 58);
      }
      both(offset + k, sample * volume * trim * Math.min(1, (duration - t) / 0.012), rim ? -0.13 : kick ? 0 : 0.28);
    }
  }

  for (let b = 0; b < totalBars; b++) {
    const pos = b * 16, ending = b === totalBars - 1;
    const index = ending ? 0 : b % score.chords.length;
    const chord = score.chords[index], root = score.bass[index];
    // Keep the rhythm section moving even when the melody takes a break.
    const fill = drops.has(b + 1) || b % 8 === 7;
    const onsets = disco ? [2, 6, 10, 14] : samba
      ? (b % 2 ? [0, 2, 5, 7, 10, 13, 15] : [0, 3, 5, 8, 10, 13]) : [0, 4, 8, 12];
    for (const s of onsets) {
      if (chip) {
        for (const [j, degree] of [0, 1, 2, 1].entries()) {
          note('pulse', chord[degree] + 12, pos + s + j, 0.9, 0.056, j % 2 ? -0.36 : 0.36);
        }
      } else {
        chord.forEach((pitch, j) => note(disco ? 'keys' : 'string', pitch,
          pos + s + j * 0.028, disco ? 1.6 : 1.3, disco ? 0.078 : 0.066, (j - 1.5) * 0.21));
      }
    }
    const bass = disco ? [[0,0],[2,12],[3,0],[5,7],[6,12],[8,0],[10,12],[12,7],[14,12]]
      : samba ? [[0,0],[3,12],[5,7],[7,0],[8,7],[11,12],[13,7],[15,0]]
      : [[0,0],[3,12],[6,0],[8,0],[11,12],[14,0]];
    for (const [s, interval] of bass) {
      note(chip ? 'triangle' : 'bass', root + interval, pos + s, chip ? 1.8 : 1.35, 0.22);
    }
    for (const s of disco ? [0, 4, 8, 12] : samba ? [0, 3, 4, 7, 8, 11, 12, 15] : [0, 6, 8, 14])
      hit(pos + s, 'kick', samba ? (s % 2 ? 0.15 : s % 8 ? 0.39 : 0.26) : 0.39);
    for (const s of samba ? [2, 5, 7, 10, 13] : [4, 12]) hit(pos + s, 'rim', samba ? 0.14 : 0.18);
    for (let s = 0; s < 16; s += chip ? 2 : 1)
      hit(pos + s, 'hat', s % 4 === 2 ? 0.051 : s % 2 ? 0.019 : 0.031);
    if (fill) for (const s of [14, 15]) hit(pos + s, 'rim', 0.1);

    if (!ending && b % 16 < 14) {
      const instrument = disco ? 'keys' : samba ? 'horn' : 'pulse';
      for (const [s, pitch, length] of score.melody[b % 8]) {
        const n = pitch - (b % 16 >= 8 ? 12 : 0);
        const level = chip ? 0.096 : samba ? 0.112 : 0.146;
        note(instrument, n, pos + s, length, level, -0.09);
        note(instrument, n, pos + s + 3, length, level * 0.19, 0.56);
      }
    } else {
      for (const [j, pitch] of chord.entries()) {
        note(chip ? 'pulse' : disco ? 'keys' : 'horn', pitch + 12, pos + 2 * j, 2, 0.1);
      }
    }
    if (drops.has(b) && b > 0) {
      note(chip ? 'triangle' : 'keys', chord[2] + 12, pos, 5, 0.074, 0.28);
    }
  }
}
