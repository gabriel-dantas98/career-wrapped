import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { tokenAnalogies, linesAnalogy, compact } from '../core/analogies.mjs';
import { makeTheme, sceneColors, sceneContrast, contrast, parseColor, PRESETS } from '../core/theme.mjs';
import { lines, COPY_KEYS, LIMITS, loadRefs } from '../core/copy.mjs';
import { recording } from '../examples/recording.mjs';
import { buildScript, BAR_FRAMES } from '../video/prepare.mjs';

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
    expect(linesAnalogy(50)).toBe('1 página');
    expect(linesAnalogy(51)).toBe('2 páginas');
    expect(linesAnalogy(678_941)).toBe('13.579 páginas. Guerra e Paz tem cerca de 1.225');
    expect(compact(810_000_000)).toEqual({ v: '810', unit: 'milhões' });
  });
});

describe('theme', () => {
  it('parses hex and color names', () => {
    expect(parseColor('#f2a')).toBe('#FF22AA');
    expect(parseColor('roxo')).toBe('#7B2FF7');
    expect(parseColor('nope')).toBeNull();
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
  it('ties the demo reveal to the actual quote without reusing it in personal stories', () => {
    const demo = fixture();
    const quote = recording.scenes.find(s => s.kicker === 'Seu prompt mais repetido');
    expect(quote.blocks[0].text).toBe(demo.ai.topPrompt.text);
    const clue = demo.ai.topPrompt.text.length + ' letras';
    for (const scene of [recording.scenes[0], recording.scenes.at(-1)])
      expect(scene.blocks.find(b => b.t === 'sub').text).toContain(clue);
    const personal = buildScript({ ...demo, ai: { ...demo.ai, topPrompt: null } });
    expect(personal.scenes.some(s => s.blocks.some(b => b.t === 'quote'))).toBe(false);
    expect(JSON.stringify(personal)).not.toContain(clue);
    expect(recording.scenes.filter(s => s.blocks.some(b => b.text?.includes('?')))).toHaveLength(1);
  });

  it('keeps one class explanation when the only evidence is a single metric', () => {
    const data = { year: 2026, sources: { linkedin: 'ok' }, linkedin: { newConnections: 14, distinctCompanies: 6 } };
    const { scenes } = buildScript(data);
    const reveal = scenes.at(-2).blocks;
    expect(reveal.some(b => b.t === 'sub')).toBe(false);
    expect(reveal.find(b => b.t === 'chips').items[0]).toContain('14');
    expect(scenes.flatMap(s => s.blocks).filter(b => b.text?.includes('6 empresas'))).toHaveLength(1);
  });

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

  it('lets the actual container set up the joke without inventing quotes or sleep habits', () => {
    const m = fixture();
    const theme = makeTheme({ refs: 'cinema' });
    expect(lines(m, theme)['tokens.h1']).toContain('segunda lata');
    for (const year of [2025, 2026]) {
      expect(lines({ ...m, year }, theme)['tokens.h1']).not.toMatch(/Água sabor|durmo cedo/);
    }
    m.ai.prompts = 6216;
    expect(lines(m, theme)['tokens.h1']).toContain('Dois litros');
    m.ai.prompts = 10000;
    expect(lines(m, theme)['tokens.h1']).toContain('não ia dar');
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
});
