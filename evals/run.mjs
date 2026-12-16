// Run fixtures against the real CLI in clean workspaces. Live mode also runs the
// skill through Codex and a separate read-only, schema-constrained rubric.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { soundtracks } from '../core/soundtracks.mjs';
import { makeTheme } from '../core/theme.mjs';
import { compileStory } from '../core/story.mjs';
import { buildScript } from '../video/prepare.mjs';
import { cases } from './cases.mjs';
import { runSkill, judge } from './live.mjs';
import { avatarChecks, normalize, skillChecks, storyChecks, tone } from './checks.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const live = process.argv.includes('--live');
const filter = process.argv.find(a => a.startsWith('--case='))?.slice(7);
const suite = cases.filter(c => !filter || c.id === filter);
if (!suite.length) throw new Error('Caso desconhecido.');
const base = join(root, '.wrapped', 'evals');
mkdirSync(base, { recursive: true });
const out = mkdtempSync(join(base, live ? 'live-' : 'offline-'));
const write = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const read = path => readFileSync(path, 'utf8');
const report = [];
const hooks = new Set(), endings = new Set(), emblems = new Set();
console.log(out);
const skillDir = join(root, 'skills/career-wrapped');
const contract = skillChecks(read(join(skillDir, 'SKILL.md')), read(join(skillDir, 'references/storytelling.md')));
for (const [name, ok] of Object.entries(contract)) {
  if (ok) continue;
  console.error('✗ skill ' + name);
  process.exitCode = 1;
}

for (const item of suite) {
  const work = mkdtempSync(join(tmpdir(), 'cw-eval-'));
  const dest = join(out, item.id);
  const dir = join(work, '.wrapped', 'profiles', item.id, '2026');
  const row = { id: item.id, checks: {} };
  report.push(row);
  console.log('▶ ' + item.id);
  try {
    mkdirSync(dest);
    mkdirSync(dir, { recursive: true });
    const metrics = { profile: item.id, year: 2026, ...item.metrics };
    const theme = makeTheme({ refs: item.refs, preset: item.preset, soundtrack: item.soundtrack });
    write(join(dir, 'wrapped.json'), metrics);
    // Start on auto so an explicit preference must survive the actual theme command.
    write(join(dir, 'theme.json'), { ...theme, soundtrack: 'auto' });
    const cli = (...args) => execFileSync(process.execPath, [join(root, 'bin/wrapped.mjs'), ...args,
      '--profile=' + item.id, '--year=2026'], { cwd: work, encoding: 'utf8', stdio: 'pipe' });
    if (!live && item.soundtrack) cli('theme', '--soundtrack=' + item.soundtrack);
    const input = JSON.parse(cli('story'));
    write(join(dest, 'input.json'), input);
    if (live) {
      for (const name of ['bin', 'core', 'video', 'refs', 'skills/career-wrapped', 'package.json'])
        cpSync(join(root, name), join(work, name), { recursive: true });
      mkdirSync(join(work, '.agents'));
      symlinkSync('../skills', join(work, '.agents', 'skills'));
      symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'));
      Object.assign(row, runSkill(work, dest, item, theme.colors));
    } else {
      const plan = join(dir, 'plan.json'), text = join(dir, 'text.json');
      write(plan, { ...item.plan, snapshot: input.snapshot });
      const { planId } = JSON.parse(cli('story', '--plan=' + plan));
      write(text, { planId, copy: item.copy, avatar: item.avatar });
      cli('story', '--apply=' + text);
      cli('html', '--preview');
    }
    const saved = JSON.parse(read(join(dir, 'theme.json')));
    const copy = compileStory(metrics, theme, saved.story);
    const html = read(join(dir, 'preview.html'));
    const script = JSON.parse(html.split('id="story">')[1].split('</script>')[0]);
    const scenes = script.scenes;
    const hook = normalize(copy['intro.h1']), ending = normalize(copy['summary.sub']);
    const avatar = saved.story.avatar;
    // The judge needs the on-screen labels and counts to spot redundant copy.
    const screen = scenes.map(({ kicker, blocks }) => ({
      kicker, blocks: blocks.filter(b => !['art', 'orb'].includes(b.t)),
    }));
    const data = { request: item.prompt, input, copy, avatar, screen };
    write(join(dest, 'result.json'), data);
    const captions = { intro: 'Career Wrapped', repos: 'Repos novos', prompts: 'Prompts',
      quote: 'Seu prompt mais repetido', tokens: 'Tokens', luma: 'Eventos' };
    Object.assign(row.checks, {
      profile: isDeepStrictEqual(JSON.parse(read(join(dir, 'wrapped.json'))), metrics) && saved.refs === item.refs,
      soundtrack: saved.soundtrack === theme.soundtrack && Object.hasOwn(soundtracks, script.soundtrack) && script.soundtrack === (item.soundtrack ?? input.soundtrack)
        && html.includes(soundtracks[script.soundtrack]),
      cuts: input.optionalSubtitles.every(key => {
        if (saved.story.copy[key] !== null) return true;
        const scene = scenes.find(s => s.kicker === captions[key.split('.')[0]]);
        return !(key in copy) && scene && !scene.blocks.some(block => block.t === 'sub');
      }),
      timeline: isDeepStrictEqual(script, buildScript(metrics, { ...theme, story: saved.story })),
      ...storyChecks(item, copy, scenes),
      ...avatarChecks(avatar, scenes.at(-1).blocks[0], emblems),
      classSymbol: avatar.kind === item.avatar.kind,
      palette: theme.colors.includes(avatar.color.toUpperCase()),
      ...(!live && { clientDesign: isDeepStrictEqual(avatar, item.avatar) }),
      fallbackTone: tone(buildScript(metrics, theme).scenes),
      distinct: !hooks.has(hook) && !endings.has(ending),
    });
    hooks.add(hook);
    endings.add(ending);
    if (live && Object.values(row.checks).every(Boolean)) row.checks.rubric = judge(work, dest, data);
  } catch (e) {
    row.error = e.message;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  row.pass = !row.error && Object.values(row.checks).every(Boolean);
  const failures = Object.keys(row.checks).filter(k => !row.checks[k]);
  console.log(row.pass ? '✓' : '✗ ' + (row.error || failures.join(', ')));
  write(join(out, 'report.json'), { live, contract, report });
  if (!row.pass) process.exitCode = 1;
}
