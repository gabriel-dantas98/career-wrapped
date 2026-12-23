import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { tokenAnalogies, linesAnalogy, compact } from '../core/analogies.mjs';
import { makeTheme, sceneColors, contrast, parseColor, PRESETS } from '../core/theme.mjs';
import { lines, COPY_KEYS, LIMITS, loadRefs } from '../core/copy.mjs';
import { buildScript, musicScore, BAR_FRAMES } from '../video/prepare.mjs';
import { synth, compose, loudness } from '../video/music.mjs';
import { defaultYear } from '../core/lib.mjs';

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

  it('keeps text readable for any palette and tone', () => {
    const palettes = [...Object.values(PRESETS).map((p) => p.colors), ['#FFFF00'], ['#111111', '#222222'], ['#FFFFFF', '#F0F0F0', '#EEEEEE']];
    for (const colors of palettes) {
      const theme = makeTheme({ colors: colors.join(',') });
      for (let i = 0; i < 6; i++) {
        for (const tone of ['dark', 'vivid', 'light']) {
          const c = sceneColors(theme, i, tone);
          expect(contrast(c.fg, c.bg), `${colors} ${tone} fg`).toBeGreaterThanOrEqual(7);
          expect(contrast(c.accent, c.bg), `${colors} ${tone} accent`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe('copy', () => {
  it('fits the length limits in every mode', () => {
    const m = fixture();
    for (const refs of ['geek2026', 'classic', 'free']) {
      const theme = { ...makeTheme({ refs }), copy: refs === 'free' ? { 'intro.h1': 'Linha escrita pelo agente.' } : {} };
      const L = lines(m, theme);
      for (const k of COPY_KEYS) {
        const v = L[k];
        if (v) expect(v.length, `${refs} ${k}`).toBeLessThanOrEqual(LIMITS[k.split('.')[1]] ?? 110);
      }
      if (refs === 'free') expect(L['intro.h1']).toBe('Linha escrita pelo agente.');
    }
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
      source: 'codex', status: 'ok', threads: 3, tokens: { total: 2_000_000, biggestThread: 1_000_000 }, projects: 2,
      models: [], hours: Array(24).fill(1), months: Array(12).fill(0), prompts: { total: 10, top: null },
    }));
    const run = () => {
      execFileSync(process.execPath, [join(__dirname, '..', 'core', 'build.mjs'), '--year=2026', `--out=${out}`]);
      return readFileSync(join(out, 'index.html'), 'utf8');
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
      expect(sc.stage?.kind, sc.kicker).toBeTruthy();
    }
    expect(new Set((s.scenes as Scene[]).map((sc) => sc.stage.kind)).size).toBe(s.scenes.length);
    expect(s.durationInFrames / s.fps).toBeLessThanOrEqual(72);
    expect(JSON.stringify(buildScript(m, theme))).toBe(JSON.stringify(s));
  });

  it('synthesizes the same soundtrack bytes every time', () => {
    expect(synth(4).equals(synth(4))).toBe(true);
  });

  it('scores the picture: covers every bar, hushes before the reveal, hits the loudness target', () => {
    const s = buildScript(fixture(), makeTheme());
    const score = musicScore(s);
    expect(score.sections.reduce((n: number, x: any) => n + x.bars, 0)).toBe(s.totalBars);
    for (const x of s.scenes as any[]) expect(x.mood, x.kicker).toBeTruthy();
    const seconds = s.durationInFrames / s.fps;
    for (const c of score.cues) expect(c.t).toBeLessThan(seconds);
    const { L, R } = compose(seconds, score);
    const rms = (from: number, to: number) => { let e = 0; const a = Math.round(from * 48000), z = Math.round(to * 48000); for (let i = a; i < z; i++) e += L[i] ** 2; return 10 * Math.log10(e / (z - a)); };
    const [b] = score.breaks;
    // Two heartbeats sound inside the silence, so look at its quietest 100 ms.
    const quietest = Math.min(...Array.from({ length: Math.floor((b.to - b.from) * 10) }, (_, i) => rms(b.from + i / 10, b.from + (i + 1) / 10)));
    expect(rms(b.to, b.to + 0.5) - quietest).toBeGreaterThan(15);
    expect(loudness(L, R)).toBeGreaterThan(-15.5);
    expect(loudness(L, R)).toBeLessThan(-12.5);
    expect(L.reduce((m: number, v: number) => Math.max(m, Math.abs(v)), 0)).toBeLessThanOrEqual(0.9);
    expect(L.some(Number.isNaN)).toBe(false);
  }, 60_000);
});

// Profiles far from the demo: each joke has to survive the numbers of whoever runs it.
describe('profiles', () => {
  const themed = (m: any, refs: string) => JSON.stringify(buildScript(m, makeTheme({ refs })).scenes);
  const profile = (edit: (m: any) => void) => { const m = fixture(); edit(m); return m; };
  const profiles: Record<string, any> = {
    demo: fixture(),
    reviewer: profile((m) => { Object.assign(m.github, { prs: 1, merged: 1, fridayMerges: 0, perBusinessDay: 0.004, reviews: 900, topRepos: [], medianPr: 9000, linesAdded: 120, linesDeleted: 1, reposCreated: 1, reposTiny: 0 }); }),
    'early bird': profile((m) => { Object.assign(m.ai, { nightPct: 0, peakHour: 9 }); }),
    'no code': profile((m) => { Object.assign(m.github, { prs: 0, merged: 0, fridayMerges: 0, perBusinessDay: 0, reviews: 0, contributions: 0, busiestDay: null, topRepos: [], medianPr: null, linesAdded: 0, linesDeleted: 0, reposCreated: 0, reposTiny: 0, languages: [] }); }),
    'light AI user': profile((m) => { m.sources = { claude: 'ok' }; m.ai.prompts = 1; m.ai.nightPct = 4; m.tokens = { ...m.tokens, total: 40_000, biggestSession: 9_000, parts: [{ name: 'Claude', tokens: 40_000, pct: 100 }], ...tokenAnalogies(40_000) }; }),
    'events only': (() => { const m = fixture(); return { year: 2026, sources: { luma: 'ok' }, luma: { ...m.luma, events: 1, hosted: 1 }, persona: { name: 'O Construtor', traits: [] } }; })(),
  };

  it.each(Object.keys(profiles))('%s: no zero counts, broken plurals or glitches', (name) => {
    const cut = buildScript(profiles[name], makeTheme(), { short: true });
    expect(cut.durationInFrames / cut.fps).toBeLessThanOrEqual(30);
    expect(cut.scenes.at(-1)!.stage.kind).toBe('party');
    for (const refs of ['geek', 'classic']) {
      const m = profiles[name];
      const text = themed(m, refs);
      expect(text).not.toMatch(/undefined|NaN|null|Infinity/);
      expect(text).not.toMatch(/\b1 (PRs|repos|crachás|reviews|contribuições|anos|dias|sagas|vazios|Bíblias)\b/);
      expect(text).not.toMatch(/(^|[^\d.,])0 (por dia útil|Odisseias|Bíblias|Guerra|páginas|livros|bilheterias|cm|m)\b/);
      for (const s of buildScript(m, makeTheme({ refs })).scenes as any[]) {
        for (const b of s.blocks) {
          if (b.t === 'count') expect(b.to, `${s.kicker}`).toBeGreaterThan(0);
          if (b.t === 'rows' || b.t === 'chips' || b.t === 'facts') expect((b.rows ?? b.items).length, `${s.kicker} ${b.t}`).toBeGreaterThan(0);
        }
      }
      for (const [k, v] of Object.entries(lines(m, makeTheme({ refs })))) if (v) expect((v as string).length, k).toBeLessThanOrEqual((LIMITS as any)[k.split('.')[1]] ?? 110);
    }
  });

  it('does not contradict the numbers', () => {
    const reviewer = themed(profiles.reviewer, 'geek');
    expect(reviewer).toContain('"to":900');
    expect(reviewer).not.toMatch(/sabático|civilizada|Coragem/);
    expect(themed(profiles['early bird'], 'geek')).not.toMatch(/Horário nobre|madrugadas/);
    expect(themed(profiles.demo, 'geek')).toContain('sabático');
  });
});

describe('partial tokens', () => {
  const build = (firstAt: string) => {
    const out = mkdtempSync(join(tmpdir(), 'wrapped-'));
    mkdirSync(join(out, 'data'));
    writeFileSync(join(out, 'data', 'claude.json'), JSON.stringify({
      source: 'claude', status: 'ok', models: [],
      tokens: { total: 5e8, input: 1, cacheRead: 1, cacheWrite: 1, output: 1, biggestSession: 1e7, coverage: { from: '2026-06-17T16:00:00.000Z' } },
      prompts: { total: 50, firstAt, activeDays: 5, projects: 1, hours: Array(24).fill(1), months: Array(12).fill(1), top: null },
    }));
    execFileSync(process.execPath, [join(__dirname, '..', 'core', 'build.mjs'), '--year=2026', `--out=${out}`]);
    return { m: JSON.parse(readFileSync(join(out, 'wrapped.json'), 'utf8')), html: readFileSync(join(out, 'index.html'), 'utf8') };
  };

  it('warns in the video and the stories when older transcripts are gone', () => {
    const { m, html } = build('2026-01-10T12:00:00.000Z');
    expect(m.tokens.claudePartialFrom).toBe('2026-06-17');
    expect(html).toContain('só desde 17/06');
    const scenes = buildScript(m, makeTheme()).scenes as any[];
    for (const k of ['Tokens', 'Claude', 'Seu resumo']) expect(JSON.stringify(scenes.find((s) => s.kicker === k)), k).toContain('desde 17/06');
  });

  it('stays quiet for someone who only started mid-year', () => {
    const { m, html } = build('2026-06-17T15:00:00.000Z');
    expect(m.tokens.claudePartialFrom).toBeNull();
    expect(html).not.toContain('desde 17/06');
  });
});

describe('default year', () => {
  it('wraps the year that just ended during January', () => {
    expect(defaultYear(new Date(2026, 11, 22))).toBe(2026);
    expect(defaultYear(new Date(2027, 0, 1))).toBe(2026);
    expect(defaultYear(new Date(2027, 0, 31))).toBe(2026);
    expect(defaultYear(new Date(2027, 1, 1))).toBe(2027);
  });
});
