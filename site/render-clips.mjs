import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { synth } from '../video/music.mjs';

export function renderClips(script, files) {
  const dir = mkdtempSync(join(tmpdir(), 'career-wrapped-demo-'));
  try {
    renderBoth(script, files, dir);
    landingMedia(script, files);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function renderBoth(script, files, dir) {
  const props = join(dir, 'props.json');
  writeFileSync(props, JSON.stringify(script));
  const starts = script.scenes.map(scene => scene.from / script.barFrames);
  writeFileSync(join(dir, script.music), synth(script.durationInFrames / script.fps, starts, script.soundtrack));
  for (const [id, output] of [['Wrapped', files.portrait], ['WrappedHorizontal', files.landscape]]) {
    const file = join(dir, id + '.mp4');
    execFileSync('remotion', ['render', 'video/src/index.ts', id, file, '--props', props, '--public-dir', dir,
      '--gl=angle', '--scale=' + (2 / 3), '--concurrency=3', '--codec=h264', '--crf=19'], { stdio: 'inherit' });
    // Move the index to the beginning for playback before the download completes.
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-c', 'copy', '-movflags', '+faststart', join('site', output)],
      { stdio: 'inherit' });
  }
}

// Use the exact same recording for the landing page, including the muted
// opening loop and the settled frame of each chapter in the scroll preview.
function landingMedia(script, files) {
  const convert = (source, args, output) => execFileSync('ffmpeg', ['-v', 'error', '-y',
    '-i', join('site', source), '-an', ...args, join('site', output)], { stdio: 'inherit' });
  const seconds = String(script.scenes[0].frames / script.fps);
  convert(files.portrait, ['-t', seconds, '-vf', 'scale=540:-2', '-c:v', 'libx264', '-crf', '19', '-movflags', '+faststart'], 'hero.mp4');
  script.scenes.forEach(({ from, frames }, i) => {
    const at = String((from + frames - 14) / script.fps);
    convert(files.portrait, ['-ss', at, '-vf', 'scale=540:-2', '-frames:v', '1', '-q:v', '2'], 'frames/' + String(i).padStart(2, '0') + '.jpg');
  });
}
