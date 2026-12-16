// Always build from fictional data, never from a personal .wrapped directory.
import { files, recordingManifest } from './media.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import demo from '../examples/demo.json' with { type: 'json' };
import { recording as script } from '../examples/recording.mjs';
import { stories } from '../core/stories.mjs';

const path = name => new URL(name, import.meta.url);
const rendering = process.argv.includes('--render');
if (rendering) {
  const { renderClips } = await import('./render-clips.mjs');
  renderClips(script, files);
}

// Keep the selector, the share preview and both recordings on the same timeline.
const manifest = recordingManifest(script);
if (rendering) writeFileSync(path('demo-media.json'), JSON.stringify(manifest, null, 2) + '\n');
const recorded = JSON.parse(readFileSync(path('demo-media.json'), 'utf8'));
if (Object.keys(manifest).some(key => manifest[key] !== recorded[key])) {
  throw new Error('Vídeos do demo fora de sincronia. Rode npm run demo:render.');
}
const clips = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, file + '?v=' + manifest[key].slice(0, 12)]));
writeFileSync(path('demo.html'), stories({ ...script, clips }, demo.sources));
