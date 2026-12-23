// Each row is a bar in 4/4. Positions and lengths in a phrase are sixteenth notes.
// Chords use close voicings above a separate bass line.
const scores = {
  lofi: {
    chords: [[53,57,60,64], [55,59,62,65], [52,55,59,62], [53,57,60,64],
      [50,53,57,60], [55,59,62,65], [52,55,59,62], [52,55,57,60]],
    bass: [41,43,40,45,38,43,36,45],
    melody: [
      [[2,72,3],[5,76,2],[8,79,5],[14,76,2]], [[1,74,5],[9,71,3],[12,69,3]],
      [[0,67,6],[7,71,2],[10,74,3]], [[2,72,7],[12,69,2]],
      [[2,65,3],[6,69,3],[10,72,4]], [[0,74,5],[7,71,3],[12,67,3]],
      [[0,64,7],[9,67,3],[12,71,2]], [[1,69,8]],
    ],
  },
  bossa: {
    chords: [[54,57,61,64], [53,57,59,62], [52,55,59,62], [55,59,61,64],
      [54,57,61,64], [54,57,59,62], [52,55,59,62], [55,57,61,64]],
    bass: [38,35,40,45,42,35,40,45],
    melody: [
      [[0,69,3],[3,73,3],[6,76,4],[12,74,2]], [[0,73,5],[6,71,3],[11,69,4]],
      [[0,67,4],[6,71,2],[8,74,3],[11,76,4]], [[1,73,6],[10,69,3]],
      [[0,66,3],[3,69,3],[6,73,6]], [[0,71,4],[6,69,2],[9,66,4]],
      [[0,64,3],[3,67,3],[6,71,3],[10,74,4]], [[1,73,4],[6,69,6],[14,67,2]],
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

// FM electric piano, plucked strings, breathy flute and band-limited pulse/triangle waves.
function voice(kind, phase, t, decay) {
  const sin = Math.sin;
  switch (kind) {
    case 'keys': return sin(phase + 1.5 * decay * sin(phase * 2.003)) + 0.18 * sin(phase * 1.003);
    case 'string': return sin(phase) + decay * (0.48 * sin(phase * 2.002) + 0.24 * sin(phase * 3.008));
    case 'flute': return sin(phase + 0.34 * sin(t * 31)) + 0.15 * sin(phase * 2);
    case 'pulse': return sin(phase) + 0.52 * sin(2 * phase) + 0.24 * sin(5 * phase) + 0.12 * sin(7 * phase);
    case 'triangle': return sin(phase) - sin(3 * phase) / 9 + sin(5 * phase) / 25;
    case 'bass': return sin(phase) + 0.32 * sin(phase * 2) + 0.19 * decay * sin(phase * 3);
  }
}

export function arrange(style, { sr, bar, totalBars, drops, noise, both, midi }) {
  if (!Object.hasOwn(scores, style)) throw new Error('Trilha desconhecida: ' + style);
  const score = scores[style];
  const keys = style === 'lofi', strings = style === 'bossa', chip = style === 'arcade';
  const step = bar / 16;
  const trim = strings ? 1.14 : keys ? 0.91 : 0.96;
  const start = pos => Math.round((pos + (keys && pos % 2 === 1 ? 0.21 : 0)) * step * sr);
  function note(kind, pitch, pos, length, gain, pan = 0) {
    const offset = start(pos), size = Math.round(length * step * sr);
    const freq = 2 * Math.PI * midi(pitch);
    const attack = kind === 'flute' ? 0.044 : kind === 'keys' ? 0.012 : 0.003;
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
        sample = rim ? (0.45 * hi + Math.sin(t * (strings ? 5200 : 1360))) * Math.exp(-t * (strings ? 60 : 27))
          : hi * Math.exp(-t * 58);
      }
      both(offset + k, sample * volume * trim * Math.min(1, (duration - t) / 0.012), rim ? -0.13 : kick ? 0 : 0.28);
    }
  }

  for (let b = 0; b < totalBars; b++) {
    const pos = b * 16, ending = b === totalBars - 1;
    const index = ending ? 0 : b % score.chords.length;
    const chord = score.chords[index], root = score.bass[index];
    const sparse = b === 0 || b % 16 === 15 || ending;
    const fill = drops.has(b + 1) && !ending;
    const onsets = sparse ? [0] : keys ? [0, 7, 12] : strings ? (b % 2 ? [2, 6, 8, 12] : [0, 3, 6, 10, 13]) : [0, 4, 8, 12];
    for (const s of onsets) {
      if (chip && !ending) {
        for (const [j, degree] of [0, 1, 2, 1].entries()) {
          note('pulse', chord[degree] + 12, pos + s + j, 0.9, 0.056, j % 2 ? -0.36 : 0.36);
        }
      } else {
        chord.forEach((pitch, j) => note(chip ? 'triangle' : keys ? 'keys' : 'string', pitch,
          pos + s + j * 0.036, sparse ? 15 : keys ? 5 : 2.7, (s ? 0.064 : 0.087), (j - 1.5) * 0.21));
      }
    }
    const bass = sparse ? [0] : keys ? [0, 6, 11] : strings ? [0, 8] : [0, 3, 6, 8, 11, 14];
    for (const s of bass) {
      const interval = strings && s === 8 ? 7 : (keys && s === 6) || (chip && s % 2) ? 12 : 0;
      note(chip ? 'triangle' : 'bass', root + interval, pos + s, sparse ? 12 : chip ? 1.8 : strings ? 6 : 4, 0.21);
    }
    if (!sparse) {
      for (const s of keys ? [0, 5, 11] : strings ? [0, 7, 8, 15] : [0, 6, 8, 14])
        hit(pos + s, 'kick', strings ? (s % 2 ? 0.11 : 0.2) : 0.39);
      for (const s of keys ? [8] : strings ? [3, 10, 13] : [4, 12]) hit(pos + s, 'rim', strings ? 0.083 : 0.18);
      for (let s = 0; s < 16; s += strings ? 1 : 2)
        hit(pos + s, 'hat', (s % 4 === 2 ? 0.049 : 0.023) * (strings ? 0.65 : 1));
      if (fill) for (const s of [14, 15]) hit(pos + s, 'rim', 0.07);
    }
    // Leave room between phrases. The lead returns one octave down after a breakdown.
    if (!ending && b % 16 < 12) {
      const instrument = keys ? 'keys' : strings ? 'flute' : 'pulse';
      for (const [s, pitch, length] of score.melody[b % 8]) {
        const n = pitch - (b % 16 >= 8 ? 12 : 0);
        const level = chip ? 0.096 : 0.135;
        note(instrument, n, pos + s, length, level, -0.09);
        note(instrument, n, pos + s + 3, length, level * 0.19, 0.56);
      }
    }
    if (sparse && !ending && b > 0) {
      // Pick up the next section after the drums drop out.
      for (const [j, pitch] of chord.entries()) {
        note(chip ? 'pulse' : keys ? 'keys' : 'string', pitch + 12, pos + 8 + 2 * j, 2, 0.081);
      }
    }
    if (drops.has(b) && b > 0) {
      note(chip ? 'triangle' : 'keys', chord[2] + 12, pos, 5, 0.074, 0.28);
    }
  }
}
