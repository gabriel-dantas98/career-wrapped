#!/usr/bin/env node
// Turns .wrapped/wrapped.json + .wrapped/theme.json into the video script (scenes, timed blocks,
// 3D art) and the soundtrack. All copy and colors are decided here; the Remotion side only
// animates what it gets. Same input, same output.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { waterComparison } from '../core/ai.mjs';
import { favoriteAudio } from '../core/favorite.mjs';
import { selectSoundtrack } from '../core/soundtracks.mjs';
import { config } from '../core/lib.mjs';
import { nf, compact, MONTHS } from '../core/analogies.mjs';
import { loadTheme, sceneColors, makeTheme } from '../core/theme.mjs';
import { lines, compactCount } from '../core/copy.mjs';
import { avatarFor } from '../core/avatar.mjs';
import { character } from '../core/classes.mjs';
import { narrative } from '../core/narratives.mjs';
import { writePreview } from './delivery.mjs';
import { synth, BPM } from './music.mjs';

export const FPS = 30;
export const BAR_FRAMES = (60 / BPM) * 4 * FPS; // 60
const TOOL_NAMES = { github: 'GitHub', claude: 'Claude', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' };

export function buildScript(m, theme = makeTheme(), pace = 'relaxed') {
  if (!['relaxed', 'fast'].includes(pace)) throw new Error('Use --pace=relaxed ou fast.');
  const persona = character(m);
  const story = narrative(m, theme.variant);
  const L = lines(m, theme, story);
  const hh = (h) => `${String(h).padStart(2, '0')}h`;
  const scenes = [];
  const scene = ({ tone, ...s }) => scenes.push({ ...sceneColors(theme, scenes.length, tone), ...s });
  const sourcesOk = Object.entries(m.sources).filter(([, s]) => s === 'ok').map(([k]) => k);
  const tools = sourcesOk.filter(k => Object.hasOwn(TOOL_NAMES, k));
  const sub = (key, at) => (L[key] ? [{ t: 'sub', text: L[key], at }] : []);

  scene({ tone: 'vivid', kicker: 'Career Wrapped', bars: 3, blocks: [
    tools.length ? { t: 'art', kind: 'totems', height: 760, data: { tools }, at: 0 } : { t: 'orb', at: 0 },
    { t: 'year', text: String(m.year), at: 1 },
    { t: 'h1', text: L['intro.h1'], at: 4 },
    ...sub('intro.sub', 8),
  ] });

  const g = m.github;
  if (g) {
    if (g.prs) scene({ tone: 'dark', kicker: 'GitHub', bars: 3, blocks: [
      { t: 'pre', text: 'Você abriu', at: 0 },
      { t: 'count', to: g.prs, unit: 'PRs', at: 1 },
      { t: 'h1', text: L['github.h1'], at: 5 },
      { t: 'facts', items: [
        { v: nf(g.merged), l: g.capped ? 'merges na amostra de PRs' : 'PRs com merge' },
        { v: nf(g.fridayMerges), l: g.capped ? 'na sexta, na amostra' : 'merges às sextas' },
      ], at: 8 },
    ] });

    const bd = g.busiestDay;
    if (g.peakMonth != null) scene({ tone: 'dark', kicker: 'Contribuições', bars: 3, blocks: [
      { t: 'count', to: g.contributions, unit: 'contribuições', at: 0 },
      { t: 'art', kind: 'city', height: 640, data: { values: g.months, labels: MONTHS, hi: g.peakMonth }, at: 1 },
      { t: 'h1', text: L['contrib.h1'], at: 5 },
      ...(bd ? [{ t: 'sub', text: `Seu recorde foi em ${bd.date.split('-').reverse().slice(0, 2).join('/')}, com ${nf(bd.count)} ${bd.count === 1 ? 'contribuição' : 'contribuições'}.`, at: 9 }] : []),
    ] });

    if (g.topRepos.length || g.reviews) scene({ tone: 'vivid', kicker: 'Revisões e projetos', bars: 2, blocks: [
      { t: 'art', kind: 'review', height: 520, data: {}, at: 0 },
      { t: 'h1', text: g.topRepos.length ? 'Onde você abriu mais PRs' : 'Revisões de código', at: 0 },
      { t: 'rows', rows: g.topRepos.map((r, i) => ({ a: String(i + 1), b: r.name, c: `${r.prs} PRs` })), at: 1 },
      { t: 'sub', text: `Você fez ${nf(g.reviews)} ${g.reviews === 1 ? 'review' : 'reviews'} no ano.`, at: 5 },
    ] });

    const la = compactCount(g.linesAdded), ld = compact(g.linesDeleted);
    if (g.linesAdded || g.linesDeleted) scene({ tone: 'dark', kicker: 'Linhas de código', bars: 3, blocks: [
      { t: 'art', kind: 'slabs', height: 520, data: {}, at: 0 },
      { t: 'count', to: la.to, decimals: la.decimals, prefix: '+', unit: `${la.unit} linhas`, at: 1 },
      { t: 'sub', text: `−${ld.v} ${ld.unit} apagadas.${g.capped || g.hugePrs ? ' A conta inclui PRs com até 50 mil adições.' : ''}`, at: 4 },
      { t: 'h1', text: L['factory.h1'], at: 6 },
    ] });

    if (g.reposCreated || g.languages.length) scene({ tone: 'light', kicker: 'Repos novos', bars: 3, blocks: [
      { t: 'count', to: g.reposCreated, unit: 'repos criados', at: 0 },
      ...sub('repos.sub', 3),
      { t: 'facts', items: [
        ...(g.medianPr != null ? [{ v: `${nf(g.medianPr)} linhas`, l: 'mediana de adições por PR' }] : []),
        ...g.languages.slice(0, 2).map(l => ({ v: l.name, l: `${l.pct}% dos commits analisados` })),
      ], at: 5 },
    ] });
  }

  const a = m.ai, t = m.tokens;
  const water = waterComparison(a?.prompts);
  const waterBlock = water ? [{ t: 'facts', items: [water], at: 6 }] : [];
  if (a) {
    const parts = t?.parts ?? [];
    const band = ['claude', 'codex', 'cursor'].filter((k) => sourcesOk.includes(k));
    scene({ tone: 'vivid', kicker: band.map((k) => TOOL_NAMES[k]).join(' · '), bars: 3, blocks: [
      { t: 'h1', text: L['band.h1'], size: 'lg', at: 0 },
      { t: 'art', kind: 'totems', height: 600, data: { tools: band }, at: 3 },
      { t: 'lines', items: [
        ...parts.slice().sort((x, y) => y.pct - x.pct).map(p => `${p.name} · ${p.pct}% dos tokens medidos`),
        ...(a.cursorLines ? [`Cursor · ${nf(a.cursorLines)} linhas geradas por IA`] : []),
        ...(!a.cursorLines && a.cursorCommits ? [`Cursor · ${nf(a.cursorCommits)} commits avaliados`] : []),
        ...(!t && a.codexThreads ? [`Codex · ${nf(a.codexThreads)} conversas`] : []),
      ], at: 7 },
    ] });

    if (a.prompts) scene({ tone: 'dark', kicker: 'Prompts', bars: 3, blocks: [
      { t: 'count', to: a.prompts, unit: a.prompts === 1 ? 'prompt' : 'prompts', at: 0 },
      ...(a.hours?.some(Boolean) && a.peakHour != null ? [
        { t: 'art', kind: 'ring', height: 620, data: { hours: a.hours, peak: a.peakHour }, at: 2 },
        { t: 'h1', text: `Pico às ${hh(a.peakHour)}.`, at: 5 },
        ...sub('prompts.sub', 8),
      ] : []),
      ...(!t ? waterBlock : []),
    ] });

    if (a.topPrompt) {
      scene({ tone: 'light', kicker: 'Seu prompt mais repetido', bars: 2, blocks: [
        { t: 'quote', text: a.topPrompt.text, at: 0 },
        { t: 'h1', text: `${a.topPrompt.count} vezes.`, at: 3 },
        ...(L['quote.sub'] ? [{ t: 'sub', text: L['quote.sub'], at: 5 }] : []),
      ] });
    }
  }

  if (t) {
    const c = compactCount(t.total);
    const scale = t.total >= 1e9 ? 1e9 : t.total >= 1e6 ? 1e6 : t.total >= 1e4 ? 1e3 : 1;
    const rounded = Math.round(c.to * scale) !== t.total;
    const leader = t.leader;
    const ranking = leader?.attributed < t.total ? 'Mais tokens identificados' : 'Modelo mais usado por tokens';
    const model = leader && {
      v: leader.name ?? ('Empate entre ' + nf(leader.tied) + ' modelos'),
      l: (leader.name ? ranking : 'Tokens por modelo') + ' · ' + nf(leader.tokens),
    };
    scene({ tone: 'vivid', kicker: 'Tokens', bars: 3, blocks: [
      { t: 'pre', text: rounded ? 'Total registrado · ' + nf(t.total) : 'Você usou', at: 0 },
      { t: 'count', to: c.to, decimals: c.decimals, unit: c.unit === 'mil' ? 'mil tokens' : c.unit ? c.unit + ' de tokens' : t.total === 1 ? 'token' : 'tokens', at: 1 },
      ...(model ? [{ t: 'facts', items: [model], at: 3 }] : []),
      ...waterBlock,
      { t: 'h1', text: L['tokens.h1'], at: 7 },
      ...sub('tokens.sub', 9),
    ] });

    if (t.stackM >= 1) scene({ tone: 'dark', kicker: 'Tudo impresso em A4', bars: 3, blocks: [
      { t: 'art', kind: 'tower', height: 900, data: { stackM: t.stackM, unitM: 98 }, at: 0 },
      { t: 'h1', text: L['a4.h1'], at: 5 },
      ...(t.biggestSession ? [{ t: 'sub', text: `Maior sessão registrada · ${nf(t.biggestSession)} tokens.`, at: 8 }] : []),
    ] });
  }

  if (m.luma) {
    scene({ tone: 'dark', kicker: 'Eventos', bars: 3, blocks: [
      { t: 'count', to: m.luma.events, unit: m.luma.events === 1 ? 'evento na agenda' : 'eventos na agenda', at: 0 },
      { t: 'art', kind: 'badges', height: 430, data: { count: m.luma.events, hosted: m.luma.hosted }, at: 1 },
      { t: 'h1', text: L['luma.h1'], at: 4 },
      ...(L['luma.sub'] ? [{ t: 'sub', text: L['luma.sub'], at: 6 }] : []),
      { t: 'rows', rows: m.luma.list.slice(0, 3).map((e) => ({ a: `${e.date.slice(8, 10)}/${e.date.slice(5, 7)}`, b: e.name, c: e.hosted ? 'no palco' : '' })), at: 7 },
    ] });
  }
  if (m.linkedin) {
    scene({ tone: 'light', kicker: 'LinkedIn', bars: 3, blocks: [
      { t: 'count', to: m.linkedin.newConnections, prefix: '+', unit: m.linkedin.newConnections === 1 ? 'nova conexão' : 'novas conexões', at: 0 },
      ...(L['linkedin.h1'] ? [{ t: 'h1', text: L['linkedin.h1'], at: 3 }] : []),
      { t: 'facts', items: [
        ...(m.linkedin.posts != null ? [{ v: nf(m.linkedin.posts), l: 'posts publicados' }] : []),
        ...(m.linkedin.recommendationsReceived != null ? [{ v: nf(m.linkedin.recommendationsReceived), l: 'recomendações recebidas' }] : []),
      ], at: 6 },
    ] });
  }

  // With one aggregate, the required turn already tells the whole story.
  const single = L['turn.h1'] && sourcesOk.length === 1 && m.activity?.length === 1 ? m.activity[0] : null;
  for (const it of m.activity ?? []) {
    if (it === single) continue;
    scene({ tone: 'vivid', kicker: it.service, bars: 3, blocks: [
      { t: 'count', to: it.count, unit: it.label, at: 0 },
      { t: 'sub', text: it.coverage === 'partial' ? 'Cobertura parcial do período.' : 'Dados do ano completo.', at: 4 },
    ] });
  }

  if (L['turn.h1'] || story?.extra) {
    const kicker = single ? single.service + (single.coverage === 'partial' ? ' · parcial' : '')
      : L['turn.h1'] ? 'O que chamou atenção' : story.extra.label;
    scene({ tone: 'vivid', kicker, bars: 3, blocks: [
      { t: 'h1', text: L['turn.h1'] ?? story.extra.text, at: 2 },
    ] });
  }

  scene({ tone: 'dark', kicker: `Sua classe de RPG · ${m.year}`, bars: 4, blocks: [
    { t: 'art', kind: 'crystal', height: 610, data: { tools }, at: 0 },
    { t: 'pre', text: L['archetype.pre'], at: 1 },
    { t: 'h1', text: persona.name, size: 'xl', at: 4 },
    ...(!persona.traits.includes(persona.skill) ? [{ t: 'sub', text: persona.skill, at: 7 }] : []),
    { t: 'chips', items: persona.traits, at: 9 },
  ] });

  const cells = [
    ...(m.activity ?? []).map(it => ({ s: it.service, v: nf(it.count), l: it.label + (it.coverage === 'partial' ? ' (parcial)' : '') })),
    g && { s: 'GitHub', v: `${nf(g.prs)} PRs`, l: `${nf(g.perBusinessDay, 1)} por dia útil` },
    t && { s: 'Tokens', v: [compact(t.total).v, compact(t.total).unit].filter(Boolean).join(' '), l: t.readingText },
    g && { s: 'Linhas', v: `+${compact(g.linesAdded).v} ${compact(g.linesAdded).unit}`, l: g.capped || g.hugePrs ? 'amostra de PRs' : 'em PRs' },
    g && { s: 'Repos', v: `${g.reposCreated} novos`, l: `${g.reposTiny} abaixo de 50 KB` },
    a?.prompts && { s: 'Prompts', v: nf(a.prompts), l: a.peakHour == null ? 'registrados' : `pico às ${hh(a.peakHour)}` },
    a?.cursorLines && { s: 'Cursor', v: nf(a.cursorLines), l: 'linhas geradas por IA' },
    !a?.cursorLines && a?.cursorCommits && { s: 'Cursor', v: nf(a.cursorCommits), l: 'commits avaliados' },
    !a?.prompts && a?.codexThreads && { s: 'Codex', v: nf(a.codexThreads), l: 'conversas' },
    m.linkedin && { s: 'LinkedIn', v: nf(m.linkedin.newConnections), l: 'novas conexões' },
    m.luma ? { s: 'Eventos', v: `${m.luma.events} na agenda`, l: `${m.luma.hosted} no palco` } : t && { s: 'Pilha A4', v: t.stackText, l: t.heightCompare },
  ].filter(Boolean).slice(0, 6);
  scene({ tone: 'light', kicker: 'Seu resumo', bars: 4, blocks: [
    { t: 'card', label: `Career Wrapped ${m.year}`, name: persona.name, avatar: avatarFor(m, theme), who: g?.login ? `@${g.login}` : '', cells, at: 0 },
    ...sub('summary.sub', 6),
    { t: 'pre', text: L['share.pre'] ?? 'Compartilhe com a squad.', at: 8 },
  ] });

  let start = 0;
  for (const s of scenes) {
    // An extra whole bar gives readers two more seconds without moving any beat.
    if (pace === 'relaxed') s.bars++;
    s.from = start * BAR_FRAMES;
    s.frames = s.bars * BAR_FRAMES;
    start += s.bars;
  }
  const soundtrack = selectSoundtrack(m, theme);
  return { fps: FPS, barFrames: BAR_FRAMES, year: m.year, totalBars: start, durationInFrames: start * BAR_FRAMES, music: soundtrack === 'custom' ? 'music.mp3' : 'music.wav', soundtrack, theme: { name: theme.name, ink: theme.ink }, scenes };
}

export function prepare(cfg, preview = true) {
  const src = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(src)) { console.error(`Não achei ${src}. Rode "wrapped collect" antes.`); process.exit(1); }
  const m = JSON.parse(readFileSync(src, 'utf8'));
  if (cfg.profile !== m.profile || ((cfg.profile || cfg.args.year) && m.year !== cfg.year))
    throw new Error('O perfil ou ano difere dos dados coletados.');
  const script = buildScript(m, loadTheme(cfg), cfg.args.pace);
  const custom = favoriteAudio(cfg.outDir, script);
  if (preview) writePreview(cfg.outDir, script, m.sources, custom);
  if (cfg.args['html-only']) return;
  const dir = join(cfg.outDir, 'video');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'props.json'), JSON.stringify(script, null, 2) + '\n');
  const starts = script.scenes.map(s => s.from / script.barFrames);
  writeFileSync(join(dir, script.music), custom ?? synth(script.durationInFrames / FPS, starts, script.soundtrack), { mode: 0o600 });
  console.log(`roteiro: ${script.scenes.length} cenas, ${script.durationInFrames / FPS}s, tema "${script.theme.name}", trilha "${script.soundtrack}" → ${dir}`);
  return { script, sources: m.sources, custom };
}

if (import.meta.url === `file://${process.argv[1]}`) prepare(config());
