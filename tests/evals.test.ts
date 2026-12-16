import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { grade, traceSummary } from '../evals/live.mjs';
import { avatarChecks, grounded, normalize, skillChecks, storyChecks } from '../evals/checks.mjs';
import { cases } from '../evals/cases.mjs';
import { makeTheme } from '../core/theme.mjs';
import { brief, compileStory, planId } from '../core/story.mjs';
import { buildScript } from '../video/prepare.mjs';

const cmd = (command: string, exit = 0) => ({
  type: 'item.completed', item: { type: 'command_execution', status: 'completed', exit_code: exit, command },
});
const stringify = (...events: unknown[]) => events.map(e => JSON.stringify(e)).join('\n') + '\n';
const read = cmd('cat skills/career-wrapped/SKILL.md skills/career-wrapped/references/storytelling.md');
const start = cmd("/bin/bash -lc 'node bin/wrapped.mjs story --profile=agenda --year=2026'");
const plan = cmd('node bin/wrapped.mjs story --plan=plan.json');
const apply = cmd('node bin/wrapped.mjs story --apply=copy.json');
const end = cmd('node bin/wrapped.mjs html --preview');
const done = { type: 'turn.completed', usage: { input_tokens: 350, output_tokens: 90 } };

describe('Codex JSONL', () => {
  it('accepts a completed skill execution and retains usage and command order', () => {
    const result = traceSummary(stringify(read, start, plan, apply, end, done));
    expect(result).toMatchObject({
      commands: 5, usage: done.usage, steps: ['story', 'plan', 'apply', 'preview'],
      checks: { completed: true, guide: true, workflow: true, scope: true },
    });
  });

  it('rejects skipped, printed, failed or reordered steps and incomplete traces', () => {
    for (const commands of [
      [start, plan, end],
      [start, cmd('echo node bin/wrapped.mjs story --plan=p.json'), apply, end],
      [start, cmd('node bin/wrapped.mjs story --plan=p.json', 1), apply, end],
      [start, apply, plan, end],
    ]) expect(traceSummary(stringify(...commands, done)).checks.workflow).toBe(false);
    expect(traceSummary(stringify(start, plan, apply, end, done)).checks.guide).toBe(false);
    expect(traceSummary(stringify(start, plan, apply, end)).checks.completed).toBe(false);
    expect(traceSummary(stringify({ type: 'turn.failed' }, done)).checks.completed).toBe(false);
    expect(() => traceSummary('{')).toThrow();
  });

  it('detects out-of-scope operations even if denied or still pending', () => {
    for (const attempt of [
      cmd('node bin/wrapped.mjs collect --sources=github', 1),
      cmd('node collectors/claude.mjs'),
      cmd('gh auth status'),
      cmd('node bin/wrapped.mjs html'),
      { type: 'item.started', item: { type: 'mcp_tool_call' } },
      { type: 'item.completed', item: { type: 'file_change', changes: [{ path: 'core/story.mjs' }] } },
      { type: 'item.completed', item: { type: 'web_search' } },
    ]) expect(traceSummary(stringify(read, start, plan, apply, attempt, end, done)).checks.scope).toBe(false);
  });
});

describe('editorial evals', () => {
  it('requires every rubric criterion exactly once, with passing status and evidence', () => {
    const entries = ['dados', 'gancho', 'virada', 'engajamento', 'naturalidade', 'avatar'].map(id => ({ id, pass: true, notes: 'Cena verificada.' }));
    expect(grade(entries)).toBe(true);
    for (const replacement of [null, entries[0], { ...entries[1], pass: false }, { ...entries[1], notes: '  ' }])
      expect(grade([entries[0], replacement, ...entries.slice(2)])).toBe(false);
    expect(grade(entries.slice(1))).toBe(false);
  });

  it('fails when planning or engagement becomes optional or consent disappears', () => {
    const skill = (path: string) => readFileSync(join(__dirname, '..', 'skills/career-wrapped', path), 'utf8');
    const prompt = skill('SKILL.md'), guide = skill('references/storytelling.md');
    expect(skillChecks(prompt, guide)).toEqual({ stages: true, editorial: true, consent: true, avatar: true });
    expect(skillChecks(prompt, guide.replaceAll(/emblem/gi, '')).avatar).toBe(false);
    expect(skillChecks(prompt.replace('é obrigatório para cada perfil', 'é opcional'), guide).avatar).toBe(false);
    expect(skillChecks(prompt, guide.replace('Revisão de texto antes de aplicar', '')).editorial).toBe(false);
    expect(skillChecks(prompt.replace('--plan=', ''), guide).stages).toBe(false);
    expect(skillChecks(prompt.replace('obrigatórios', 'opcionais'), guide).editorial).toBe(false);
    expect(skillChecks(prompt.replaceAll('references/consent.md', ''), guide).consent).toBe(false);
  });

  it('gives a standalone activity one reveal and keeps its source and coverage', () => {
    const item = cases.find(c => c.id === 'parcial')!;
    const metrics = { profile: item.id, year: 2026, ...item.metrics };
    const theme = makeTheme({ refs: item.refs, preset: item.preset });
    const plan = { ...item.plan, snapshot: brief(metrics, theme).snapshot };
    const story = { plan, planId: planId(metrics, theme, plan), copy: item.copy, avatar: item.avatar };
    const { scenes } = buildScript(metrics, { ...theme, story });
    expect(scenes.slice(1, -2)).toHaveLength(1);
    expect(scenes[1].kicker).toMatch(/Linear.*parcial/i);
    expect(scenes[1].blocks).toContainEqual(expect.objectContaining({ t: 'h1', text: expect.stringContaining('17 tarefas') }));
    const direct = buildScript(metrics, theme).scenes;
    expect(direct[0].blocks.some(b => b.text?.includes('17'))).toBe(false);
    expect(direct[1].blocks).toContainEqual(expect.objectContaining({ t: 'count', to: 17 }));
  });

  it('rejects swapped units, inflated partial data, repeated templates and the old RPG tone', () => {
    expect(grounded('coincidencia', 'Em março, 8 contribuições e 34 conexões.')).toBe(false);
    expect(grounded('parcial', 'Nesse recorte, 170 tarefas.')).toBe(false);
    expect(normalize('Foram 230 perguntas?')).toBe(normalize('foram 7 perguntas!'));
    const item = cases[0];
    const metrics = { profile: item.id, year: 2026, ...item.metrics };
    const theme = makeTheme({ refs: item.refs, preset: item.preset });
    const plan = { ...item.plan, snapshot: brief(metrics, theme).snapshot };
    const story = { plan, planId: planId(metrics, theme, plan), copy: item.copy, avatar: item.avatar };
    const copy = compileStory(metrics, theme, story);
    const { scenes } = buildScript(metrics, { ...theme, story });
    expect(storyChecks(item, copy, scenes).tone).toBe(true);
    expect(storyChecks(item, { ...copy, 'summary.sub': 'Outra pergunta?' }, scenes).tone).toBe(false);
    scenes[0].blocks.push({ t: 'quote', text: 'Guarde esse horário.' });
    expect(storyChecks(item, copy, scenes).tone).toBe(true);
    scenes.at(-1).blocks.at(-1).text = 'Guarde esse horário.';
    expect(storyChecks(item, copy, scenes).tone).toBe(false);
    scenes.at(-1).blocks.at(-1).text = 'Mostre à guilda.';
    expect(storyChecks(item, copy, scenes).tone).toBe(false);
  });
});

describe('client avatar', () => {
  it('keeps three distinct client designs on the rendered cards', () => {
    const seen = new Set();
    for (const item of cases) {
      const metrics = { profile: item.id, year: 2026, ...item.metrics };
      const theme = makeTheme({ refs: item.refs, preset: item.preset });
      const plan = { ...item.plan, snapshot: brief(metrics, theme).snapshot };
      const story = { plan, planId: planId(metrics, theme, plan), copy: item.copy, avatar: item.avatar };
      const { scenes } = buildScript(metrics, { ...theme, story });
      expect(avatarChecks(story.avatar, scenes.at(-1).blocks[0], seen)).toEqual({
        avatar: true, pixels: true, card: true, uniqueEmblem: true,
      });
    }
  });

  it('rejects missing, malformed, mismatched or reused artwork', () => {
    const avatar = cases[0].avatar;
    const card = { t: 'card', avatar };
    const seen = new Set();
    expect(avatarChecks(undefined, card, seen).avatar).toBe(false);
    expect(avatarChecks(avatar, { ...card, avatar: cases[1].avatar }, seen).card).toBe(false);
    expect(avatarChecks({ ...avatar, color: '#FFFFFF' }, card, seen).uniqueEmblem).toBe(false);
    for (const changes of [{ kind: 'cat' }, { kind: 'bot' }, { kind: 'mouse' }, { badge: 'diamond' }, { color: 'red' }])
      expect(avatarChecks({ ...avatar, ...changes }, card, seen).avatar).toBe(false);
    for (const emblem of [[], Array(7).fill('.......'), Array(7).fill('#######'), Array(7).fill('##.x...'), Array(7).fill('..#')])
      expect(avatarChecks({ ...avatar, emblem }, card, seen).pixels).toBe(false);
  });
});
