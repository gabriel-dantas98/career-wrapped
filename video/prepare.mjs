#!/usr/bin/env node
// Turns .wrapped/wrapped.json + .wrapped/theme.json into the video script (scenes, timed blocks,
// 3D) and the soundtrack. All copy and colors are decided here; the Remotion side only
// animates what it gets. Same input, same output.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { waterComparison } from '../core/ai.mjs';
import { selectSoundtrack } from '../core/soundtracks.mjs';
import { config } from '../core/lib.mjs';
import { nf, compact, plural, prRate, reviewsCount, reviewsLine, medianPrNote, linkedinLine, claudeSince, MONTHS, MONTH_NAMES } from '../core/analogies.mjs';
import { loadTheme, sceneColors, makeTheme } from '../core/theme.mjs';
import { lines, compactCount } from '../core/copy.mjs';
import { avatarFor } from '../core/avatar.mjs';
import { character } from '../core/classes.mjs';
import { narrative } from '../core/narratives.mjs';
import { writePreview } from './delivery.mjs';
import { synth, BPM } from './music.mjs';
import { musicScore } from './score.mjs';

export const FPS = 30;
export const BAR_FRAMES = (60 / BPM) * 4 * FPS; // 60
// The 30-second cut: opening, class and summary, plus the best scenes that fit, in this order of preference.
const SHORT_BARS = 15;
const SHORT_ORDER = ['avenue', 'coins', 'paper', 'podium', 'band', 'clock', 'branches', 'crates', 'badges', 'network', 'tunnel', 'echo'];
const TOOL_NAMES = { github: 'GitHub', claude: 'Claude', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' };

const words = (...parts) => parts.filter((p) => p !== '' && p != null && p !== false).join(' ');
/** A list block, or nothing when this person has no items for it. */
const list = (t, items, at) => (items.length ? [{ t, [t === 'rows' ? 'rows' : 'items']: items, at }] : []);

/** Where the 30-second cut is written, so it never mixes with the full video. */
export const videoDir = (cfg) => join(cfg.outDir, cfg.args.short ? 'video-30s' : 'video');

export function buildScript(m, theme = makeTheme(), pace = 'relaxed', short = false) {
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

  scene({ tone: 'vivid', kicker: 'Career Wrapped', bars: 3, mood: 'open', layout: 'bottom', shots: [0, 2],
    ...(tools.length ? { stage: { kind: 'arrival', data: { tools } } } : {}), blocks: [
    tools.length ? { t: 'art', kind: 'totems', height: 760, data: { tools }, at: 0 } : { t: 'orb', at: 0 },
    // Already on screen in frame 0, which is the thumbnail.
    { t: 'year', text: String(m.year), at: -2 },
    { t: 'h1', text: L['intro.h1'], at: 4 },
    ...sub('intro.sub', 8),
  ] });

  const g = m.github;
  if (g) {
    if (g.prs) scene({ tone: 'dark', kicker: 'GitHub', bars: 3, mood: 'groove', layout: 'split', stage: { kind: 'branches', data: {} }, shots: [2], blocks: [
      { t: 'pre', text: 'Você abriu', at: 0 },
      { t: 'count', to: g.prs, unit: plural(g.prs, 'PR', 'PRs'), at: 1 },
      { t: 'h1', text: L['github.h1'], at: 5 },
      ...list('facts', [
        ...(g.merged ? [{ v: nf(g.merged), l: g.capped ? 'merges na amostra de PRs' : plural(g.merged, 'entrou', 'entraram') }] : []),
        ...(g.fridayMerges ? [{ v: nf(g.fridayMerges), l: g.capped ? 'na sexta, na amostra' : 'numa sexta-feira' }] : []),
      ], 8),
    ] });

    const bd = g.busiestDay;
    if (g.peakMonth != null) scene({ tone: 'dark', kicker: 'Contribuições', bars: 3, mood: 'groove', layout: 'split', shots: [2, 4],
      stage: { kind: 'avenue', data: { values: g.months, hi: g.peakMonth }, label: `${MONTH_NAMES[g.peakMonth]} · ${nf(g.months[g.peakMonth])}` }, blocks: [
      { t: 'count', to: g.contributions, unit: plural(g.contributions, 'contribuição', 'contribuições'), at: 0 },
      { t: 'art', kind: 'city', height: 640, data: { values: g.months, labels: MONTHS, hi: g.peakMonth }, at: 1 },
      { t: 'h1', text: L['contrib.h1'], at: 5 },
      ...(bd ? [{ t: 'sub', text: `Recorde em ${bd.date.split('-').reverse().slice(0, 2).join('/')}: ${bd.count} ${plural(bd.count, 'contribuição', 'contribuições')} num dia só.`, at: 9 }] : []),
    ] });

    if (g.topRepos.length || g.reviews) scene({ tone: 'vivid', kicker: 'Revisões e projetos', bars: 2, mood: 'drive', layout: 'bottom',
      ...(g.topRepos.length ? { stage: { kind: 'podium', data: { count: g.topRepos.length } }, shots: [2] } : {}), blocks: [
      { t: 'art', kind: 'review', height: 520, data: {}, at: 0 },
      { t: 'h1', text: g.topRepos.length > 1 ? 'Repos com mais PRs' : g.topRepos.length ? 'Seu repo do ano' : 'De olho no código', at: 0 },
      ...list('rows', g.topRepos.map((r, i) => ({ a: String(i + 1), b: r.name, c: `${nf(r.prs)} ${plural(r.prs, 'PR', 'PRs')}` })), 1),
      { t: 'sub', text: theme.story ? reviewsCount(g.reviews) : reviewsLine(g), at: 5 },
    ] });

    const la = compactCount(g.linesAdded), ld = compact(g.linesDeleted);
    const sample = g.capped || g.hugePrs ? 'Amostra de PRs até 50 mil adições.' : '';
    const factory = g.linesAdded ? la : compactCount(g.linesDeleted);
    if (g.linesAdded || g.linesDeleted) scene({ tone: 'dark', kicker: 'Fábrica de código', bars: 3, mood: 'drive', layout: 'split',
      stage: { kind: 'tunnel', data: { deleted: Math.min(0.5, g.linesDeleted / Math.max(1, g.linesAdded)) } }, shots: [2], blocks: [
      { t: 'art', kind: 'slabs', height: 520, data: {}, at: 0 },
      { t: 'count', to: factory.to, decimals: factory.decimals, prefix: g.linesAdded ? '+' : '−', unit: words(factory.unit, /lh/.test(factory.unit) && 'de', plural(g.linesAdded || g.linesDeleted, 'linha', 'linhas')), at: 1 },
      ...(sample || (g.linesAdded && g.linesDeleted) ? [{ t: 'sub', text: words(g.linesAdded && g.linesDeleted ? `−${words(ld.v, ld.unit)} ${plural(g.linesDeleted, 'apagada', 'apagadas')}.` : '', sample), at: 4 }] : []),
      { t: 'h1', text: L['factory.h1'], at: 6 },
    ] });

    if (g.reposCreated || g.languages.length) scene({ tone: 'light', kicker: g.reposCreated ? 'Repos novos' : 'Linguagens', bars: 3, mood: 'drive',
      ...(g.reposCreated ? { layout: 'split', stage: { kind: 'crates', data: { count: g.reposCreated, tiny: g.reposTiny } }, shots: [2] } : {}), blocks: [
      g.reposCreated ? { t: 'count', to: g.reposCreated, unit: plural(g.reposCreated, 'repo criado', 'repos criados'), at: 0 }
        : { t: 'h1', text: 'Suas linguagens no ano.', at: 0 },
      ...sub('repos.sub', 3),
      ...list('facts', [
        ...(g.medianPr ? [{ v: `${nf(g.medianPr)} ${plural(g.medianPr, 'linha', 'linhas')}`, l: medianPrNote(g.medianPr) }] : []),
        ...g.languages.slice(0, 2).map((l, i) => ({ v: `${l.name} ${l.pct}%`, l: i === 0 ? 'na frente, segundo os commits' : 'no retrovisor' })),
      ], 5),
    ] });
  }

  const a = m.ai, t = m.tokens, since = claudeSince(t);
  const water = waterComparison(a?.prompts);
  const waterBlock = water ? [{ t: 'facts', items: [water], at: 6 }] : [];
  if (a) {
    const parts = t?.parts ?? [];
    const band = ['claude', 'codex', 'cursor'].filter((k) => sourcesOk.includes(k));
    const share = (k) => parts.find((p) => p.name === TOOL_NAMES[k])?.pct ?? 0;
    scene({ tone: 'vivid', kicker: band.map((k) => TOOL_NAMES[k]).join(' · '), bars: 3, mood: 'chorus', layout: 'bottom',
      stage: { kind: 'band', data: { tools: band.slice().sort((x, y) => share(y) - share(x)) } }, shots: [2], blocks: [
      { t: 'h1', text: L['band.h1'], size: 'lg', at: 0 },
      { t: 'art', kind: 'totems', height: 600, data: { tools: band }, at: 3 },
      ...list('lines', [
        ...parts.slice().sort((x, y) => y.pct - x.pct).map(p => `${p.name} · ${p.pct}% dos tokens medidos${p.name === 'Claude' && since ? ` (desde ${since})` : ''}`),
        ...(a.cursorLines ? [`Cursor · ${nf(a.cursorLines)} linhas por IA`] : []),
        ...(!a.cursorLines && a.cursorCommits ? [`Cursor · ${nf(a.cursorCommits)} commits avaliados`] : []),
        ...(!t && a.codexThreads ? [`Codex · ${nf(a.codexThreads)} conversas`] : []),
      ], 7),
    ] });

    const timed = a.hours?.some(Boolean) && a.peakHour != null;
    if (a.prompts) scene({ tone: 'dark', kicker: 'Prompts', bars: 3, mood: 'chorus',
      ...(timed ? { layout: 'split', stage: { kind: 'clock', data: { hours: a.hours, peak: a.peakHour }, label: hh(a.peakHour) }, shots: [2, 4] } : {}), blocks: [
      { t: 'count', to: a.prompts, unit: a.prompts === 1 ? 'prompt' : 'prompts', at: 0 },
      ...(timed ? [
        { t: 'art', kind: 'ring', height: 620, data: { hours: a.hours, peak: a.peakHour }, at: 2 },
        { t: 'h1', text: `Pico às ${hh(a.peakHour)}.`, at: 5 },
        ...sub('prompts.sub', 8),
      ] : []),
      ...(!t ? waterBlock : []),
    ] });

    if (a.topPrompt) {
      scene({ tone: 'light', kicker: 'Seu prompt mais repetido', bars: 2, mood: 'hush', layout: 'bottom', stage: { kind: 'echo', data: { count: a.topPrompt.count } }, shots: [2], blocks: [
        { t: 'quote', text: a.topPrompt.text, at: 0 },
        { t: 'h1', text: `${nf(a.topPrompt.count)} ${plural(a.topPrompt.count, 'vez', 'vezes')}.`, at: 3 },
        ...(L['quote.sub'] ? [{ t: 'sub', text: L['quote.sub'], at: 5 }] : []),
      ] });
    }
  }

  if (t) {
    const c = compactCount(t.total);
    const leader = t.leader;
    const ranking = leader?.attributed < t.total ? 'Mais tokens identificados' : 'Mais usado por tokens';
    const model = leader && {
      v: leader.name ?? ('Empate entre ' + nf(leader.tied) + ' modelos'),
      l: (leader.name ? ranking : 'Tokens por modelo') + ' · ' + nf(leader.tokens),
    };
    scene({ tone: 'vivid', kicker: 'Tokens', bars: 3, mood: 'chorus', layout: 'cover', stage: { kind: 'coins', data: {} }, shots: [2], blocks: [
      { t: 'pre', text: words(since ? `Registro parcial · Claude desde ${since}` : 'Total registrado', c.unit && `· ${nf(t.total)}`), at: 0 },
      { t: 'count', to: c.to, decimals: c.decimals, unit: c.unit === 'mil' ? 'mil tokens' : c.unit ? c.unit + ' de tokens' : t.total === 1 ? 'token' : 'tokens', at: 1 },
      ...(model ? [{ t: 'facts', items: [model], at: 3 }] : []),
      ...waterBlock,
      { t: 'h1', text: L['tokens.h1'], at: 7 },
      ...sub('tokens.sub', 9),
    ] });

    if (t.stackM >= 1) scene({ tone: 'dark', kicker: 'Tudo impresso em A4', bars: 3, mood: 'chorus', layout: 'bottom', stage: { kind: 'paper', data: { stackM: t.stackM, unitM: 98 } }, shots: [2, 4], blocks: [
      { t: 'art', kind: 'tower', height: 900, data: { stackM: t.stackM, unitM: 98 }, at: 0 },
      { t: 'h1', text: L['a4.h1'], at: 5 },
      ...(t.biggestSession ? [{ t: 'sub', text: `Maior sessão registrada · ${nf(t.biggestSession)} tokens.`, at: 8 }] : []),
    ] });
  }

  if (m.luma) {
    scene({ tone: 'dark', kicker: 'Eventos', bars: 3, mood: 'drive', layout: 'split', stage: { kind: 'badges', data: { count: m.luma.events, hosted: m.luma.hosted } }, shots: [2], blocks: [
      { t: 'count', to: m.luma.events, unit: plural(m.luma.events, 'crachá', 'crachás'), at: 0 },
      { t: 'art', kind: 'badges', height: 430, data: { count: m.luma.events, hosted: m.luma.hosted }, at: 1 },
      { t: 'h1', text: L['luma.h1'], at: 4 },
      ...(L['luma.sub'] ? [{ t: 'sub', text: L['luma.sub'], at: 6 }] : []),
      ...list('rows', m.luma.list.slice(0, 3).map((e) => ({ a: `${e.date.slice(8, 10)}/${e.date.slice(5, 7)}`, b: e.name, c: e.hosted ? 'no palco' : '' })), 7),
    ] });
  }
  if (m.linkedin) {
    const { newConnections: added, posts, recommendationsReceived: praise } = m.linkedin;
    scene({ tone: 'light', kicker: 'LinkedIn', bars: 3, mood: 'drive',
      ...(added ? { layout: 'split', stage: { kind: 'network', data: { count: added } }, shots: [2] } : {}), blocks: [
      ...(added ? [{ t: 'count', to: added, prefix: '+', unit: plural(added, 'conexão', 'conexões'), at: 0 }] : []),
      { t: 'h1', text: L['linkedin.h1'] ?? linkedinLine(m.linkedin), at: added ? 3 : 0 },
      ...list('facts', [
        ...(posts ? [{ v: nf(posts), l: plural(posts, 'post publicado', 'posts publicados') }] : []),
        ...(praise ? [{ v: nf(praise), l: plural(praise, 'recomendação recebida', 'recomendações recebidas') }] : []),
      ], 6),
    ] });
  }

  for (const it of m.activity ?? []) {
    scene({ tone: 'vivid', kicker: it.service, bars: 3, mood: 'drive', blocks: [
      { t: 'count', to: it.count, unit: it.label, at: 0 },
      { t: 'sub', text: it.coverage === 'partial' ? 'Cobertura parcial do período.' : 'Dados do ano completo.', at: 4 },
    ] });
  }

  if (L['turn.h1'] || (story?.extra && (sourcesOk.length <= 2 || m.insights?.length))) {
    scene({ tone: 'vivid', kicker: L['turn.h1'] ? 'A virada' : m.insights?.length ? story.extra.label : story.title, bars: 3, mood: 'hush', blocks: [
      { t: 'pre', text: 'Nos registros disponíveis', at: 0 },
      { t: 'h1', text: L['turn.h1'] ?? story.extra.text, at: 2 },
    ] });
  }

  // The climax: the tools fall into the crystal, the music stops, it breaks and the class medal is inside.
  const avatar = avatarFor(m, theme);
  scene({ tone: 'dark', kicker: `Sua classe de RPG · ${m.year}`, bars: 4, mood: 'reveal', layout: 'bottom', stage: { kind: 'reveal', data: { tools, avatar } }, break: [4, 6], shots: [2, 5, 6.4], blocks: [
    { t: 'art', kind: 'crystal', height: 610, data: { tools }, at: 0 },
    { t: 'pre', text: L['archetype.pre'], at: 1 },
    { t: 'h1', text: persona.name, size: 'xl', at: 6 },
    { t: 'sub', text: persona.skill, at: 8 },
    { t: 'chips', items: persona.traits, at: 10 },
  ] });

  const cells = [
    ...(m.activity ?? []).map(it => ({ s: it.service, v: nf(it.count), l: it.label + (it.coverage === 'partial' ? ' (parcial)' : '') })),
    g?.prs && { s: 'GitHub', v: `${nf(g.prs)} ${plural(g.prs, 'PR', 'PRs')}`, l: prRate(g.perBusinessDay) },
    g && !g.prs && g.reviews && { s: 'GitHub', v: nf(g.reviews), l: plural(g.reviews, 'review', 'reviews') },
    t && { s: 'Tokens', v: [compact(t.total).v, compact(t.total).unit].filter(Boolean).join(' '), l: since ? `Claude só desde ${since}` : t.readingText },
    g?.linesAdded && { s: 'Linhas', v: `+${words(compact(g.linesAdded).v, compact(g.linesAdded).unit)}`, l: g.capped || g.hugePrs ? 'amostra de PRs' : 'em PRs' },
    g?.reposCreated && { s: 'Repos', v: `${nf(g.reposCreated)} ${plural(g.reposCreated, 'novo', 'novos')}`, l: g.reposTiny ? `${nf(g.reposTiny)} abaixo de 50 KB` : 'criados no ano' },
    a?.prompts && { s: 'Prompts', v: nf(a.prompts), l: a.peakHour == null ? 'registrados' : `pico às ${hh(a.peakHour)}` },
    a?.cursorLines && { s: 'Cursor', v: nf(a.cursorLines), l: 'linhas por IA' },
    !a?.cursorLines && a?.cursorCommits && { s: 'Cursor', v: nf(a.cursorCommits), l: 'commits avaliados' },
    !a?.prompts && a?.codexThreads && { s: 'Codex', v: nf(a.codexThreads), l: 'conversas' },
    m.linkedin?.newConnections && { s: 'LinkedIn', v: nf(m.linkedin.newConnections), l: plural(m.linkedin.newConnections, 'nova conexão', 'novas conexões') },
    m.luma ? { s: 'Eventos', v: `${nf(m.luma.events)} ${plural(m.luma.events, 'crachá', 'crachás')}`, l: m.luma.hosted ? `${nf(m.luma.hosted)} no palco` : 'no calendário' } : t && { s: 'Pilha A4', v: t.stackText, l: t.heightCompare },
  ].filter(Boolean).slice(0, 6);
  scene({ tone: 'light', kicker: 'Seu resumo', bars: 4, mood: 'finale', blocks: [
    { t: 'card', label: `Career Wrapped ${m.year}`, name: persona.name, avatar, who: g?.login ? `@${g.login}` : '', cells, at: 0 },
    ...sub('summary.sub', 6),
    { t: 'pre', text: L['share.pre'] ?? 'Compartilhe com a squad.', at: 8 },
  ] });

  if (short) {
    const middle = scenes.slice(1, -2), ends = [scenes[0], ...scenes.slice(-2)];
    let left = SHORT_BARS - ends.reduce((n, s) => n + s.bars, 0);
    const picked = new Set(ends);
    for (const s of SHORT_ORDER.map((kind) => middle.find((x) => x.stage?.kind === kind)).filter(Boolean)) {
      if (left < 2) break;
      // Two bars per scene: the number, the headline and the 3D, with every beat moved up in proportion.
      const speed = 2 / s.bars;
      s.bars = 2;
      s.blocks = s.blocks.filter((b) => !['sub', 'facts'].includes(b.t)).map((b) => ({ ...b, at: Math.floor(b.at * speed) }));
      if (s.stage.label) s.stage.labelAt = 3;
      s.shots = [1];
      picked.add(s);
      left -= 2;
    }
    scenes.splice(0, scenes.length, ...scenes.filter((s) => picked.has(s)));
  }

  let start = 0;
  for (const s of scenes) {
    // An extra whole bar gives readers two more seconds without moving any beat.
    if (pace === 'relaxed' && !short) s.bars++;
    s.from = start * BAR_FRAMES;
    s.frames = s.bars * BAR_FRAMES;
    start += s.bars;
  }
  return { fps: FPS, barFrames: BAR_FRAMES, year: m.year, totalBars: start, durationInFrames: start * BAR_FRAMES, music: 'music.wav', soundtrack: selectSoundtrack(m, theme), theme: { name: theme.name, ink: theme.ink }, scenes };
}

export function prepare(cfg, preview = true) {
  const src = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(src)) { console.error(`Não achei ${src}. Rode "wrapped collect" antes.`); process.exit(1); }
  const m = JSON.parse(readFileSync(src, 'utf8'));
  if (cfg.profile !== m.profile || ((cfg.profile || cfg.args.year) && m.year !== cfg.year))
    throw new Error('O perfil ou ano difere dos dados coletados.');
  const script = buildScript(m, loadTheme(cfg), cfg.args.pace, Boolean(cfg.args.short));
  if (preview && !cfg.args.short) writePreview(cfg.outDir, script, m.sources);
  if (cfg.args['html-only']) return;
  const dir = videoDir(cfg);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'props.json'), JSON.stringify(script, null, 2) + '\n');
  writeFileSync(join(dir, 'music.wav'), synth(script.durationInFrames / FPS, [], script.soundtrack, musicScore(script)));
  console.log(`roteiro: ${script.scenes.length} cenas, ${script.durationInFrames / FPS}s, tema "${script.theme.name}", trilha "${script.soundtrack}" → ${dir}`);
  return { script, sources: m.sources };
}

if (import.meta.url === `file://${process.argv[1]}`) prepare(config());
