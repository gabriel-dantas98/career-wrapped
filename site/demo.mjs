// Always build from fictional data, never from a personal .wrapped directory.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import demo from '../examples/demo.json' with { type: 'json' };
import { makeTheme } from '../core/theme.mjs';
import { stories } from '../core/stories.mjs';
import { buildScript } from '../video/prepare.mjs';

const script = buildScript(demo, makeTheme({ preset: 'synthwave' }));
const files = { portrait: 'demo-portrait.mp4', landscape: 'demo-landscape.mp4' };
const path = name => new URL(name, import.meta.url);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

const rendering = process.argv.includes('--render');
if (rendering) {
  const { renderClips } = await import('./render-clips.mjs');
  renderClips(script, files);
}

// Keep the selector, the share preview and both recordings on the same timeline.
const manifest = {
  script: digest(JSON.stringify(script)),
  portrait: digest(readFileSync(path(files.portrait))),
  landscape: digest(readFileSync(path(files.landscape))),
};
if (rendering) writeFileSync(path('demo-media.json'), JSON.stringify(manifest, null, 2) + '\n');
const recorded = JSON.parse(readFileSync(path('demo-media.json'), 'utf8'));
if (Object.keys(manifest).some(key => manifest[key] !== recorded[key])) {
  throw new Error('Vídeos do demo fora de sincronia. Rode npm run demo:render.');
}
const clips = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, file + '?v=' + manifest[key].slice(0, 12)]));
writeFileSync(path('demo.html'), stories({ ...script, clips }, demo.sources));
