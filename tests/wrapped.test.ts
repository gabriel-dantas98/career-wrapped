import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { tokenAnalogies, linesAnalogy, compact } from '../core/analogies.mjs';
import { makeTheme, loadTheme, sceneColors, sceneContrast, contrast, parseColor, PRESETS } from '../core/theme.mjs';
import { lines, COPY_KEYS, LIMITS, loadRefs } from '../core/copy.mjs';
import { buildScript, BAR_FRAMES } from '../video/prepare.mjs';
import { synth } from '../video/music.mjs';

type Block = { t: string; at: number; height?: number };
type Scene = { from: number; frames: number; blocks: Block[] };

const fixture = () => JSON.parse(readFileSync(join(__dirname, '..', 'examples', 'demo.json'), 'utf8'));

describe('analogies', () => {
  it('compares a token pile to fixed reference heights', () => {
    const a = tokenAnalogies(4_489_548_932);
    expect(Math.round(a.stackM)).toBe(673);
    expect(a.heightCompare).toBe('2× a Torre Eiffel');
  });

  it('formats lines and compact numbers in pt-BR', () => {
    expect(linesAnalogy(678_941)).toBe('11 Guerra e Paz');
    expect(compact(810_000_000)).toEqual({ v: '810', unit: 'milhões' });
  });
});

describe('theme', () => {
  it('parses hex and color names', () => {
    expect(parseColor('#f2a')).toBe('#FF22AA');
    expect(parseColor('roxo')).toBe('#7B2FF7');
    expect(parseColor('nope')).toBeNull();
  });

  it('falls back when theme.json saves an empty colors array', () => {
    const out = mkdtempSync(join(tmpdir(), 'wrapped-theme-'));
    writeFileSync(join(out, 'theme.json'), JSON.stringify({ colors: [], refs: 'geek2026' }));
    const theme = loadTheme({ outDir: out });
    expect(theme.colors.length).toBeGreaterThan(0);
    expect(sceneColors(theme, 0, 'dark').bg).toMatch(/^#/);
  });

  it('checks decoration and card backgrounds independently of the base palette', () => {
    const colors = sceneColors(makeTheme({ preset: 'synthwave' }), 0, 'vivid');
    expect(sceneContrast(colors).fg).toBeLessThan(contrast(colors.fg, colors.bg));
    expect(sceneContrast({ ...colors, decorOpacity: 1 }).fg).toBe(1);
    const badPanel = sceneContrast({ ...colors, panel: colors.panelLabel });
    expect(badPanel.panelLabel).toBe(1);
    expect(badPanel.label).toBeGreaterThanOrEqual(7);
  });

  it('keeps text readable for any palette and tone', () => {
    const palettes = [...Object.values(PRESETS).map((p) => p.colors), ['#FFFF00'], ['#000000'], ['#F462A3', '#5710C9'], ['#777777', '#888888'], ['#111111', '#222222'], ['#FFFFFF', '#F0F0F0', '#EEEEEE']];
    for (const colors of palettes) {
      const theme = makeTheme({ colors: colors.join(',') });
      for (let i = 0; i < 6; i++) {
        for (const tone of ['dark', 'vivid', 'light']) {
          const c = sceneColors(theme, i, tone);
          const ratios = sceneContrast(c);
          for (const key of ['fg', 'label', 'panelText', 'panelLabel'] as const) {
            expect(ratios[key], `${colors} ${tone} ${key}`).toBeGreaterThanOrEqual(7);
          }
          expect(ratios.display).toBeGreaterThanOrEqual(4.5);
          expect(ratios.accent).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe('copy', () => {
  it('fits the length limits in every mode', () => {
    const m = fixture();
    for (const refs of ['geek', 'geek2026', 'classic', 'free', 'music', 'comic', 'cinema', 'nerd', 'culture']) {
      const theme = { ...makeTheme({ refs }), copy: refs === 'free' ? { 'intro.h1': 'Linha escrita pelo agente.' } : {} };
      const L = lines(m, theme);
      for (const k of COPY_KEYS) {
        const v = L[k];
        if (v) expect(v.length, `${refs} ${k}`).toBeLessThanOrEqual(LIMITS[k.split('.')[1]] ?? 110);
      }
      if (refs === 'free') expect(L['intro.h1']).toBe('Linha escrita pelo agente.');
    }
  });

  it('uses the annual water joke only with the matching time and year', () => {
    const m = fixture();
    const theme = makeTheme({ refs: 'cinema' });
    expect(lines(m, theme)['tokens.h1']).toContain('Água sabor');
    expect(lines({ ...m, year: 2025 }, theme)['tokens.h1']).not.toContain('Água sabor');
    m.ai.peakHour = 14;
    expect(lines(m, theme)['tokens.h1']).not.toContain('durmo cedo');
    m.ai.prompts = 6216;
    expect(lines(m, theme)['tokens.sub']).not.toBe('Não deu.');
    m.ai.prompts = 10000;
    expect(lines(m, theme)['tokens.sub']).toBe('Não deu.');
    m.ai.prompts = 157000;
    expect(lines(m, theme)['tokens.h1']).toContain('galão');
  });

  it('has facts and a source for every 2026 reference', () => {
    const refs = loadRefs(2026);
    expect(refs).not.toBeNull();
    for (const r of Object.values(refs)) {
      expect(r.facts.length, r.id).toBeGreaterThan(0);
      expect(r.sources.length, r.id).toBeGreaterThan(0);
    }
  });
});

describe('build', () => {
  it('is deterministic and marks missing sources', () => {
    const out = mkdtempSync(join(tmpdir(), 'wrapped-'));
    mkdirSync(join(out, 'data'));
    writeFileSync(join(out, 'data', 'codex.json'), JSON.stringify({
      source: 'codex', year: 2026, status: 'ok', threads: 3, tokens: { total: 2_000_000, biggestThread: 1_000_000 }, projects: 2,
      models: [], hours: Array(24).fill(1), months: Array(12).fill(0), prompts: { total: 10, top: null },
    }));
    const run = () => {
      execFileSync(process.execPath, [join(__dirname, '..', 'core', 'build.mjs'), '--year=2026', `--out=${out}`]);
      return readFileSync(join(out, 'preview.html'), 'utf8');
    };
    const first = run();
    expect(run()).toBe(first);
    expect(first).toContain('LinkedIn ainda não conectado');
    expect(first).toContain('milhões de tokens');
  });
});

describe('video script', () => {
  it('is bar-aligned, deterministic and illustrated', () => {
    const m = fixture();
    const theme = makeTheme({ preset: 'synthwave' });
    const s = buildScript(m, theme);
    expect(s.durationInFrames).toBe(s.totalBars * BAR_FRAMES);
    for (const sc of s.scenes as Scene[]) {
      expect(sc.from % BAR_FRAMES).toBe(0);
      for (const b of sc.blocks) expect(b.at * 15).toBeLessThan(sc.frames);
      const artHeight = sc.blocks.filter((b) => b.t === 'art').reduce((h, b) => h + (b.height ?? 0), 0);
      expect(artHeight).toBeLessThanOrEqual(1000);
    }
    expect((s.scenes as Scene[]).filter((sc) => sc.blocks.some((b) => b.t === 'art')).length).toBeGreaterThanOrEqual(6);
    expect(JSON.stringify(buildScript(m, theme))).toBe(JSON.stringify(s));
  });

  it('synthesizes the same soundtrack bytes every time', () => {
    expect(synth(2, [0]).equals(synth(2, [0]))).toBe(true);
  });
});
