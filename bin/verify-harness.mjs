#!/usr/bin/env node
// Runs the career-wrapped skill once, non-interactively, inside each agent CLI and scores what it left behind.
// Every run happens in a throwaway copy of the repo with demo data, so no personal data is read or produced.
//   node bin/verify-harness.mjs [--harness=claude,codex,cursor] [--timeout=20] [--out=.wrapped/verify]
//     [--codex-model=<slug>]  when your Codex default model is not available to your account
import { spawnSync, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { compileStory } from '../core/story.mjs';
import { isDeepStrictEqual } from 'node:util';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const wanted = arg('harness', 'claude,codex,cursor').split(',');
const timeoutMin = Number(arg('timeout', '20'));
const outDir = resolve(arg('out', join(root, '.wrapped', 'verify')));
const codexModel = arg('codex-model', '');

export const PROMPT = [
  'Use the career-wrapped skill to make my wrapped for 2026. Nobody will answer questions during this run, so:',
  '- use demo data (`wrapped demo`) instead of `wrapped collect`;',
  '- colors: preset synthwave; references: geek2026;',
  '- use wrapped story, plan the script, design the class badge, then apply the script and run wrapped review --format=both;',
  '- do the self-review against the rubric with at most 1 round of fixes, changing only copy or theme (not source code);',
  '- use `wrapped html --preview` only and skip final video, html and export renders.',
  'When done, write VERIFY.md in this folder with: the commands you ran, a pass/fail verdict per scene with the rubric items that failed, and anything in the skill that was unclear.',
].join('\n');

const HARNESSES = {
  claude: (dir) => ['claude', ['-p', PROMPT, '--allowedTools', 'Bash(node:*) Bash(ls:*) Bash(cat:*) Read Write Edit Glob Grep', '--add-dir', join(root, 'node_modules')], { cwd: dir }],
  codex: (dir) => ['codex', ['exec', ...(codexModel ? ['-m', codexModel] : []), '-C', dir, '-s', 'workspace-write', '--skip-git-repo-check', '--add-dir', join(root, 'node_modules'), '-o', join(dir, 'last-message.md'), PROMPT], { cwd: dir }],
  cursor: (dir) => {
    // Cursor CLI reads its command allowlist from .cursor/cli.json in the workspace.
    writeFileSync(join(dir, '.cursor', 'cli.json'), JSON.stringify({ permissions: { allow: ['Shell(node)', 'Shell(ls)', 'Shell(cat)', 'Read(**)', 'Write(**)'], deny: [] } }, null, 2));
    return ['cursor-agent', ['-p', PROMPT, '--trust', '--workspace', dir, '--output-format', 'text'], { cwd: dir }];
  },
};

function sandboxCopy(name) {
  const dir = mkdtempSync(join(tmpdir(), `cw-verify-${name}-`));
  cpSync(root, dir, { recursive: true, filter: (src) => !/\/(node_modules|\.wrapped|\.git|\.vitest)(\/|$)/.test(src.slice(root.length)) });
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

function score(dir) {
  const w = join(dir, '.wrapped');
  const read = (f) => { try { return JSON.parse(readFileSync(join(w, f), 'utf8')); } catch { return null; } };
  const theme = read('theme.json');
  const metrics = read('wrapped.json');
  const scenes = read('video/props.json')?.scenes ?? [];
  const card = scenes.at(-1)?.blocks.find(b => b.t === 'card');
  let editorial = false;
  try {
    const lines = compileStory(metrics, theme, theme.story);
    editorial = Object.values(lines).every(text => scenes.some(s => s.blocks.some(b => b.text === text)));
  } catch { /* Missing or invalid plan, text or artwork. */ }
  const reviews = ['review', 'review-horizontal'].map(folder => ({
    report: read(folder + '/review.json'),
    files: existsSync(join(w, folder)) ? readdirSync(join(w, folder)).filter(f => f.endsWith('.png')) : [],
  }));
  const pngs = reviews.reduce((count, r) => count + r.files.length, 0);
  const checks = {
    'demo data': isDeepStrictEqual(metrics, JSON.parse(readFileSync(join(root, 'examples/demo.json'), 'utf8'))),
    'theme synthwave + geek2026': theme?.name === 'synthwave' && theme?.refs === 'geek2026',
    'story applied': editorial,
    'class badge': Boolean(card?.avatar) && isDeepStrictEqual(card.avatar, theme?.story?.avatar),
    'review frames (both)': scenes.length > 0 && reviews.every(r =>
      scenes.every((_, i) => r.files.some(f => f.startsWith(String(i).padStart(2, '0') + '-')))),
    'zero auto alerts': reviews.every(r => r.report?.autoIssues === 0),
    'VERIFY.md written': existsSync(join(dir, 'VERIFY.md')),
    'source untouched': !changedSource(dir),
  };
  return { checks, pngs, passed: Object.values(checks).filter(Boolean).length, total: Object.keys(checks).length };
}

function changedSource(dir) {
  for (const sub of ['core', 'video', 'collectors', 'bin']) {
    try { execFileSync('diff', ['-rq', join(root, sub), join(dir, sub)], { stdio: 'ignore' }); } catch { return true; }
  }
  return false;
}

mkdirSync(outDir, { recursive: true });
const rows = [];
for (const name of wanted) {
  const make = HARNESSES[name];
  if (!make) { console.error(`harness desconhecido: ${name}`); continue; }
  const dir = sandboxCopy(name);
  const [bin, args, opts] = make(dir);
  console.log(`▶ ${name} em ${dir}`);
  const t0 = performance.now();
  const run = spawnSync(bin, args, { ...opts, encoding: 'utf8', timeout: timeoutMin * 60_000, maxBuffer: 64 * 1024 * 1024 });
  const secs = Math.round((performance.now() - t0) / 1000);
  const s = score(dir);
  const dest = join(outDir, name);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, 'stdout.txt'), `${run.stdout ?? ''}\n--- stderr ---\n${run.stderr ?? ''}`);
  for (const f of ['VERIFY.md', 'last-message.md']) if (existsSync(join(dir, f))) cpSync(join(dir, f), join(dest, f));
  for (const folder of ['review', 'review-horizontal']) {
    const source = join(dir, '.wrapped', folder);
    if (existsSync(source)) cpSync(source, join(dest, folder), { recursive: true });
  }
  if (existsSync(join(dir, '.wrapped', 'theme.json'))) cpSync(join(dir, '.wrapped', 'theme.json'), join(dest, 'theme.json'));
  writeFileSync(join(dest, 'result.json'), JSON.stringify({ harness: name, exit: run.status, timedOut: run.error?.code === 'ETIMEDOUT', seconds: secs, ...s }, null, 2));
  rows.push({ name, exit: run.status, secs, ...s });
  console.log(`  ${s.passed}/${s.total} checagens, ${secs}s, exit ${run.status}`);
  rmSync(dir, { recursive: true, force: true });
}

const keys = rows[0] ? Object.keys(rows[0].checks) : [];
const table = [
  `| checagem | ${rows.map((r) => r.name).join(' | ')} |`,
  `|---|${rows.map(() => '---').join('|')}|`,
  ...keys.map((k) => `| ${k} | ${rows.map((r) => (r.checks[k] ? '✓' : '✗')).join(' | ')} |`),
  `| **total** | ${rows.map((r) => `**${r.passed}/${r.total}**`).join(' | ')} |`,
  `| tempo | ${rows.map((r) => `${r.secs}s`).join(' | ')} |`,
].join('\n');
writeFileSync(join(outDir, 'report.md'), `# Verificação entre harnesses\n\n${table}\n\nQuadros e VERIFY.md de cada harness ficam em \`${outDir}/<harness>/\`.\n`);
console.log(`\n${table}\n\n→ ${join(outDir, 'report.md')}`);
if (rows.length !== wanted.length || rows.some((r) => r.exit !== 0 || r.passed < r.total)) process.exitCode = 1;
