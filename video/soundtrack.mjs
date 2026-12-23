// Turns a script's score into a WAV. Shared by the offline player's worker and the video, so no Node APIs.
import { BPM, SR, compose } from './composer.mjs';

export { BPM };

/** Without a script (track samples), scenes that start at the given bars and alternate in energy. */
function sketch(seconds, starts) {
  const total = Math.ceil(seconds / (240 / BPM));
  const bars = [...new Set([0, ...starts])].filter((bar) => bar < total).sort((a, b) => a - b);
  return {
    sections: bars.map((bar, i) => ({ bar, bars: (bars[i + 1] ?? total) - bar, mood: i % 2 ? 'chorus' : 'drive' })),
    cues: bars.slice(1).map((bar) => ({ t: (bar * 240) / BPM, type: 'cut' })),
  };
}

/**
 * @param {number} seconds total length
 * @param {number[]} starts bars where a scene starts, used when there is no score
 * @param {string} soundtrack resolved name from core/soundtracks.mjs
 * @param {object} [score] musicScore(script), see video/score.mjs
 */
export function waveform(seconds, starts = [], soundtrack = 'synthpop', score = sketch(seconds, starts)) {
  const { L, R } = compose(seconds, score, soundtrack);
  const bytes = new Uint8Array(44 + L.length * 4);
  const pcm = new DataView(bytes.buffer, 44);
  const int16 = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < L.length; i++) {
    pcm.setInt16(i * 4, int16(L[i]), true);
    pcm.setInt16(i * 4 + 2, int16(R[i]), true);
  }
  const header = new DataView(bytes.buffer, 0, 44);
  bytes.set(new TextEncoder().encode('RIFF    WAVEfmt '));
  header.setUint32(4, 36 + pcm.byteLength, true);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 2, true);
  header.setUint32(24, SR, true);
  header.setUint32(28, SR * 4, true);
  header.setUint16(32, 4, true);
  header.setUint16(34, 16, true);
  bytes.set(new TextEncoder().encode('data'), 36);
  header.setUint32(40, pcm.byteLength, true);
  return bytes;
}
