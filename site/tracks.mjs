// Standalone previews for the landing. Each waveform shows stereo RMS in 56 equal windows.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { soundtracks } from '../core/soundtracks.mjs';
import { synth } from '../video/music.mjs';

mkdirSync('assets/trilhas', { recursive: true });
for (const name of Object.keys(soundtracks)) {
  const wav = synth(16, [0, 4], name);
  const path = 'assets/trilhas/' + name;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '128k',
    path + '.mp3'], { input: wav });

  const count = 56;
  const size = Math.floor((wav.length - 44) / (2 * count));
  const levels = Array.from({ length: count }, (_, i) => {
    let sum = 0;
    for (let k = 0; k < size; k++) sum += wav.readInt16LE(44 + 2 * (i * size + k)) ** 2;
    return Math.sqrt(sum / size);
  });
  const peak = Math.max(...levels);
  const bars = levels.map((level, i) => {
    const h = Math.max(1, Math.round(14 * level / peak));
    return 'M' + (4 * i + 2) + ' ' + (16 - h) + 'v' + (2 * h);
  }).join('');
  writeFileSync(path + '.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 224 32" preserveAspectRatio="none">' +
    '<path stroke="black" stroke-linecap="round" stroke-width="2" d="' + bars + '"/></svg>\n');
}
