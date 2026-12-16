// A profile keeps a private, metadata-free copy. Neither the original path nor
// the remainder of a long song belongs in the story, player or public directory.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const saved = dir => join(dir, '.wrapped-favorite.flac');

function convert(dir, args, name, use) {
  const temp = mkdtempSync(join(dir, '.music-'));
  try {
    const output = join(temp, name);
    try {
      execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-xerror', '-protocol_whitelist', 'file',
        ...args, '-map', '0:a:0', '-map_metadata', '-1', '-map_chapters', '-1', '-vn', output],
        { stdio: 'ignore', timeout: 90000 });
    } catch (error) {
      if (error.code === 'ENOENT') throw new Error('Instale o FFmpeg para usar sua própria música.');
      throw new Error('Não consegui ler o áudio. Use um arquivo local MP3, WAV, FLAC, OGG ou M4A.');
    }
    chmodSync(output, 0o600);
    return use(output);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export function importFavorite(dir, file) {
  if (typeof file !== 'string' || !file || !existsSync(file) || !statSync(file).isFile())
    throw new Error('Use --music-file com um arquivo de áudio local.');
  // Restrict the demuxers to audio files. Never follow playlists or remote URLs.
  convert(dir, ['-format_whitelist', 'mp3,wav,flac,ogg,mov,mp4,m4a,3gp,3g2,mj2,aac',
    '-i', resolve(file), '-t', '600', '-ac', '2', '-ar', '44100', '-sample_fmt', 's16',
    '-c:a', 'flac', '-abort_on', 'empty_output'], 'track.flac', path => renameSync(path, saved(dir)));
}

export function clearFavorite(dir) {
  rmSync(saved(dir), { force: true });
}

export function favoriteAudio(dir, script) {
  if (script.soundtrack !== 'custom') return;
  if (!existsSync(saved(dir))) throw new Error('Escolha o áudio de novo com theme --music-file ou use --soundtrack=auto.');
  const seconds = script.durationInFrames / script.fps;
  return convert(dir, ['-stream_loop', '-1', '-i', saved(dir), '-t', String(seconds),
    '-af', 'afade=t=in:d=0.02,afade=t=out:st=' + (seconds - 0.8) + ':d=0.8',
    '-c:a', 'libmp3lame', '-b:a', '192k'], 'track.mp3', path => readFileSync(path));
}
