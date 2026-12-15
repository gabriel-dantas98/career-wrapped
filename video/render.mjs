#!/usr/bin/env node
// Renders .wrapped/wrapped.mp4: writes the video script + soundtrack (prepare.mjs), then calls
// the Remotion CLI. Run from anywhere; data lives in <cwd>/.wrapped unless --out is given.
//   --frames=0-90   quick cut
//   --still=<frame> one PNG at .wrapped/video/frame-<n>.png
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formats, target } from './formats.mjs';
import { config } from '../core/lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = config();
const dir = resolve(cfg.outDir, 'video');
const outputs = formats(cfg.args.format);
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

if (!existsSync(join(root, 'node_modules', 'remotion'))) {
  console.log('Instalando dependências do vídeo (só na primeira vez)...');
  run('npm', ['install', '--no-audit', '--no-fund'], root);
}

run(process.execPath, [join(root, 'video', 'prepare.mjs'), ...process.argv.slice(2)], process.cwd());

const remotion = join(root, 'node_modules', '.bin', 'remotion');
const entry = join(root, 'video', 'src', 'index.ts');
const common = ['--props', join(dir, 'props.json'), '--public-dir', dir, '--gl=angle', '--log', 'error'];
for (const format of outputs) {
  const { id, suffix } = target(format);
  const still = cfg.args.still;
  if (still !== undefined) {
    const out = join(dir, `frame-${still}${suffix}.png`);
    run(remotion, ['still', entry, id, out, `--frame=${still}`, ...common], root);
    console.log(`frame: ${out}`);
  } else {
    const out = resolve(cfg.outDir, `wrapped${suffix}.mp4`);
    const frames = cfg.args.frames ? [`--frames=${cfg.args.frames}`] : [];
    const conc = cfg.args.concurrency ? [`--concurrency=${cfg.args.concurrency}`] : [];
    run(remotion, ['render', entry, id, out, '--codec=h264', '--crf=20', ...frames, ...conc, ...common], root);
    console.log(`vídeo: ${out}`);
  }
}
