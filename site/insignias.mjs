// Small transparent previews using the same 3D models as the recap.
// Run from the project root with npm run badges and ffmpeg on PATH.
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recording } from '../examples/recording.mjs';
import { cases } from '../evals/cases.mjs';

const gallery = [
  recording.scenes.at(-1).blocks[0].avatar,
  ...cases.map(c => c.avatar),
  {
    kind: 'prism', badge: 'hex', color: '#ac54ff',
    emblem: ['..###..','...#...','..#.#..','..#.#..','.#...#.','#.###.#','#######'],
  },
  {
    kind: 'quill', badge: 'round', color: '#3593ff',
    emblem: ['.......','##...##','#.###.#','#..#..#','#..#..#','#######','...#...'],
  },
];
const dir = mkdtempSync(join(tmpdir(), 'cw-gallery-'));
try {
  const outfile = join(dir, 'badges.mjs');
  await build({ entryPoints: ['video/src/medal-render.ts'], bundle: true, platform: 'node', format: 'esm', outfile });
  globalThis.ImageData = class {
    constructor(w,h) { this.data = new Uint8ClampedArray(w*h*4); }
  };
  const { renderer } = await import(pathToFileURL(outfile));
  for (const [i, design] of gallery.entries()) {
    const { data } = renderer(design, 768)(i % 2 ? 20 : 94);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '768x768', '-i', '-',
      '-frames:v', '1', '-vf', 'scale=384:384', '-quality', '93', 'assets/' + design.kind + '.webp'], { input: data });
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
