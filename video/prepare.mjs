#!/usr/bin/env node
// Turns .wrapped/wrapped.json + .wrapped/theme.json into the video script (scenes, timed blocks,
// 3D art) and the soundtrack. All copy and colors are decided here; the Remotion side only
// animates what it gets. Same input, same output.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../core/lib.mjs';
import { nf, compact, linesAnalogy, plural, prRate, reviewsLine, linkedinLine, claudeSince, partialTokensNote, MONTH_NAMES } from '../core/analogies.mjs';
import { loadTheme, sceneColors, makeTheme, ensureContrast } from '../core/theme.mjs';
import { lines, compactCount, bandSize } from '../core/copy.mjs';
import { synth, BPM } from './music.mjs';

export const FPS = 30;
export const BAR_FRAMES = (60 / BPM) * 4 * FPS; // 60
const SHORT_BARS = 15;
const SHORT_ORDER = ['avenue', 'paper', 'podium', 'coins', 'band', 'clock', 'branches', 'crates', 'badges', 'network', 'tunnel', 'echo'];
const TOOL_IDS = { github: 'github', claude: 'claude', codex: 'codex', cursor: 'cursor', luma: 'luma', linkedin: 'linkedin' };
const TOOL_NAMES = { github: 'GitHub', claude: 'Claude', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' };

/** The single number that opens the video. */
function headline(m) {
  if (m.tokens?.total >= 1e6) { const c = compactCount(m.tokens.total); return { to: c.to, decimals: c.decimals, unit: `${c.unit} de tokens` }; }
  if (m.github?.contributions > 1) return { to: m.github.contributions, unit: 'contribuições' };
  if (m.ai?.prompts > 1) return { to: m.ai.prompts, unit: 'prompts' };
  if (m.luma?.events > 1) return { to: m.luma.events, unit: 'eventos' };
  return null;
}

/**
 * What the soundtrack needs to follow the picture: a mood per scene, the silences, and a cue for each
 * thing that lands on screen. Delays mirror the ones in video/src (frames at 30 fps).
 */
export function musicScore(script) {
  const sections = [], cues = [], breaks = [];
  let bar = 0;
  script.scenes.forEach((s, si) => {
    const at = (beat, frames = 0) => (s.from + beat * 15 + frames) / script.fps;
    sections.push({ bar, bars: s.bars, mood: s.mood });
    bar += s.bars;
    cues.push({ t: at(0), type: si ? 'cut' : 'boom' });
    if (s.break) breaks.push({ from: at(s.break[0]), to: at(s.break[1]) });
    if (s.stage.label) cues.push({ t: at(s.stage.labelAt ?? 5), type: 'pop' });
    if (s.stage.kind === 'podium') for (let i = 0; i < s.stage.data.count; i++) cues.push({ t: at(2 - i, 6), type: 'thump' });
    for (const b of s.blocks) {
      if (b.t === 'count') cues.push({ t: at(b.at), type: 'count' });
      if (b.t === 'year') [0, 5, 10, 15].forEach((d) => cues.push({ t: at(b.at, d + 4), type: 'thump' }));
      if (b.t === 'quote') cues.push({ t: at(b.at), type: 'typing', n: b.text.length, step: b.step / script.fps });
      if (b.t === 'card') cues.push({ t: at(b.at, 8), type: 'thump' });
      const step = { chips: 4, rows: 7, facts: 5, lines: 6 }[b.t];
      if (step) (b.items ?? b.rows).forEach((_, i) => cues.push({ t: at(b.at, i * step + 2), type: 'item', i }));
    }
  });
  return { sections, cues, breaks };
}

/** `short` keeps the opening, the two best scenes this person has, the archetype and the summary: 30 s. */
export function buildScript(m, theme = makeTheme(), { short = false } = {}) {
  const L = lines(m, theme);
  const hh = (h) => `${String(h).padStart(2, '0')}h`;
  const scenes = [];
  const scene = ({ tone, ...s }) => scenes.push({ ...sceneColors(theme, scenes.length, tone), ...s });
  const sourcesOk = Object.entries(m.sources).filter(([, s]) => s === 'ok').map(([k]) => k);
  const tools = sourcesOk.map((k) => TOOL_IDS[k]).filter(Boolean);
  const sub = (key, at) => (L[key] ? [{ t: 'sub', text: L[key], at }] : []);

  // Opens on the biggest number of the year, already on screen in frame 0 (that frame is the thumbnail).
  const hook = headline(m);
  scene({ tone: 'dark', kicker: 'Career Wrapped', mood: 'open', bars: 3, stage: { kind: 'arrival', data: { tools } }, layout: 'bottom', shots: [0, 2], blocks: [
    ...(hook ? [{ ...hook, t: 'count', hero: true, at: -2, out: 4 }] : []),
    { t: 'year', text: String(m.year), at: hook ? 4 : 0 },
    { t: 'h1', text: L['intro.h1'], at: hook ? 5 : 3 },
    ...sub('intro.sub', 8),
  ] });

  const g = m.github;
  // A scene only exists when its number does: nobody wants "0 PRs" in their recap.
  if (g?.prs > 0) {
    scene({ tone: 'dark', kicker: 'GitHub', mood: 'groove', bars: 2, enter: 'rise', layout: 'split', stage: { kind: 'branches', data: {} }, shots: [1], blocks: [
      { t: 'count', to: g.prs, unit: plural(g.prs, 'PR', 'PRs'), at: 0 },
      { t: 'h1', text: L['github.h1'], at: 2 },
    ] });
  }

  if (g?.contributions > 0) {
    const bd = g.busiestDay;
    const peak = g.months[g.peakMonth];
    scene({ tone: 'dark', kicker: 'Contribuições', mood: 'groove', bars: 3, enter: 'zoom', layout: 'split', shots: [1, 3],
      stage: { kind: 'avenue', data: { values: g.months, hi: g.peakMonth }, label: `${MONTH_NAMES[g.peakMonth]} · ${nf(peak)}` }, blocks: [
      { t: 'count', to: g.contributions, unit: plural(g.contributions, 'contribuição', 'contribuições'), at: 0 },
      { t: 'h1', text: L['contrib.h1'], at: 5 },
      ...(bd ? [{ t: 'sub', text: `Recorde em ${bd.date.split('-').reverse().slice(0, 2).join('/')}: ${bd.count} ${plural(bd.count, 'contribuição', 'contribuições')} num dia só.`, at: 9 }] : []),
    ] });
  }

  if (g?.topRepos.length) {
    scene({ tone: 'vivid', kicker: 'No repeat', mood: 'drive', bars: 2, enter: 'whip', layout: 'bottom', stage: { kind: 'podium', data: { count: g.topRepos.length } }, shots: [1], blocks: [
      { t: 'h1', text: g.topRepos.length > 1 ? `Seu top ${g.topRepos.length} do ano` : 'Seu repo do ano', at: 0 },
      { t: 'rows', rows: g.topRepos.map((r, i) => ({ a: String(i + 1), b: r.name, c: `${r.prs} ${plural(r.prs, 'PR', 'PRs')}` })), at: 1 },
      { t: 'sub', text: reviewsLine(g), at: 3 },
    ] });
  } else if (g?.reviews > 0) {
    scene({ tone: 'vivid', kicker: 'Reviews', mood: 'drive', bars: 2, enter: 'whip', layout: 'split', stage: { kind: 'branches', data: {} }, blocks: [
      { t: 'count', to: g.reviews, unit: plural(g.reviews, 'review', 'reviews'), at: 0 },
      { t: 'h1', text: 'Todo PR bom passou por alguém. Às vezes, por você.', at: 2 },
    ] });
  }

  if (g?.linesAdded > 0) {
    const la = compactCount(g.linesAdded), ld = compact(g.linesDeleted);
    scene({ tone: 'dark', kicker: 'Fábrica de código', mood: 'drive', bars: 2, enter: 'zoom', layout: 'split', stage: { kind: 'tunnel', data: { deleted: Math.min(0.5, g.linesDeleted / g.linesAdded) } }, shots: [1], blocks: [
      { t: 'count', to: la.to, decimals: la.decimals, prefix: '+', unit: `${la.unit} ${plural(g.linesAdded, 'linha', 'linhas')}`.trim(), at: 0 },
      { t: 'h1', text: L['factory.h1'], at: 2 },
      ...(g.linesDeleted ? [{ t: 'chips', items: [`−${[ld.v, ld.unit].filter(Boolean).join(' ')} ${plural(g.linesDeleted, 'apagada', 'apagadas')}, que também é programar`], at: 4 }] : []),
    ] });
  }

  if (g?.reposCreated > 0) {
    scene({ tone: 'light', kicker: 'Repos novos', mood: 'drive', bars: 2, layout: 'split', stage: { kind: 'crates', data: { count: g.reposCreated, tiny: g.reposTiny } }, shots: [1], blocks: [
      { t: 'count', to: g.reposCreated, unit: plural(g.reposCreated, 'repo criado', 'repos criados'), at: 0 },
      ...sub('repos.sub', 2),
      ...(g.languages.length ? [{ t: 'chips', items: g.languages.slice(0, 2).map((l) => `${l.name} ${l.pct}%`), at: 3 }] : []),
    ] });
  }

  const a = m.ai, t = m.tokens;
  if (a) {
    const parts = t?.parts ?? [];
    const roles = ['no vocal', 'na guitarra base'];
    const band = ['claude', 'codex', 'cursor'].filter((k) => sourcesOk.includes(k));
    const share = (k) => parts.find((p) => p.name === TOOL_NAMES[k])?.pct ?? 0;
    const front = band.slice().sort((x, y) => share(y) - share(x));
    scene({ tone: 'vivid', kicker: band.map((k) => TOOL_NAMES[k]).join(' · '), mood: 'chorus', bars: 3, enter: 'rise', layout: 'bottom', stage: { kind: 'band', data: { tools: front } }, shots: [1], blocks: [
      { t: 'h1', text: L['band.h1'], at: 0 },
      { t: 'lines', items: [
        ...parts.slice().sort((x, y) => y.pct - x.pct).map((p, i) => `${p.name} ${roles[i] ?? 'no backing vocal'}: ${p.pct}% dos tokens${p.name === 'Claude' && claudeSince(t) ? ` (desde ${claudeSince(t)})` : ''}`),
        ...(a.cursorLines ? [`Cursor, participação especial: ${nf(a.cursorLines)} linhas por IA`] : []),
      ], at: 4 },
    ] });

    if (a.prompts > 0) scene({ tone: 'dark', kicker: 'Prompts', mood: 'chorus', bars: 2, enter: 'whip', layout: 'split',
      stage: { kind: 'clock', data: { hours: a.hours ?? Array(24).fill(0).map((_, i) => (i === a.peakHour ? 1 : 0)), peak: a.peakHour }, label: `pico às ${hh(a.peakHour)}`, labelAt: 3 }, shots: [1, 3], blocks: [
      { t: 'count', to: a.prompts, unit: plural(a.prompts, 'prompt', 'prompts'), at: 0 },
      { t: 'h1', text: L['prompts.sub'] ?? `Pico às ${hh(a.peakHour)}.`, at: 2 },
    ] });

    if (a.topPrompt) {
      scene({ tone: 'light', kicker: 'Seu prompt mais repetido', mood: 'hush', bars: 2, layout: 'bottom', stage: { kind: 'echo', data: { count: a.topPrompt.count } }, shots: [1], blocks: [
        // Long prompts type faster, so the last letter always lands within three beats.
        { t: 'quote', text: a.topPrompt.text, step: Math.min(3, 45 / a.topPrompt.text.length), at: 0 },
        { t: 'h1', text: `${nf(a.topPrompt.count)} vezes.`, at: 3 },
        ...sub('quote.sub', 4),
      ] });
    }
  }

  if (t) {
    const c = compactCount(t.total);
    scene({ tone: 'vivid', kicker: 'Tokens', mood: 'chorus', bars: 3, enter: 'zoom', layout: 'split', stage: { kind: 'coins', data: {} }, shots: [1, 3], blocks: [
      { t: 'count', to: c.to, decimals: c.decimals, unit: c.unit.endsWith('ões') ? `${c.unit} de tokens` : `${c.unit} tokens`.trim(), at: 0 },
      { t: 'h1', text: L['tokens.h1'], at: 2 },
      ...sub('tokens.sub', 5),
      ...(claudeSince(t) ? [{ t: 'sub', text: partialTokensNote(t), at: 7 }] : []),
    ] });

    scene({ tone: 'dark', kicker: 'Tudo impresso em A4', mood: 'chorus', bars: 2, enter: 'rise', layout: 'bottom', stage: { kind: 'paper', data: { stackM: t.stackM, unitM: 98 } }, shots: [1, 3], blocks: [
      { t: 'h1', text: L['a4.h1'], at: 2 },
    ] });
  }

  if (m.luma) {
    scene({ tone: 'dark', kicker: 'Eventos', mood: 'drive', bars: L['luma.sub'] ? 3 : 2, enter: 'whip', layout: 'split', stage: { kind: 'badges', data: { count: m.luma.events, hosted: m.luma.hosted } }, shots: [1], blocks: [
      { t: 'count', to: m.luma.events, unit: plural(m.luma.events, 'crachá', 'crachás'), at: 0 },
      { t: 'h1', text: L['luma.h1'], at: 2 },
      ...sub('luma.sub', 4),
      ...(m.luma.list.length ? [{ t: 'chips', items: m.luma.list.slice(0, 3).map((e) => (e.name.length > 34 ? `${e.name.slice(0, 33)}…` : e.name)), at: 5 }] : []),
    ] });
  }
  if (m.linkedin?.newConnections > 0) {
    const buses = m.linkedin.buses;
    scene({ tone: 'light', kicker: 'LinkedIn', mood: 'drive', bars: 2, layout: 'split', stage: { kind: 'network', data: { count: m.linkedin.newConnections } }, shots: [1], blocks: [
      { t: 'count', to: m.linkedin.newConnections, prefix: '+', unit: plural(m.linkedin.newConnections, 'conexão', 'conexões'), at: 0 },
      { t: 'h1', text: linkedinLine(m.linkedin), at: 2 },
      ...(buses >= 1 ? [{ t: 'sub', text: `${nf(buses, 1)} ônibus de gente nova.`, at: 4 }] : []),
    ] });
  }

  // The climax: tools fall into the crystal, the music stops, it breaks and the title is inside.
  scene({ tone: 'dark', kicker: `Seu arquétipo ${m.year}`, mood: 'reveal', bars: 4, enter: 'cut', stage: { kind: 'reveal', data: { tools } }, layout: 'bottom', break: [4, 6], shots: [2, 5, 6.4], blocks: [
    { t: 'h1', text: L['archetype.pre'], at: 0, out: 4 },
    { t: 'pre', text: 'Você é', at: 6 },
    { t: 'h1', text: m.persona.name, size: 'xl', at: 6 },
    ...(m.persona.traits.length ? [{ t: 'chips', items: m.persona.traits.slice(0, 4), at: 10 }] : []),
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
  scene({ tone: 'light', kicker: 'Seu resumo', mood: 'finale', bars: 3, enter: 'rise', stage: { kind: 'party', data: { tools } }, blocks: [
    { t: 'card', label: `Career Wrapped ${m.year}`, name: m.persona.name, who: g?.login ? `@${g.login}` : '', cells, at: 0 },
    ...sub('summary.sub', 4),
  ] });

  // The summary card is printed in the scene's ink, so its labels need their own contrast check.
  const last = scenes.at(-1);
  Object.assign(last.blocks[0], { hi: ensureContrast(last.accent, last.fg, 4.5), alt: ensureContrast(last.palette[1], last.fg, 4.5) });

  if (short) {
    const middle = scenes.slice(1, -2), keep = new Set([scenes[0], ...scenes.slice(-2)]);
    let left = SHORT_BARS - [...keep].reduce((n, s) => n + s.bars, 0);
    for (const kind of SHORT_ORDER) {
      const s = middle.find((x) => x.stage.kind === kind && !keep.has(x));
      if (s && s.bars <= left) { keep.add(s); left -= s.bars; }
    }
    scenes.splice(0, scenes.length, ...scenes.filter((s) => keep.has(s)));
  }

  let start = 0;
  for (const s of scenes) { s.from = start * BAR_FRAMES; s.frames = s.bars * BAR_FRAMES; start += s.bars; }
  return { fps: FPS, barFrames: BAR_FRAMES, year: m.year, totalBars: start, durationInFrames: start * BAR_FRAMES, music: 'music.wav', theme: { name: theme.name, ink: theme.ink }, scenes };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const cfg = config();
  const src = join(cfg.outDir, 'wrapped.json');
  if (!existsSync(src)) { console.error(`Não achei ${src}. Rode "wrapped collect" antes.`); process.exit(1); }
  const short = Boolean(cfg.args.short);
  const script = buildScript(JSON.parse(readFileSync(src, 'utf8')), loadTheme(cfg), { short });
  const dir = join(cfg.outDir, short ? 'video-30s' : 'video');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'props.json'), JSON.stringify(script, null, 2) + '\n');
  writeFileSync(join(dir, 'music.wav'), synth(script.durationInFrames / FPS, musicScore(script)));
  console.log(`roteiro: ${script.scenes.length} cenas, ${script.durationInFrames / FPS}s, tema "${script.theme.name}" → ${dir}`);
}
