import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { renderKey } from '../video/delivery.mjs';

export const files = { portrait: 'demo-portrait.mp4', landscape: 'demo-landscape.mp4' };

// Rebuilding the HTML alone must never certify stale artwork or footage.
export function recordingManifest(script) {
  const hash = name => createHash('sha256').update(readFileSync(new URL(name, import.meta.url))).digest('hex');
  const previews = ['hero.mp4',
    ...script.scenes.map((_, i) => 'frames/' + String(i).padStart(2, '0') + '.jpg')];
  return {
    composition: renderKey(script, 'public-demo'),
    portrait: hash(files.portrait),
    landscape: hash(files.landscape),
    landing: createHash('sha256').update(previews.map(hash).join('')).digest('hex'),
  };
}
