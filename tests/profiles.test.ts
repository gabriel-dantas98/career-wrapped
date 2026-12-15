import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { character } from '../core/classes.mjs';
import { insights } from '../core/insights.mjs';
import { buildScript } from '../video/prepare.mjs';
import { formats, target } from '../video/formats.mjs';
import { makeTheme } from '../core/theme.mjs';

// Check both representations of the personal data, excluding the static player runtime.
function storyContent(dir: string) {
  const html = readFileSync(join(dir, 'preview.html'), 'utf8');
  const transcript = html.split('<details id="transcript">')[1].split('<script type="application/json"')[0];
  const payload = html.split('id="story">')[1].split('</script>')[0];
  expect(payload.includes('<')).toBe(false);
  return transcript + JSON.stringify(JSON.parse(payload));
}

function sandbox() {
  const out = mkdtempSync(join(tmpdir(), 'cw-'));
  const run = (cmd: string, ...args: string[]) => execFileSync(process.execPath,
    [join(__dirname, '../bin/wrapped.mjs'), cmd, '--year=2025', '--out=' + out, ...args], { stdio: 'pipe' });
  const dir = (name: string) => join(out, 'profiles', name, '2025');
  const read = (name: string) => JSON.parse(readFileSync(join(dir(name), 'wrapped.json'), 'utf8'));
  return { out, run, dir, read };
}

describe('isolated annual profiles', () => {
  it('collects two independent calendars, escapes HTML and rejects stale data', () => {
    const { out, run, dir, read } = sandbox();
    for (const name of ['ana', 'bia']) {
      const file = join(out, name + '.ics');
      writeFileSync(file, `BEGIN:VEVENT\nDTSTART:20250120\nSUMMARY:<script>${name}</script>\nEND:VEVENT\nBEGIN:VEVENT\nDTSTART:20240101\nSUMMARY:wrong-year\nEND:VEVENT`);
      const args = ['--profile=' + name, '--sources=luma', '--luma-ics=' + file];
      run('collect', ...args);
      expect(read(name).luma.events).toBe(1);
      const html = storyContent(dir(name));
      expect(html).toContain('&lt;script&gt;' + name);
      expect(html).toContain('<script>' + name + '</script>');
      expect(html).not.toContain('wrong-year');
      expect(html).not.toContain('PRs');
      expect(() => run('collect', ...args)).toThrow();
      expect(() => run('demo', '--profile=' + name)).toThrow();
    }
    expect(JSON.stringify(read('bia'))).not.toContain('>ana<');
    expect(() => run('collect', '--profile=../ana')).toThrow();
    expect(() => run('collect', '--profile=test', '--sources=codex')).toThrow();
  });

  it('never falls back to demo data when the only source is missing', () => {
    const { out, run, dir } = sandbox();
    expect(() => run('collect', '--profile=empty', '--sources=luma', '--luma-ics=' + join(out, 'missing.ics'))).toThrow();
    expect(existsSync(join(dir('empty'), 'wrapped.json'))).toBe(false);
  });

  it('uses prompt timestamps, not thread creation times, and preserves small totals', () => {
    const { out, run, read, dir } = sandbox();
    const db = new DatabaseSync(join(out, 'state_10.sqlite'));
    db.exec('CREATE TABLE threads(created_at INTEGER,tokens_used INTEGER,model TEXT,cwd TEXT,source TEXT)');
    db.prepare('INSERT INTO threads VALUES(?,42,NULL,NULL,NULL)').run(new Date(2025, 1, 1, 9).getTime()/1000);
    db.close();
    writeFileSync(join(out, 'history.jsonl'), JSON.stringify({ ts: new Date(2025, 1, 1, 23).getTime()/1000, text: 'Example' }));
    run('collect', '--profile=codex', '--sources=codex', '--codex-dir=' + out);
    expect(read('codex').ai.peakHour).toBe(23);
    expect(read('codex').ai.nightPct).toBe(100);
    const html = storyContent(dir('codex'));
    expect(html).toContain('42 <small>tokens');
    expect(html).not.toMatch(/42 mi|undefined|NaN/);
  });

  it('does not infer prompts or midnight activity from Cursor', () => {
    const { out, run, dir } = sandbox();
    const data = join(dir('cursor'), 'data');
    mkdirSync(data, { recursive: true });
    const source = { year: 2025, profile: 'cursor', source: 'cursor', status: 'ok', aiLines: 714 };
    const build = () => execFileSync(process.execPath, [join(__dirname, '../core/build.mjs'), '--year=2025', '--profile=cursor', '--out=' + out], { stdio: 'pipe' });
    for (const invalid of [{ year: 2024 }, { profile: 'other' }, { source: 'github' }]) {
      writeFileSync(join(data, 'cursor.json'), JSON.stringify({ ...source, ...invalid }));
      expect(build).toThrow();
    }
    writeFileSync(join(data, 'cursor.json'), JSON.stringify(source));
    build();
    run('html', '--profile=cursor', '--preview');
    const html = storyContent(dir('cursor'));
    expect(html).toContain('714');
    expect(html).not.toMatch(/Pico às|<h1>Prompts|undefined|NaN/);
  });
});

describe('cross-source observations', () => {
  const counts = (...values: number[]) => ({ status: 'ok', months: [...values, ...Array(12 - values.length).fill(0)] });
  it('reports shared peaks and contrasting months with evidence', () => {
    const github = counts(8, 4, 2);
    expect(insights({ github, luma: counts(5, 3, 1) })[0]).toMatchObject({ month: 1, values: [8, 5] });
    expect(insights({ github, luma: counts(2, 3, 5) })[0]).toMatchObject({ month: 1, otherMonth: 3, otherValues: [2, 5] });
  });
  it('rejects ties, sparse data, and a missing source', () => {
    const github = counts(8, 4, 2);
    for (const luma of [counts(2,2,2), counts(3), { status: 'missing' }]) expect(insights({ github, luma })).toEqual([]);
  });
});

it('preserves 84s on fast, adds a bar per scene and keeps export names distinct', () => {
  const demo = JSON.parse(readFileSync(join(__dirname, '../examples/demo.json'), 'utf8'));
  const fast = buildScript(demo, makeTheme(), 'fast');
  const relaxed = buildScript(demo);
  expect(fast.durationInFrames).toBe(84 * 30);
  expect(relaxed.durationInFrames).toBe(112 * 30);
  expect(formats('both').map(target).map(t => t.suffix)).toEqual(['', '-horizontal']);
  expect(() => formats('bad')).toThrow();
  expect(() => buildScript(demo, makeTheme(), 'bad')).toThrow();
});

it('applies five distinct packs to the same profile in any year', () => {
  const demo = JSON.parse(readFileSync(join(__dirname, '../examples/demo.json'), 'utf8'));
  demo.year = 2024;
  const scripts = ['music','nerd','cinema','culture','comic'].map(refs => buildScript(demo, makeTheme({ refs })));
  expect(new Set(scripts.map(s => s.scenes[0].blocks[2].text)).size).toBe(5);
  for (const script of scripts) expect(JSON.stringify(script)).not.toMatch(/undefined|NaN|\{month\}|\{night\}/);
});

describe('story selection', () => {
  it('uses only available sources and distinguishes different people with similar activity', async () => {
    const { narrative } = await import('../core/narratives.mjs');
    const versions = new Set();
    for (let i = 0; i < 100; i++) {
      const m = { year: 2025, profile: 'profile-' + i, luma: { events: 6, activeMonths: 3, firstMonth: 2 } };
      const story = narrative(m);
      expect(story).toEqual(narrative(m));
      expect(story?.detail).toContain('6 eventos no calendário');
      expect(story?.extra?.text).toMatch(/março|2 eventos por mês/);
      expect(JSON.stringify(story)).not.toMatch(/GitHub|PRs|Codex|LinkedIn|palco/);
      const script = buildScript({ ...m, sources: { luma: 'ok' }, luma: { ...m.luma, hosted: 0, list: [] },
        persona: { name: 'Título antigo', traits: [] } }, makeTheme({ refs: 'music' }));
      expect(script.scenes.at(-1).blocks[0].name).toBe('Patrulheiro de Eventos');
      versions.add(script.scenes.flatMap(s => s.blocks.map(b => b.text)).filter(Boolean).join(' '));
    }
    console.log('Distinct text combinations across 100 similar profiles:', versions.size);
    expect(versions.size).toBeGreaterThan(80);
    expect(narrative({ year: 2025 })).toBeNull();
  });
  it('selects a different storyline when only LinkedIn is available', async () => {
    const { narrative } = await import('../core/narratives.mjs');
    const m = { year: 2025, linkedin: { newConnections: 113, distinctCompanies: 48 } };
    expect(narrative(m)?.detail).toContain('113 conexões');
    expect(narrative(m)?.extra?.text).toContain('48 empresas');
  });
});

describe('approved local activity summaries', () => {
  const metric = { service: 'Linear', channel: 'mcp', label: 'issues concluídas', coverage: 'partial', count: 38 };
  it('imports aggregates only, preserving coverage without copying extra fields', () => {
    const { out, run, read, dir } = sandbox();
    const file = join(out, 'activity.json');
    writeFileSync(file, JSON.stringify({ profile: 'ana', year: 2025, metrics: [{ ...metric, raw: 'private message' }] }));
    run('collect', '--profile=ana', '--sources=activity', '--activity-file=' + file);
    expect(read('ana').activity).toEqual([metric]);
    const html = storyContent(dir('ana'));
    expect(html).toContain('Cobertura parcial');
    expect(html).toContain('issues concluídas');
    expect(html).not.toMatch(/private message|NaN|undefined/);
  });
  it('rejects mismatched identities, duplicates and negative totals', () => {
    for (const invalid of [{ profile: 'bia' }, { year: 2020 }, { metrics: [metric, metric] }, { metrics: [{ ...metric, count: -1 }] }]) {
      const { out, run } = sandbox();
      const file = join(out, 'activity.json');
      writeFileSync(file, JSON.stringify({ profile: 'ana', year: 2025, metrics: [metric], ...invalid }));
      expect(() => run('collect', '--profile=ana', '--sources=activity', '--activity-file=' + file)).toThrow();
    }
  });
});

describe('RPG reveal', () => {
  it('selects a class with evidence from the available profile', () => {
    const cases = [
      [{ ai: { nightPct: 30, prompts: 100 } }, 'Mago da Madrugada', '30%'],
      [{ ai: { nightPct: 29, prompts: 100 } }, 'Druida dos Prompts', '100 prompts'],
      [{ github: { reviews: 20, prs: 9 } }, 'Paladino do Review', '20 reviews'],
      [{ luma: { events: 8, hosted: 2 } }, 'Bardo das Guildas', '2 de 8'],
      [{ linkedin: { posts: 14 } }, 'Cronista da Guilda', '14 publicações'],
      [{ activity: [{ service: 'Linear', count: 13, label: 'tarefas', coverage: 'partial' }] }, 'Explorador de Missões', '13 tarefas (parcial)'],
    ];
    for (const [profile, name, proof] of cases) {
      const result = character(profile);
      expect(result.name).toBe(name);
      expect(result.traits[0]).toContain(proof);
      expect(result.skill).toBeTruthy();
    }
  });

  it('embeds the exact timed composition and ends with the same class and a share invitation', () => {
    const { run, out } = sandbox();
    run('demo', '--year=2026');
    run('prepare', '--year=2026', '--pace=fast');
    const html = readFileSync(join(out, 'preview.html'), 'utf8');
    const data = JSON.parse(html.split('id="story">')[1].split('</script>')[0]);
    expect(data).toEqual(JSON.parse(readFileSync(join(out, 'video/props.json'), 'utf8')));
    expect(data.durationInFrames).toBe(84 * 30);
    expect(data.scenes.at(-2).blocks[2].text).toBe(data.scenes.at(-1).blocks[0].name);
    expect(data.scenes.at(-1).blocks.at(-1).text).toContain('Compartilhe');
    expect(html.includes('id="synth"')).toBe(true);
    expect(html.includes('<script src=')).toBe(false);
  });
});
