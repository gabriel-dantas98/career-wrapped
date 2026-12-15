import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { currentPair, renderKey, renderPair } from '../video/delivery.mjs';
import { buildScript } from '../video/prepare.mjs';

function project() {
  const base = mkdtempSync(join(tmpdir(), 'career wrapped '));
  const dir = join(base, 'profiles', 'lia', '2025');
  mkdirSync(join(dir, 'video'), { recursive: true });
  const user = { profile: 'lia', year: 2025, sources: { luma: 'ok' },
    luma: { events: 3, hosted: 1, activeMonths: 2, firstMonth: 2, list: [] } };
  writeFileSync(join(dir, 'wrapped.json'), JSON.stringify(user));
  const key = renderKey(buildScript(user), user.profile);
  const run = (cmd: string, ...args: string[]) => execFileSync(process.execPath,
    [join(__dirname, '../bin/wrapped.mjs'), cmd, '--out=' + base, '--year=2025', '--profile=lia', ...args],
    { stdio: 'pipe', encoding: 'utf8' });
  const story = (name: string) => JSON.parse(readFileSync(join(dir, name), 'utf8').split('id="story">')[1].split('</script>')[0]);
  return { dir, user, key, run, story };
}

// Stand-in bytes in unit tests. test:exports decodes the real MP4s in Chrome.
const record = (format: string, file: string) => writeFileSync(file, 'lia-' + format);

describe('personal HTML delivery', () => {
  it('uses only a matching pair and packages the same bytes for a single-file player', () => {
    const { dir, key, run, story } = project();
    renderPair(dir, key, record);
    expect(run('export')).toContain('Reutilizando');
    expect(existsSync(join(dir, 'wrapped.html'))).toBe(false);
    expect(run('html', '--standalone')).toContain('Reutilizando');
    const linked = story('index.html');
    const embedded = story('wrapped.html');
    expect(linked.clips).toEqual({ portrait: 'wrapped.mp4', landscape: 'wrapped-horizontal.mp4' });
    for (const side of ['portrait', 'landscape']) {
      expect(embedded.clips[side]).toBe('data:video/mp4;base64,' + readFileSync(join(dir, linked.clips[side]), 'base64'));
    }
    expect(embedded.scenes).toEqual(linked.scenes);
    expect(embedded.year).toBe(2025);
    expect(embedded.scenes.at(-1).blocks[0].name).toBe('Bardo das Guildas');
    expect(JSON.stringify(embedded)).not.toContain('@demo');
    run('prepare', '--pace=fast');
    expect(story('preview.html').clips).toBeUndefined();
    expect(story('index.html')).toEqual(linked);
    expect(story('wrapped.html')).toEqual(embedded);
  });

  it('rejects stale, partial, swapped and cross-profile renders', () => {
    const { dir, key, user } = project();
    expect(currentPair(dir, key)).toBe(false);
    renderPair(dir, key, record);
    expect(currentPair(dir, key)).toBe(true);
    expect(currentPair(dir, renderKey(buildScript(user), 'bia'))).toBe(false);
    expect(currentPair(dir, renderKey(buildScript({ ...user, year: 2024 }), 'lia'))).toBe(false);
    expect(currentPair(dir, renderKey(buildScript(user, undefined, 'fast'), 'lia'))).toBe(false);
    writeFileSync(join(dir, 'wrapped.mp4'), 'lia-horizontal');
    expect(currentPair(dir, key)).toBe(false);
    writeFileSync(join(dir, 'video/renders.json'), '{');
    expect(currentPair(dir, key)).toBe(false);
  });

  it('preserves the last complete export when rendering the second orientation fails', () => {
    const { dir, key } = project();
    renderPair(dir, key, record);
    expect(() => renderPair(dir, 'next', (format: string, file: string) => {
      if (format === 'horizontal') throw new Error('failed');
      writeFileSync(file, 'partial');
    })).toThrow('failed');
    expect(currentPair(dir, key)).toBe(true);
  });

  it('does not turn frame ranges or stills into a final HTML', () => {
    const { run, dir } = project();
    expect(() => run('html', '--frames=0-12')).toThrow();
    expect(() => run('html', '--still=20')).toThrow();
    expect(() => run('html', '--preview', '--standalone')).toThrow();
    expect(() => run('export', '--frames=0-12', '--standalone')).toThrow();
    expect(existsSync(join(dir, 'index.html'))).toBe(false);
  });
});
