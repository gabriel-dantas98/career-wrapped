#!/usr/bin/env node
// Prepare the video script and soundtrack, then call
// the Remotion CLI. Run from anywhere; data lives in <cwd>/.wrapped unless --out is given.
//   --short         30-second cut at .wrapped/wrapped-30s.mp4
//   --frames=0-90   only these frames
//   --still=<frame> one PNG at .wrapped/video/frame-<n>.png
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formats, target } from './formats.mjs';
import { config } from '../core/lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = config();
const short = Boolean(cfg.args.short);
const outputs = formats(cfg.args.format);
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

if (!existsSync(join(root, 'node_modules', 'remotion'))) {
  console.log('Instalando dependências do vídeo (só na primeira vez)...');
  run('npm', ['install', '--no-audit', '--no-fund'], root);
}

const { prepare, videoDir } = await import('./prepare.mjs');
const dir = resolve(videoDir(cfg));
const { currentPair, renderKey, renderPair, writePlayer } = await import('./delivery.mjs');
const partial = cfg.args.frames !== undefined || cfg.args.still !== undefined;
const full = !partial && !short && outputs.length === 2;
if (cfg.args.standalone && !full) throw new Error('Use export --standalone sem --frames, --still ou --short.');
const { script, sources } = prepare(cfg, !full);

const remotion = join(root, 'node_modules', '.bin', 'remotion');
const entry = join(root, 'video', 'src', 'index.ts');
const common = ['--props', join(dir, 'props.json'), '--public-dir', dir, '--gl=angle', '--log', 'error'];
function render(format, destination) {
  const { id, suffix } = target(format);
  const still = cfg.args.still;
  if (still !== undefined) {
    const out = join(dir, `frame-${still}${suffix}.png`);
    run(remotion, ['still', entry, id, out, `--frame=${still}`, ...common], root);
    console.log(`frame: ${out}`);
  } else {
    // Never replace one orientation underneath a finished two-video player.
    const single = !short && existsSync(join(dir, 'renders.json')) ? dir : cfg.outDir;
    const out = destination ?? (partial
      ? resolve(cfg.outDir, `preview${short ? '-30s' : ''}${suffix}.mp4`)
      : resolve(single, `wrapped${short ? '-30s' : ''}${suffix}.mp4`));
    const frames = cfg.args.frames ? [`--frames=${cfg.args.frames}`] : [];
    // Remotion defaults to half the cores; most of the wait here is on the GPU, so more tabs pay off.
    const conc = [`--concurrency=${cfg.args.concurrency ?? Math.max(1, Math.min(8, availableParallelism() - 3))}`];
    run(remotion, ['render', entry, id, out, '--codec=h264', '--crf=20', ...frames, ...conc, ...common], root);
    if (!destination) console.log(`vídeo: ${out}`);
  }
}

if (full) {
  const key = renderKey(script, cfg.profile);
  if (cfg.args.force || !currentPair(cfg.outDir, key)) {
    renderPair(resolve(cfg.outDir), key, (format, path) => {
      console.log('Renderizando vídeo ' + format + '…');
      render(format, path);
    });
  } else {
    console.log('Reutilizando os dois vídeos verificados deste perfil.');
  }
  writePlayer(cfg.outDir, script, sources, cfg.args.standalone);
} else {
  for (const format of outputs) render(format);
}
