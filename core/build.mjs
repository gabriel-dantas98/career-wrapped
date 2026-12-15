#!/usr/bin/env node
// Reads .wrapped/data/*.json, computes the stories deterministically and writes
// .wrapped/wrapped.json (the numbers) and .wrapped/index.html (the stories).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './lib.mjs';
import { insights } from './insights.mjs';
import { stories } from './stories.mjs';
import { buildScript } from '../video/prepare.mjs';
import { loadTheme } from './theme.mjs';
import { tokenAnalogies, perBusinessDay, REF } from './analogies.mjs';

const cfg = config();
const showPrivate = cfg.args['show-private'] === true;
const load = (s) => {
  const f = join(cfg.dataDir, `${s}.json`);
  if (!existsSync(f)) return { source: s, status: 'missing' };
  const data = JSON.parse(readFileSync(f, 'utf8'));
  if (data.source !== s || data.year !== cfg.year || data.profile !== cfg.profile)
    throw new Error('Fonte, perfil ou ano incompatível em ' + f);
  return data.status === 'ok' ? data : { source: s, status: data.status };
};
const src = Object.fromEntries(['github', 'claude', 'codex', 'cursor', 'linkedin', 'luma', 'activity'].map((s) => [s, load(s)]));
const ok = (s) => src[s].status === 'ok';
const argmax = (arr) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0);
const sumArr = (...arrs) => arrs[0].map((_, i) => arrs.reduce((a, x) => a + (x?.[i] ?? 0), 0));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// ---------- metrics ----------
if (!Object.keys(src).some(ok)) throw new Error('Nenhuma fonte com dados no período. Confira as fontes e o ano.');
const m = { profile: cfg.profile, year: cfg.year, sources: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.status])) };

if (ok('activity')) m.activity = src.activity.metrics;

if (ok('github')) {
  const g = src.github;
  const prs = Math.max(g.prs.found, g.totals.pullRequests);
  m.github = {
    login: g.login, prs, merged: g.prs.merged, fridayMerges: g.prs.fridayMerges,
    perBusinessDay: perBusinessDay(prs, cfg.year),
    contributions: g.totals.contributions, reviews: g.totals.reviews, issues: g.totals.issues,
    months: g.months, peakMonth: g.months.some(Boolean) ? argmax(g.months) : null,
    busiestDay: g.busiestDay,
    topRepos: g.topRepos.slice(0, 3).map((r) => ({ name: r.private !== false && !showPrivate ? 'repo privado' : r.name.split('/').at(-1), prs: r.prs })),
    reposCreated: g.totals.reposCreated, reposTiny: g.totals.reposCreatedTiny,
    linesAdded: g.prs.additionsWithoutHuge ?? g.prs.additions, linesDeleted: g.prs.deletionsWithoutHuge ?? g.prs.deletions,
    hugePrs: g.prs.hugePrs ?? 0, hugeLines: g.prs.additions - (g.prs.additionsWithoutHuge ?? g.prs.additions),
    medianPr: g.prs.found ? g.prs.medianAdditions : null, capped: g.prs.capped, sampledPrs: g.prs.found,
    languages: g.languages,
    prPeakHour: g.prs.hours.some(Boolean) ? argmax(g.prs.hours) : null,
  };
}

const tokenParts = [];
if (ok('claude')) tokenParts.push({ name: 'Claude', tokens: src.claude.tokens.total });
if (ok('codex')) tokenParts.push({ name: 'Codex', tokens: src.codex.tokens.total });
const totalTokens = tokenParts.reduce((a, p) => a + p.tokens, 0);
if (totalTokens) {
  m.tokens = {
    total: totalTokens,
    parts: tokenParts.map((p) => ({ ...p, pct: pct(p.tokens, totalTokens) })),
    biggestSession: Math.max(src.claude.tokens?.biggestSession ?? 0, src.codex.tokens?.biggestThread ?? 0),
    claudeCacheReadPct: ok('claude') ? pct(src.claude.tokens.cacheRead, src.claude.tokens.total) : null,
    claudeOutput: src.claude.tokens?.output ?? 0,
    claudeCoverageFrom: src.claude.tokens?.coverage?.from ?? null,
    ...tokenAnalogies(totalTokens),
  };
}

if (ok('claude') || ok('codex') || ok('cursor')) {
  const cl = src.claude, cx = src.codex, cu = src.cursor;
  const promptHours = sumArr(cl.prompts?.hours ?? Array(24).fill(0), cx.prompts?.hours ?? Array(24).fill(0));
  const prompts = (cl.prompts?.total ?? 0) + (cx.prompts?.total ?? 0);
  const timed = promptHours.reduce((a, b) => a + b, 0);
  const peak = timed && timed === prompts ? argmax(promptHours) : null;
  const night = [22, 23, 0, 1, 2, 3].reduce((a, h) => a + promptHours[h], 0);
  const top = [cl.prompts?.top, cx.prompts?.top].filter(Boolean).sort((a, b) => b.count - a.count)[0] ?? null;
  m.ai = {
    prompts,
    claudePrompts: cl.prompts?.total ?? 0, claudeDays: cl.prompts?.activeDays ?? 0, claudeProjects: cl.prompts?.projects ?? 0,
    codexThreads: cx.threads ?? 0, codexProjects: cx.projects ?? 0,
    cursorAdded: cu.scoredCommits?.added, cursorCommits: cu.scoredCommits?.commits, cursorLines: cu.aiLines ?? 0, cursorAiPct: ok('cursor') ? pct(cu.scoredCommits?.aiAdded ?? 0, cu.scoredCommits?.added ?? 0) : null,
    cursorCoverage: cu.coverage ?? null,
    peakHour: peak, hours: promptHours, nightPct: peak === null ? null : pct(night, timed),
    topPrompt: top,
    favModel: [...(cl.models ?? []), ...(cx.models ?? [])].sort((a, b) => b.count - a.count)[0]?.key ?? null,
  };
}

if (ok('luma')) m.luma = { activeMonths: src.luma.months?.filter(Boolean).length, firstMonth: src.luma.months?.findIndex(Boolean), events: src.luma.events.length, hosted: src.luma.hostedCount, list: [...src.luma.events.filter((e) => e.hosted), ...src.luma.events.filter((e) => !e.hosted).reverse()].slice(0, 4).sort((a, b) => a.date.localeCompare(b.date)) };
if (ok('linkedin')) m.linkedin = { ...src.linkedin, buses: src.linkedin.newConnections / REF.busSeats };

// Archetype: fixed rules, first match wins for the noun, then adjectives.
function archetype() {
  const traits = [];
  if (m.activity) traits.push(...m.activity.map(it => it.service));
  let noun = 'O Ano em Movimento';
  if (m.tokens && m.tokens.total >= 1e9) noun = 'O Maestro de Agentes';
  else if (m.github && m.github.reposCreated >= 12) noun = 'O Colecionador de Repos';
  else if (m.github && m.github.prs >= 200) noun = 'A Fábrica de PRs';
  else if (m.luma?.hosted) noun = 'A Voz do Palco';
  else if (m.linkedin?.newConnections && m.luma?.events) noun = 'A Ponte entre Comunidades';
  else if (m.github && m.github.reviews > m.github.prs) noun = 'O Olhar de Revisão';
  else if (m.github) noun = 'O Construtor';
  else if (m.ai?.cursorLines) noun = 'A Oficina de Código';
  else if (m.ai?.prompts) noun = 'A Máquina de Perguntas';
  else if (m.ai) noun = 'A Pessoa Exploradora';
  else if (m.luma) noun = 'O Mapa de Encontros';
  else if (m.linkedin?.posts) noun = 'A Voz da Rede';
  else if (m.linkedin) noun = 'A Pessoa Conectora';
  let adj = '';
  if (m.ai && m.ai.nightPct >= 30) adj = 'da Madrugada';
  else if (m.github && m.github.fridayMerges >= 20) adj = 'Sem Medo de Sexta';
  if (m.ai?.prompts) traits.push(`${m.ai.prompts} prompts`);
  if (m.ai?.codexThreads) traits.push(`${m.ai.codexThreads} conversas · Codex`);
  if (m.github) traits.push(`${m.github.reviews} reviews · GitHub`);
  if (m.ai?.cursorLines) traits.push(`${m.ai.cursorLines} linhas · Cursor`);
  if (m.github?.reposCreated >= 12) traits.push(`${m.github.reposCreated} repos novos · GitHub`);
  if (m.tokens) traits.push(`Líder de banda · ${m.tokens.parts.map((p) => p.name).join(', ')}${ok('cursor') ? ', Cursor' : ''}`);
  if (m.ai?.nightPct >= 30) traits.push(`${m.ai.nightPct}% dos prompts entre 22h e 4h`);
  if (m.github?.fridayMerges >= 20) traits.push(`${m.github.fridayMerges} merges numa sexta`);
  if (m.luma) traits.push(m.luma.hosted > 0 ? `Mic na mão · Luma` : `${m.luma.events} crachás · Luma`);
  if (m.linkedin) traits.push(`${m.linkedin.newConnections} conexões · LinkedIn`);
  return { name: [noun, adj].filter(Boolean).join(' '), traits };
}
m.persona = archetype();
m.insights = insights(src);

writeFileSync(join(cfg.outDir, 'wrapped.json'), JSON.stringify(m, null, 2) + '\n');

const script = buildScript(m, loadTheme(cfg), cfg.args.pace);
writeFileSync(join(cfg.outDir, 'index.html'), stories(script, m.sources));
console.log(`[build] ${script.scenes.length} cenas → ${join(cfg.outDir, 'index.html')}`);
