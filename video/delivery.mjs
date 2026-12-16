// Keep full renders separate from previews. Never select media by filename alone.
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { favoriteAudio } from '../core/favorite.mjs';
import { stories } from '../core/stories.mjs';

const files = { portrait: 'wrapped.mp4', landscape: 'wrapped-horizontal.mp4' };
const digest = data => createHash('sha256').update(data).digest('hex');
const manifest = dir => join(dir, 'video', 'renders.json');

// Include the composition and synth as well as the personal timeline. Changes to
// player controls alone don't require rendering several thousand frames again.
export function renderKey(script, profile, custom) {
  const hash = createHash('sha256').update(JSON.stringify({ profile, script }));
  if (custom) hash.update(custom);
  for (const name of ['src/Root.tsx', 'src/Wrapped.tsx', 'src/WaterArt.tsx', 'src/three.tsx', 'src/finishes.ts', 'src/Avatar.tsx', 'src/medal.ts', 'src/medal-render.ts', 'src/ClassIcon.ts', 'src/ReviewDesk.tsx', 'src/blossom.ts', 'music.mjs', 'soundtrack.mjs', 'grooves.mjs']) {
    hash.update(readFileSync(new URL(name, import.meta.url)));
  }
  return hash.digest('hex');
}

export function currentPair(dir, key) {
  try {
    const saved = JSON.parse(readFileSync(manifest(dir), 'utf8'));
    return saved.key === key && Object.entries(files).every(([side, file]) =>
      saved[side] === digest(readFileSync(join(dir, file))));
  } catch {
    return false;
  }
}

// Render into a separate directory so a failed second render leaves the previous pair intact.
export function renderPair(dir, key, render) {
  const stage = mkdtempSync(join(dir, '.render-'));
  try {
    const record = { key };
    for (const [side, file] of Object.entries(files)) {
      const output = join(stage, file);
      render(side === 'portrait' ? 'vertical' : 'horizontal', output);
      record[side] = digest(readFileSync(output));
    }
    for (const file of Object.values(files)) renameSync(join(stage, file), join(dir, file));
    writeFileSync(manifest(dir), JSON.stringify(record, null, 2) + '\n');
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// The live composition also plays when a video cannot be decoded offline.
function withMusic(script, custom) {
  return custom ? { ...script, music: 'data:audio/mpeg;base64,' + custom.toString('base64') } : script;
}

export function writePlayer(dir, script, sources, standalone, custom) {
  script = withMusic(script, custom);
  const linked = stories({ ...script, clips: files }, sources);
  writeFileSync(join(dir, 'index.html'), linked);
  console.log('Player: ' + join(dir, 'index.html') + ' (mantenha os dois MP4 nesta pasta)');
  if (standalone) {
    const clips = Object.fromEntries(Object.entries(files).map(([side, file]) =>
      [side, 'data:video/mp4;base64,' + readFileSync(join(dir, file), 'base64')]));
    const path = join(dir, 'wrapped.html');
    writeFileSync(path, stories({ ...script, clips }, sources));
    console.log('HTML independente: ' + path);
  }
}

export function writePreview(dir, script, sources, custom = favoriteAudio(dir, script)) {
  const path = join(dir, 'preview.html');
  writeFileSync(path, stories(withMusic(script, custom), sources));
  console.log('Prévia animada: ' + path);
}
