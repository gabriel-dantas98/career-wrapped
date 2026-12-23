#!/usr/bin/env node
// Self-review: renders one settled frame per scene (one bundle, many stills) and runs the
// checks a script can do on its own. Writes .wrapped/review/review.json and NN-<scene>.png.
// The agent then looks at each PNG against skills/career-wrapped/references/rubric.md.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { config } from '../core/lib.mjs';
import { contrast } from '../core/theme.mjs';
import { LIMITS } from '../core/copy.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = config();
const videoDir = join(cfg.outDir, 'video');
const propsFile = join(videoDir, 'props.json');
// Always rebuild the script first, so a review never shows stale copy or colors.
execFileSync(process.execPath, ['--no-warnings', join(root, 'video', 'prepare.mjs'), ...process.argv.slice(2)], { stdio: ['ignore', 'ignore', 'inherit'] });
if (!existsSync(propsFile)) { console.error('Sem roteiro: rode "wrapped collect" ou "wrapped demo" antes.'); process.exit(1); }
const script = JSON.parse(readFileSync(propsFile, 'utf8'));
const out = join(cfg.outDir, 'review');
// A partial review (--scene) keeps the other scenes' frames; a full review starts clean.
if (cfg.args.scene === undefined) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const only = cfg.args.scene !== undefined ? new Set(String(cfg.args.scene).split(',').map(Number)) : null;

/** Checks that need no eyes: contrast, copy length, blocks timed inside the scene. */
function autoChecks(s) {
  const issues = [];
  const fg = contrast(s.fg, s.bg), ac = contrast(s.accent, s.bg);
  if (fg < 7) issues.push(`contraste do texto ${fg.toFixed(1)}:1 (mínimo 7)`);
  if (ac < 3) issues.push(`contraste do destaque ${ac.toFixed(1)}:1 (mínimo 3)`);
  for (const b of s.blocks) {
    const limit = LIMITS[b.t === 'h1' ? 'h1' : b.t];
    if (limit && b.text && b.text.length > limit) issues.push(`${b.t} com ${b.text.length} caracteres (máx ${limit}): "${b.text.slice(0, 40)}…"`);
    if (b.at * 15 >= s.frames - 20) issues.push(`bloco ${b.t} entra tarde demais (batida ${b.at})`);
  }
  return { contrast: { fg: +fg.toFixed(2), accent: +ac.toFixed(2) }, issues };
}

console.log('Empacotando o vídeo...');
const serveUrl = await bundle({ entryPoint: join(root, 'video', 'src', 'index.ts'), publicDir: videoDir });
const composition = await selectComposition({ serveUrl, id: 'Wrapped', inputProps: script, chromiumOptions: { gl: 'angle' } });

const scenes = [];
for (const [i, s] of script.scenes.entries()) {
  if (only && !only.has(i)) continue;
  const frame = s.from + s.frames - 8;
  const image = join(out, `${String(i).padStart(2, '0')}-${slug(s.kicker)}.png`);
  await renderStill({ serveUrl, composition, frame, output: image, inputProps: script, chromiumOptions: { gl: 'angle' }, logLevel: 'error' });
  // Moving scenes also get mid-flight frames: NN-<scene>--<beat>.png
  const shots = [];
  for (const beat of s.shots ?? []) {
    const shot = image.replace(/\.png$/, `--${beat}.png`);
    await renderStill({ serveUrl, composition, frame: s.from + Math.round(beat * 15), output: shot, inputProps: script, chromiumOptions: { gl: 'angle' }, logLevel: 'error' });
    shots.push(shot);
  }
  const checks = autoChecks(s);
  scenes.push({ index: i, kicker: s.kicker, frame, image, shots, ...checks });
  console.log(`${String(i).padStart(2, '0')} ${s.kicker.padEnd(26)} ${checks.issues.length ? '⚠ ' + checks.issues.join('; ') : 'ok'}`);
}

const report = {
  generatedAt: new Date().toISOString(),
  theme: script.theme,
  rubric: join(root, 'skills', 'career-wrapped', 'references', 'rubric.md'),
  autoIssues: scenes.reduce((n, s) => n + s.issues.length, 0),
  scenes,
};
writeFileSync(join(out, 'review.json'), JSON.stringify(report, null, 2) + '\n');
rmSync(serveUrl, { recursive: true, force: true }); // ~70 MB per run otherwise
console.log(`revisão: ${scenes.length} quadros, ${report.autoIssues} alertas automáticos → ${out}`);
