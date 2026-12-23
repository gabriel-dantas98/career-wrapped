#!/usr/bin/env node
// Turns .wrapped/wrapped.json + .wrapped/theme.json into the video script (scenes, timed blocks,
// 3D art) and the soundtrack. All copy and colors are decided here; the Remotion side only
// animates what it gets. Same input, same output.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../core/lib.mjs';
import { nf, compact, linesAnalogy, plural, prRate, reviewsLine, fridayNote, medianPrNote, linkedinLine, claudeSince, partialTokensNote, MONTHS, REF } from '../core/analogies.mjs';
import { loadTheme, sceneColors, makeTheme } from '../core/theme.mjs';
import { lines, compactCount, bandSize } from '../core/copy.mjs';
import { synth, BPM } from './music.mjs';

export const FPS = 30;
export const BAR_FRAMES = (60 / BPM) * 4 * FPS; // 60
const TOOL_IDS = { github: 'github', claude: 'claude', codex: 'codex', cursor: 'cursor', luma: 'luma', linkedin: 'linkedin' };
const TOOL_NAMES = { github: 'GitHub', claude: 'Claude', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' };

export function buildScript(m, theme = makeTheme()) {
  const L = lines(m, theme);
  const hh = (h) => `${String(h).padStart(2, '0')}h`;
  const scenes = [];
  const scene = ({ tone, ...s }) => scenes.push({ ...sceneColors(theme, scenes.length, tone), ...s });
  const sourcesOk = Object.entries(m.sources).filter(([, s]) => s === 'ok').map(([k]) => k);
  const tools = sourcesOk.map((k) => TOOL_IDS[k]).filter(Boolean);
  const sub = (key, at) => (L[key] ? [{ t: 'sub', text: L[key], at }] : []);

  scene({ tone: 'vivid', kicker: 'Career Wrapped', bars: 3, blocks: [
    { t: 'art', kind: 'totems', height: 760, data: { tools }, at: 0 },
    { t: 'year', text: String(m.year), at: 1 },
    { t: 'h1', text: L['intro.h1'], at: 4 },
    ...sub('intro.sub', 8),
  ] });

  const g = m.github;
  // A scene only exists when its number does: nobody wants "0 PRs" in their recap.
  if (g?.prs > 0) {
    scene({ tone: 'dark', kicker: 'GitHub', bars: 3, blocks: [
      { t: 'pre', text: 'Você abriu', at: 0 },
      { t: 'count', to: g.prs, unit: plural(g.prs, 'PR', 'PRs'), at: 1 },
      { t: 'h1', text: L['github.h1'], at: 5 },
      ...(g.merged ? [{ t: 'facts', items: [
        { v: nf(g.merged), l: plural(g.merged, 'entrou', 'entraram') },
        { v: nf(g.fridayMerges), l: fridayNote(g.fridayMerges) },
      ], at: 8 }] : []),
    ] });
  }

  if (g?.contributions > 0) {
    const bd = g.busiestDay;
    scene({ tone: 'dark', kicker: 'Contribuições', bars: 3, blocks: [
      { t: 'count', to: g.contributions, unit: plural(g.contributions, 'contribuição', 'contribuições'), at: 0 },
      { t: 'art', kind: 'city', height: 640, data: { values: g.months, labels: MONTHS, hi: g.peakMonth }, at: 1 },
      { t: 'h1', text: L['contrib.h1'], at: 5 },
      ...(bd ? [{ t: 'sub', text: `Recorde em ${bd.date.split('-').reverse().slice(0, 2).join('/')}: ${bd.count} ${plural(bd.count, 'contribuição', 'contribuições')} num dia só.`, at: 9 }] : []),
    ] });
  }


  if (g?.topRepos.length) {
    scene({ tone: 'vivid', kicker: 'No repeat', bars: 2, blocks: [
      { t: 'h1', text: g.topRepos.length > 1 ? `Seu top ${g.topRepos.length} do ano` : 'Seu repo do ano', at: 0 },
      { t: 'rows', rows: g.topRepos.map((r, i) => ({ a: String(i + 1), b: r.name, c: `${r.prs} ${plural(r.prs, 'PR', 'PRs')}` })), at: 1 },
      { t: 'sub', text: reviewsLine(g), at: 5 },
    ] });
  } else if (g?.reviews > 0) {
    scene({ tone: 'vivid', kicker: 'Reviews', bars: 2, blocks: [
      { t: 'count', to: g.reviews, unit: plural(g.reviews, 'review', 'reviews'), at: 0 },
      { t: 'h1', text: 'Todo PR bom passou por alguém. Às vezes, por você.', at: 3 },
    ] });
  }

  if (g?.linesAdded > 0) {
    const la = compactCount(g.linesAdded), ld = compact(g.linesDeleted);
    scene({ tone: 'dark', kicker: 'Fábrica de código', bars: 3, blocks: [
      { t: 'art', kind: 'slabs', height: 520, data: {}, at: 0 },
      { t: 'count', to: la.to, decimals: la.decimals, prefix: '+', unit: `${la.unit} ${plural(g.linesAdded, 'linha', 'linhas')}`.trim(), at: 1 },
      ...(g.linesDeleted ? [{ t: 'sub', text: `e −${[ld.v, ld.unit].filter(Boolean).join(' ')} ${plural(g.linesDeleted, 'apagada', 'apagadas')}. Apagar também é programar.`, at: 4 }] : []),
      { t: 'h1', text: L['factory.h1'], at: 6 },
    ] });
  }

  if (g?.reposCreated > 0) {
    scene({ tone: 'light', kicker: 'Repos novos', bars: 3, blocks: [
      { t: 'count', to: g.reposCreated, unit: plural(g.reposCreated, 'repo criado', 'repos criados'), at: 0 },
      ...sub('repos.sub', 3),
      { t: 'facts', items: [
        ...(g.prs && g.medianPr != null ? [{ v: `${nf(g.medianPr)} ${plural(g.medianPr, 'linha', 'linhas')}`, l: medianPrNote(g.medianPr) }] : []),
        ...g.languages.slice(0, 2).map((l, i) => ({ v: `${l.name} ${l.pct}%`, l: i === 0 ? 'na frente, segundo os commits' : 'no retrovisor' })),
      ], at: 5 },
    ] });
  }

  const a = m.ai, t = m.tokens;
  if (a) {
    const parts = t?.parts ?? [];
    const roles = ['no vocal', 'na guitarra base'];
    const band = ['claude', 'codex', 'cursor'].filter((k) => sourcesOk.includes(k));
    scene({ tone: 'vivid', kicker: band.map((k) => TOOL_NAMES[k]).join(' · '), bars: 3, blocks: [
      { t: 'h1', text: L['band.h1'], size: 'lg', at: 0 },
      { t: 'art', kind: 'totems', height: 600, data: { tools: band }, at: 3 },
      { t: 'lines', items: [
        ...parts.slice().sort((x, y) => y.pct - x.pct).map((p, i) => `${p.name} ${roles[i] ?? 'no backing vocal'}: ${p.pct}% dos tokens${p.name === 'Claude' && claudeSince(t) ? ` (desde ${claudeSince(t)})` : ''}`),
        ...(a.cursorLines ? [`Cursor, participação especial: ${nf(a.cursorLines)} linhas por IA`] : []),
      ], at: 7 },
    ] });

    if (a.prompts > 0) scene({ tone: 'dark', kicker: 'Prompts', bars: 3, blocks: [
      { t: 'count', to: a.prompts, unit: plural(a.prompts, 'prompt', 'prompts'), at: 0 },
      { t: 'art', kind: 'ring', height: 620, data: { hours: a.hours ?? Array(24).fill(0).map((_, i) => (i === a.peakHour ? 1 : 0)), peak: a.peakHour }, at: 2 },
      { t: 'h1', text: `Pico às ${hh(a.peakHour)}.`, at: 5 },
      ...sub('prompts.sub', 8),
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
    scene({ tone: 'vivid', kicker: 'Tokens', bars: 3, blocks: [
      { t: 'pre', text: bandSize(m) > 1 ? 'Você e a banda gastaram' : 'Você e a IA gastaram', at: 0 },
      { t: 'count', to: c.to, decimals: c.decimals, unit: c.unit.endsWith('ões') ? `${c.unit} de tokens` : `${c.unit} tokens`.trim(), at: 1 },
      { t: 'h1', text: L['tokens.h1'], at: 5 },
      ...sub('tokens.sub', 8),
      ...(claudeSince(t) ? [{ t: 'sub', text: partialTokensNote(t), at: 10 }] : []),
    ] });

    const bs = compact(t.biggestSession), bibles = t.biggestSession * REF.wordsPerToken / REF.bibleWords;
    scene({ tone: 'dark', kicker: 'Tudo impresso em A4', bars: 3, blocks: [
      { t: 'art', kind: 'tower', height: 900, data: { stackM: t.stackM, unitM: 98 }, at: 0 },
      { t: 'h1', text: L['a4.h1'], at: 5 },
      { t: 'sub', text: `A maior sessão sozinha: ${bs.v} ${bs.unit.endsWith('ões') ? `${bs.unit} de` : bs.unit} tokens${bibles >= 2 ? `, ${nf(bibles)} Bíblias numa conversa` : ''}.`.replace(/ {2,}/g, ' '), at: 8 },
    ] });
  }

  if (m.luma) {
    scene({ tone: 'dark', kicker: 'Eventos', bars: 3, blocks: [
      { t: 'count', to: m.luma.events, unit: plural(m.luma.events, 'crachá', 'crachás'), at: 0 },
      { t: 'art', kind: 'badges', height: 430, data: { count: m.luma.events, hosted: m.luma.hosted }, at: 1 },
      { t: 'h1', text: L['luma.h1'], at: 4 },
      ...(L['luma.sub'] ? [{ t: 'sub', text: L['luma.sub'], at: 6 }] : []),
      { t: 'rows', rows: m.luma.list.slice(0, 3).map((e) => ({ a: `${e.date.slice(8, 10)}/${e.date.slice(5, 7)}`, b: e.name, c: e.hosted ? 'no palco' : '' })), at: 7 },
    ] });
  }
  if (m.linkedin?.newConnections > 0) {
    scene({ tone: 'light', kicker: 'LinkedIn', bars: 3, blocks: [
      { t: 'count', to: m.linkedin.newConnections, prefix: '+', unit: plural(m.linkedin.newConnections, 'conexão', 'conexões'), at: 0 },
      { t: 'h1', text: linkedinLine(m.linkedin), at: 3 },
      { t: 'facts', items: [
        ...(m.linkedin.buses >= 1 ? [{ v: nf(m.linkedin.buses, 1), l: 'ônibus lotados de gente nova' }] : []),
        { v: nf(m.linkedin.posts), l: plural(m.linkedin.posts, 'post publicado', 'posts publicados') },
      ], at: 6 },
    ] });
  }

  scene({ tone: 'dark', kicker: `Seu arquétipo ${m.year}`, bars: 4, blocks: [
    { t: 'art', kind: 'crystal', height: 640, data: { tools }, at: 0 },
    { t: 'pre', text: L['archetype.pre'], at: 1 },
    { t: 'pre', text: 'Você é', at: 4 },
    { t: 'h1', text: m.persona.name, size: 'xl', at: 5 },
    ...(m.persona.traits.length ? [{ t: 'chips', items: m.persona.traits.slice(0, 4), at: 9 }] : []),
  ] });

  const shortUnit = (n) => ({ bilhões: 'bi', milhões: 'mi' })[compact(n).unit] ?? compact(n).unit;
  const cells = [
    g?.prs > 0 && { s: 'GitHub', v: `${nf(g.prs)} ${plural(g.prs, 'PR', 'PRs')}`, l: prRate(g.perBusinessDay) },
    g?.reviews > g?.prs && { s: 'Reviews', v: nf(g.reviews), l: 'mais do que PRs abertos' },
    t && { s: 'Tokens', v: `${compact(t.total).v} ${shortUnit(t.total)}`.trim(), l: claudeSince(t) ? `Claude só desde ${claudeSince(t)}` : t.readingText },
    g?.linesAdded > 0 && { s: 'Linhas', v: `+${compact(g.linesAdded).v} ${compact(g.linesAdded).unit}`.trim(), l: `${linesAnalogy(g.linesAdded)}, no papel` },
    g?.reposCreated > 0 && { s: 'Repos', v: `${g.reposCreated} ${plural(g.reposCreated, 'novo', 'novos')}`, l: g.reposTiny ? `${g.reposTiny} hibernando` : 'nenhum vazio' },
    a?.prompts > 0 && { s: 'Prompts', v: nf(a.prompts), l: `pico às ${hh(a.peakHour)}` },
    m.luma ? { s: 'Eventos', v: `${m.luma.events} ${plural(m.luma.events, 'crachá', 'crachás')}`, l: `${m.luma.hosted} no palco` } : t && { s: 'Pilha A4', v: t.stackText, l: t.heightCompare },
  ].filter(Boolean);
  scene({ tone: 'light', kicker: 'Seu resumo', bars: 4, blocks: [
    { t: 'card', label: `Career Wrapped ${m.year}`, name: m.persona.name, who: g?.login ? `@${g.login}` : '', cells, at: 0 },
    ...sub('summary.sub', 6),
  ] });

  let start = 0;
  for (const s of scenes) { s.from = start * BAR_FRAMES; s.frames = s.bars * BAR_FRAMES; start += s.bars; }
  return { fps: FPS, barFrames: BAR_FRAMES, year: m.year, totalBars: start, durationInFrames: start * BAR_FRAMES, music: 'music.wav', theme: { name: theme.name, ink: theme.ink }, scenes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = config();
  const src = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(src)) { console.error(`Não achei ${src}. Rode "wrapped collect" antes.`); process.exit(1); }
  const script = buildScript(JSON.parse(readFileSync(src, 'utf8')), loadTheme(cfg));
  const dir = join(cfg.outDir, 'video');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'props.json'), JSON.stringify(script, null, 2) + '\n');
  const starts = []; let b = 0; for (const s of script.scenes) { starts.push(b); b += s.bars; }
  writeFileSync(join(dir, 'music.wav'), synth(script.durationInFrames / FPS, starts));
  console.log(`roteiro: ${script.scenes.length} cenas, ${script.durationInFrames / FPS}s, tema "${script.theme.name}" → ${dir}`);
}
