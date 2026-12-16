import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { avatarFor } from '../core/avatar.mjs';
import { lines } from '../core/copy.mjs';
import { brief, compileStory, planId, validateAvatar } from '../core/story.mjs';
import { makeTheme } from '../core/theme.mjs';
import { buildScript } from '../video/prepare.mjs';

const theme = makeTheme({ refs: 'cinema' });
const metrics = {
  profile: 'jo', year: 2026, sources: { linkedin: 'ok' },
  linkedin: { newConnections: 1280, distinctCompanies: 47 },
};
const plan = {
  snapshot: brief(metrics, theme).snapshot,
  evidence: ['linkedin.distinctCompanies'],
  angle: 'O tamanho do elenco', hook: 'Quantos cenários?',
  payoff: 'Empresas diferentes nas conexões', engagement: 'Relembrar um encontro',
};
const copy = {
  'intro.h1': 'Em quantos cenários caberia o seu elenco?',
  'intro.sub': 'Os créditos ficaram longos.',
  'linkedin.h1': 'A lista começa com suas novas conexões.',
  'turn.h1': 'São {linkedin.distinctCompanies} empresas nas {linkedin.newConnections} conexões.',
  'archetype.pre': 'Seu papel nessa história…',
  'summary.sub': 'Esse elenco já pode pedir uma continuação.',
  'share.pre': 'Compartilhe com a sua dupla.',
};
const avatar = {
  kind: 'compass', badge: 'shield', color: '#7e43D0',
  emblem: ['.##.##.', '#..#..#', '#..#..#', '.#####.', '####.##', '####.##', '.###...'],
};
const story = { plan, planId: planId(metrics, theme, plan), copy, avatar };

describe('editorial brief', () => {
  it('restricts the model input to approved aggregates and source coverage', () => {
    const fixture = JSON.parse(readFileSync(join(__dirname, '../examples/demo.json'), 'utf8'));
    fixture.profile = fixture.github.login = fixture.github.topRepos[0].name = 'private-identifier';
    fixture.ai.topPrompt.text = fixture.tokens.leader.name = fixture.luma.list[0].name = 'private-content';
    fixture.sources.activity = 'ok';
    fixture.activity = [{ service: 'Linear', label: 'tarefas', coverage: 'partial', count: 19, raw: 'private-message' }];
    const input = brief(fixture, theme);
    expect(JSON.stringify(input)).not.toMatch(/private-|T17:58/);
    expect(input.facts).toMatchObject({ 'ai.topPromptCount': 12, 'ai.peakHourCount': 275, 'github.hugeLines': 80000, 'github.maio': 220, 'activity.0': 19 });
    expect(input.water).toEqual({ unit: 'monster', full: 1, percent: 36 });
    expect(input.coverage.cursor.from).toBe('2026-11-04');
    expect(input.activity[0].coverage).toBe('partial');
    expect(input.slots['linkedin.h1']).toBeUndefined();
  });

  it('omits placeholders and time series for unavailable tools', () => {
    const cursor = {
      year: 2026, sources: { cursor: 'ok', codex: 'missing' },
      ai: { cursorLines: 7, prompts: 0, codexThreads: 0, claudeDays: 0, hours: Array(24).fill(0) },
    };
    const input = brief(cursor, theme);
    expect(input.facts).toEqual({ 'ai.cursorLines': 7 });
    expect(input.water).toBeUndefined();
    expect(input.hours).toBeUndefined();
    expect(input.slots['prompts.sub']).toBeUndefined();
    expect(() => brief({ ...metrics, sources: { linkedin: 'missing' } }, theme)).toThrow(/Fonte/);
  });

  it('does not force a single pop reference into the annual opening', () => {
    const github = { contributions: 4, months: [4, ...Array(11).fill(0)], peakMonth: 0 };
    const m = { ...metrics, github, sources: { github: 'ok', linkedin: 'ok' } };
    const text = lines(m, makeTheme({ refs: 'geek' }));
    expect(text['intro.h1']).not.toMatch(/Stranger Things/);
    expect(text['intro.sub']).toMatch(/contribuições|conexões/);
  });
});

describe('model-authored avatar and badge', () => {
  it('assigns the same class object in the brief and direct CLI', () => {
    for (const [profile, kind] of [
      [{ sources: { claude: 'ok' }, ai: { nightPct: 30, prompts: 10 } }, 'moon'],
      [{ sources: { luma: 'ok' }, luma: { events: 2, hosted: 1 } }, 'lyre'],
      [{ sources: { github: 'ok' }, github: { contributions: 9 } }, 'shield'],
      [{ sources: { activity: 'ok' }, activity: [{ service: 'Linear', count: 8, label: 'tarefas' }] }, 'compass'],
      [{ sources: { cursor: 'ok' }, ai: { cursorLines: 12 } }, 'prism'],
      [{ sources: { linkedin: 'ok' }, linkedin: { posts: 3 } }, 'quill'],
    ]) {
      const input = { ...profile, year: 2026 };
      const { avatarSuggestion, persona } = brief(input, theme);
      expect(Object.keys(persona).sort()).toEqual(['name', 'skill', 'traits']);
      expect(avatarSuggestion.kind).toBe(kind);
      expect(avatarFor(input, theme)).toMatchObject(avatarSuggestion);
    }
  });

  it('varies frame suggestions without changing the class object or overriding client art', () => {
    const frames = Array.from({ length: 128 }, (_, i) => {
      const input = { ...metrics, profile: 'profile-' + i };
      const hint = brief(input, theme).avatarSuggestion;
      expect(hint.kind).toBe('compass');
      expect(hint).toEqual(brief(input, theme).avatarSuggestion);
      expect(() => validateAvatar(hint)).toThrow(/avatar/);
      return hint.badge;
    });
    expect(new Set(frames).size).toBe(4);
    expect(buildScript(metrics, { ...theme, story }).scenes.at(-1).blocks[0].avatar).toEqual(avatar);
  });

  it('rejects another class object even if it is a valid kind', () => {
    const wrong = { ...avatar, kind: 'lyre' };
    expect(() => compileStory(metrics, theme, { ...story, avatar: wrong })).toThrow(/compass/);
    expect(() => avatarFor(metrics, { ...theme, avatar: wrong })).toThrow(/compass/);
  });

  it('accepts all supported shapes and preserves the original pixel drawing', () => {
    for (const kind of ['moon', 'lyre', 'shield', 'compass', 'prism', 'quill']) {
      for (const badge of ['hex', 'star', 'shield', 'round']) {
        const custom = { ...avatar, kind, badge };
        expect(validateAvatar(custom)).toEqual(custom);
      }
    }
  });

  it('rejects missing, unknown and unsafe avatar fields when compiling the story', () => {
    for (const invalid of [
      null, undefined, {}, [], { ...avatar, url: 'https://example.com' },
      { ...avatar, kind: 'dragon' }, { ...avatar, badge: 'square' },
      { ...avatar, color: '#ABC' }, { ...avatar, color: '#12aaFF00' },
      { ...avatar, color: ['#123456'] }, { ...avatar, color: '#123456" onclick="alert()' },
    ]) expect(() => compileStory(metrics, theme, { ...story, avatar: invalid })).toThrow(/avatar/);
  });

  it('requires a non-uniform seven-by-seven grid of literal pixels', () => {
    const rest = avatar.emblem.slice(1);
    for (const emblem of [
      undefined, null, avatar.emblem.join(''), rest, [...avatar.emblem, '.......'],
      ['.#....', ...rest], ['.#......', ...rest], ['<svg />', ...rest],
      ['.#....\n', ...rest], [null, ...rest], [['#.#.#.#'], ...rest],
      Array(7).fill('.......'), Array(7).fill('#######'), Array(7),
    ]) expect(() => validateAvatar({ ...avatar, emblem })).toThrow(/emblem/);
  });
});

describe('model-authored story', () => {
  it('keeps editorial notes out of the timeline and uses every approved line in order', () => {
    const result = compileStory(metrics, theme, story);
    expect(result['turn.h1']).toBe('São 47 empresas nas 1.280 conexões.');
    const script = buildScript(metrics, { ...theme, story });
    const text = script.scenes.flatMap(s => s.blocks.map(b => b.text)).filter(Boolean);
    expect(text.filter(t => Object.values(result).includes(t))).toEqual(Object.values(result));
    expect(JSON.stringify(script)).not.toContain(plan.angle);
    expect(script.scenes.at(-1).blocks[0].name).toBe(brief(metrics, theme).persona.name);
    expect(script.scenes.at(-1).blocks[0].avatar).toEqual(avatar);
    expect(() => buildScript(metrics, { ...theme, story: { plan } })).toThrow(/pendente/);
  });

  it('binds the plan to the facts, profile, year and editorial choices', () => {
    for (const other of [
      { ...metrics, year: 2025 }, { ...metrics, profile: 'outro' },
      { ...metrics, linkedin: { ...metrics.linkedin, newConnections: 99 } },
    ]) expect(() => compileStory(other, theme, story)).toThrow(/incompatíveis/);
    for (const other of [{ ...theme, variant: 'bis' }, { ...theme, refs: 'music' }])
      expect(() => compileStory(metrics, other, story)).toThrow(/incompatíveis/);
    for (const patch of [{ evidence: ['github.reviews'] }, { evidence: [] }, { hook: ' ' }, { raw: 'private' }])
      expect(() => planId(metrics, theme, { ...plan, ...patch })).toThrow();
    expect(() => compileStory(metrics, theme, { ...story, plan: { ...plan, angle: 'Outra história' } })).toThrow(/outro plano/);
  });

  it('cuts optional subtitles without falling back to filler or dropping the ending', () => {
    const cut = { ...story, copy: { ...copy, 'intro.sub': null } };
    expect(brief(metrics, theme).optionalSubtitles).toEqual(['intro.sub']);
    expect(compileStory(metrics, theme, cut)).not.toHaveProperty(['intro.sub']);
    const script = buildScript(metrics, { ...theme, story: cut });
    expect(script.scenes[0].blocks.some(b => b.t === 'sub')).toBe(false);
    for (const patch of [{ 'intro.sub': undefined }, { 'summary.sub': null }, { 'share.pre': null }]) {
      expect(() => compileStory(metrics, theme, { ...story, copy: { ...copy, ...patch } })).toThrow(/ausente/);
    }
  });

  it('accepts a complete story without asking any questions', () => {
    const statements = { ...copy, 'intro.h1': 'Seu elenco ficou maior que o cenário.' };
    const result = compileStory(metrics, theme, { ...story, copy: statements });
    expect(Object.values(result).join(' ')).not.toContain('?');
  });

  it('rejects unsupported, repeated, ungrounded and overflowing copy after interpolation', () => {
    for (const patch of [
      { 'github.h1': 'Uma cena inexistente.' }, { 'share.pre': '' }, { 'intro.h1': 'Duas\nlinhas' },
      { 'turn.h1': 'Sem assinatura.' }, { 'turn.h1': 'Só {linkedin.newConnections}.' },
      { 'intro.sub': 'Número inventado 42.' }, { 'intro.sub': 'Número inventado ４２.' },
      { 'intro.sub': 'Dado inexistente {github.prs}.' }, { 'intro.sub': 'Veja {{linkedin.newConnections}}.' },
      { 'intro.sub': 'a'.repeat(106) + '{linkedin.newConnections}' },
      { 'intro.sub': 'COMPARTILHE COM A SUA DUPLA!' },
    ]) expect(() => compileStory(metrics, theme, { ...story, copy: { ...copy, ...patch } })).toThrow();
  });

  it('uses separate CLI stages and preserves approved copy after invalid edits and palette changes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cw-story-'));
    const run = (...args: string[]) => execFileSync(process.execPath,
      [join(__dirname, '../bin/wrapped.mjs'), ...args, '--out=.'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
    try {
      writeFileSync(join(dir, 'wrapped.json'), JSON.stringify({ ...metrics, profile: undefined }));
      run('theme', '--refs=cinema');
      const { snapshot, avatarSuggestion } = JSON.parse(run('story'));
      expect(avatarSuggestion.kind).toBe(avatar.kind);
      writeFileSync(join(dir, 'plano.json'), JSON.stringify({ ...plan, snapshot }));
      expect(() => run('story', '--apply=texto.json')).toThrow(/plan/);
      expect(() => run('story', '--plan=')).toThrow(/arquivo/);
      writeFileSync(join(dir, 'broken.json'), 'private-content');
      expect(() => run('story', '--plan=broken.json')).toThrow(/JSON inválido/);
      const { planId } = JSON.parse(run('story', '--plan=plano.json'));
      writeFileSync(join(dir, 'texto.json'), JSON.stringify({ planId, copy }));
      expect(() => run('story', '--apply=texto.json')).toThrow(/avatar/);
      const extra = { ...copy, 'summary.sub': 'Mais uma pergunta?' };
      writeFileSync(join(dir, 'texto.json'), JSON.stringify({ planId, copy: extra, avatar }));
      expect(() => run('story', '--apply=texto.json')).toThrow(/uma pergunta/);
      writeFileSync(join(dir, 'texto.json'), JSON.stringify({ planId, copy, avatar }));
      expect(JSON.parse(run('story', '--apply=texto.json'))).toEqual(compileStory(metrics, theme, story));
      run('theme', '--soundtrack=samba-rock');
      run('theme', '--preset=oceano');
      expect(JSON.parse(run('story'))).toMatchObject({ soundtrack: 'samba-rock', snapshot });
      expect(JSON.parse(readFileSync(join(dir, 'theme.json'), 'utf8')).story.avatar).toEqual(avatar);
      const approved = run('copy', '--show');
      writeFileSync(join(dir, 'texto.json'), JSON.stringify({ planId, copy: {}, avatar }));
      expect(() => run('story', '--apply=texto.json')).toThrow(/ausente/);
      expect(() => run('copy', '--set=intro.h1=test')).toThrow(/--apply/);
      expect(run('copy', '--show')).toBe(approved);
      expect(approved).toContain(copy['intro.h1']);
      expect(() => run('insights', '--year=2024')).toThrow(/incompatível/);
      run('story', '--clear');
      expect(run('copy', '--show')).not.toContain(copy['intro.h1']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 15_000);
});
