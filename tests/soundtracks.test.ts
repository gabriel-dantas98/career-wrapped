import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { soundtracks, selectSoundtrack } from '../core/soundtracks.mjs';
import { stories } from '../core/stories.mjs';
import { loadTheme, makeTheme } from '../core/theme.mjs';
import { buildScript } from '../video/prepare.mjs';
import { renderKey } from '../video/delivery.mjs';
import { synth } from '../video/music.mjs';

const demo = JSON.parse(readFileSync(join(__dirname, '../examples/demo.json'), 'utf8'));
const names = Object.keys(soundtracks);

describe('soundtracks', () => {
  it.each([['lofi', 'disco'], ['bossa', 'samba-rock']])('migrates saved %s themes without changing the approved copy', (old, current) => {
    const outDir = mkdtempSync(join(tmpdir(), 'wrapped-theme-'));
    try {
      const file = join(outDir, 'theme.json');
      const saved = { soundtrack: old, variant: 'summer', copy: { 'intro.title': 'Oi' } };
      writeFileSync(file, JSON.stringify(saved));
      expect(selectSoundtrack(demo, loadTheme({ outDir }))).toBe(current);
      expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(saved);
      execFileSync(process.execPath, [join(__dirname, '../bin/wrapped.mjs'), 'theme', '--out=' + outDir, '--preset=oceano']);
      expect(loadTheme({ outDir })).toMatchObject({ ...saved, soundtrack: current });
      expect(() => makeTheme({ soundtrack: old })).toThrow(/--soundtrack/);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });

  it('selects from profile aggregates without relying on prompt contents or pace', () => {
    expect([...names].sort()).toEqual(['arcade', 'disco', 'samba-rock', 'synthpop']);
    const picks = Array.from({ length: 100 }, (_, i) =>
      selectSoundtrack({ year: 2026, ai: { prompts: i } }, makeTheme()));
    expect(new Set(picks)).toEqual(new Set(names));
    const other = { ...demo, ai: { ...demo.ai, topPrompt: null } };
    expect(buildScript(other, makeTheme(), 'fast').soundtrack).toBe(buildScript(demo).soundtrack);
    for (const value of ['nope', 'toString', 'custom', '', ['disco']]) {
      expect(() => makeTheme({ soundtrack: value })).toThrow(/--soundtrack/);
    }
  });

  it('keeps the same visuals and invalidates cached media when only the score changes', () => {
    const scripts = names.map(soundtrack => buildScript(demo, makeTheme({ soundtrack })));
    expect(scripts.map(s => s.soundtrack)).toEqual(names);
    expect(new Set(scripts.map(s => renderKey(s, 'demo'))).size).toBe(names.length);
    for (const script of scripts) expect(script.scenes).toEqual(scripts[0].scenes);
  });

  it('opens each arrangement with different audio', () => {
    const hashes = names.map(name => createHash('sha256').update(synth(2, [0], name)).digest('hex'));
    expect(new Set(hashes).size).toBe(names.length);
  });

  it.each(names)('matches the stereo %s track in the bundled offline worker', soundtrack => {
    const html = stories(buildScript(demo), demo.sources);
    const source = html.split('id="synth">')[1].split('</script>')[0];
    let output: Buffer;
    const self = {
      onmessage: (_event: unknown) => {},
      postMessage: (buffer: ArrayBuffer) => { output = Buffer.from(buffer); },
    };
    runInNewContext(source, { self, TextEncoder, Math });
    const seconds = 6, starts = [0, 1];
    const audio = synth(seconds, starts, soundtrack);
    expect(audio.toString('ascii', 0, 4)).toBe('RIFF');
    expect(audio.readUInt16LE(22)).toBe(2);
    expect(audio.readUInt32LE(24)).toBe(44100);
    expect(audio.length).toBe(44 + seconds * 44100 * 4);
    // A long fade-in would bury the first beat. Check the first 50 ms of stereo PCM.
    const samples = 44100 * 2 * 0.05;
    let power = 0;
    for (let i = 0; i < samples; i++) power += (audio.readInt16LE(44 + 2 * i) / 32768) ** 2;
    expect(Math.sqrt(power / samples)).toBeGreaterThan(0.1);
    expect(audio.equals(synth(seconds, starts, soundtrack))).toBe(true);
    expect(audio.equals(synth(seconds, [], soundtrack))).toBe(false);
    self.onmessage({ data: { seconds, starts, soundtrack } });
    expect(audio.equals(output!)).toBe(true);
  });
});
