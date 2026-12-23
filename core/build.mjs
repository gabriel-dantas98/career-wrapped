#!/usr/bin/env node
// Reads .wrapped/data/*.json, computes the stories deterministically and writes
// .wrapped/wrapped.json (the numbers) and .wrapped/index.html (the stories).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './lib.mjs';
import { nf, compact, tokenAnalogies, linesAnalogy, perBusinessDay, hourPersona, plural, prRate, isSoloist, reviewsLine, fridayNote, medianPrNote, lumaLine, linkedinLine, claudeSince, partialTokensNote, NIGHT_OWL_PCT, MONTHS, MONTH_NAMES, REF } from './analogies.mjs';

const cfg = config();
const showPrivate = cfg.args['show-private'] === true;
const load = (s) => {
  const f = join(cfg.dataDir, `${s}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { source: s, status: 'missing', reason: 'coletor não rodou' };
};
const src = Object.fromEntries(['github', 'claude', 'codex', 'cursor', 'linkedin', 'luma'].map((s) => [s, load(s)]));
const ok = (s) => src[s].status === 'ok';
const argmax = (arr) => arr.reduce((best, v, i) => (v > arr[best] ? i : best), 0);
const sumArr = (...arrs) => arrs[0].map((_, i) => arrs.reduce((a, x) => a + (x?.[i] ?? 0), 0));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// ---------- metrics ----------
const m = { year: cfg.year, sources: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.status])) };

if (ok('github')) {
  const g = src.github;
  const prs = Math.max(g.prs.found, g.totals.pullRequests);
  m.github = {
    login: g.login, prs, merged: g.prs.merged, fridayMerges: g.prs.fridayMerges,
    perBusinessDay: perBusinessDay(prs, cfg.year),
    contributions: g.totals.contributions, reviews: g.totals.reviews, issues: g.totals.issues,
    months: g.months, peakMonth: argmax(g.months),
    busiestDay: g.busiestDay,
    topRepos: g.topRepos.slice(0, 3).map((r) => ({ name: r.private && !showPrivate ? 'repo privado' : r.name.split('/')[1], prs: r.prs })),
    reposCreated: g.totals.reposCreated, reposTiny: g.totals.reposCreatedTiny,
    linesAdded: g.prs.additionsWithoutHuge ?? g.prs.additions, linesDeleted: g.prs.deletionsWithoutHuge ?? g.prs.deletions,
    hugePrs: g.prs.hugePrs ?? 0, hugeLines: g.prs.additions - (g.prs.additionsWithoutHuge ?? g.prs.additions),
    medianPr: g.prs.medianAdditions ?? null,
    languages: g.languages,
    prPeakHour: argmax(g.prs.hours),
  };
}

// Prompts older than the oldest transcript mean Claude Code already deleted part of the year's tokens.
// Someone who only started using it mid-year has no such prompts, so their total is complete.
function claudePartialFrom() {
  const from = src.claude.tokens?.coverage?.from, first = src.claude.prompts?.firstAt;
  if (!ok('claude') || !from || !first || new Date(from) - new Date(first) < 3 * 864e5) return null;
  const d = new Date(from);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
    claudePartialFrom: claudePartialFrom(),
    claudeCoverageFrom: src.claude.tokens?.coverage?.from ?? null,
    ...tokenAnalogies(totalTokens),
  };
}

if (ok('claude') || ok('codex') || ok('cursor')) {
  const cl = src.claude, cx = src.codex, cu = src.cursor;
  const promptHours = sumArr(cl.prompts?.hours ?? Array(24).fill(0), cx.hours ?? Array(24).fill(0));
  const peak = argmax(promptHours);
  const night = [22, 23, 0, 1, 2, 3].reduce((a, h) => a + promptHours[h], 0);
  const top = [cl.prompts?.top, cx.prompts?.top].filter(Boolean).sort((a, b) => b.count - a.count)[0] ?? null;
  m.ai = {
    prompts: (cl.prompts?.total ?? 0) + (cx.prompts?.total ?? 0),
    claudePrompts: cl.prompts?.total ?? 0, claudeDays: cl.prompts?.activeDays ?? 0, claudeProjects: cl.prompts?.projects ?? 0,
    codexThreads: cx.threads ?? 0, codexProjects: cx.projects ?? 0,
    cursorLines: cu.aiLines ?? 0, cursorAiPct: ok('cursor') ? pct(cu.scoredCommits.aiAdded, cu.scoredCommits.added) : null,
    cursorCoverage: cu.coverage ?? null,
    peakHour: peak, hours: promptHours, nightPct: pct(night, promptHours.reduce((a, b) => a + b, 0)),
    topPrompt: top,
    favModel: [...(cl.models ?? []), ...(cx.models ?? [])].sort((a, b) => b.count - a.count)[0]?.key ?? null,
  };
}

if (ok('luma')) m.luma = { events: src.luma.events.length, hosted: src.luma.hostedCount, list: [...src.luma.events.filter((e) => e.hosted), ...src.luma.events.filter((e) => !e.hosted).reverse()].slice(0, 4).sort((a, b) => a.date.localeCompare(b.date)) };
if (ok('linkedin')) m.linkedin = { ...src.linkedin, buses: src.linkedin.newConnections / REF.busSeats };

// Archetype: fixed rules, first match wins for the noun, then adjectives.
function archetype() {
  const traits = [];
  let noun = 'O Construtor';
  if (m.tokens && m.tokens.total >= 1e9) noun = 'O Maestro de Agentes';
  else if (m.github && m.github.reposCreated >= 12) noun = 'O Colecionador de Repos';
  else if (m.github && m.github.prs >= 200) noun = 'A Fábrica de PRs';
  let adj = '';
  if (m.ai && m.ai.nightPct >= NIGHT_OWL_PCT) adj = 'da Madrugada';
  else if (m.github && m.github.fridayMerges >= 20) adj = 'Sem Medo de Sexta';
  if (m.github && (m.github.prs || m.github.reviews)) traits.push(isSoloist(m.github) ? 'Solista de PR · GitHub' : 'Porteiro de PR · GitHub');
  if (m.github?.reposCreated >= 12) traits.push(`${m.github.reposCreated} repos novos · GitHub`);
  if (m.tokens) traits.push(`Líder de banda · ${m.tokens.parts.map((p) => p.name).join(', ')}${ok('cursor') ? ', Cursor' : ''}`);
  if (m.ai?.nightPct >= NIGHT_OWL_PCT) traits.push(`${m.ai.nightPct}% dos prompts depois das 22h`);
  if (m.github?.fridayMerges >= 20) traits.push(`${m.github.fridayMerges} merges numa sexta`);
  if (m.luma) traits.push(m.luma.hosted > 0 ? `Mic na mão · Luma` : `${m.luma.events} ${plural(m.luma.events, 'crachá', 'crachás')} · Luma`);
  if (m.linkedin) traits.push(`Thread em público · LinkedIn`);
  return { name: [noun, adj].filter(Boolean).join(' '), traits };
}
m.persona = archetype();

writeFileSync(join(cfg.outDir, 'wrapped.json'), JSON.stringify(m, null, 2) + '\n');

// ---------- rendering ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hh = (h) => `${String(h).padStart(2, '0')}h`;

function shell({ bg, fg, kicker, accent, body }) {
  return { bg, fg, html: `<div class="kick" style="color:${accent}"><span>${esc(kicker)}</span><span>${cfg.year}</span></div>${body}` };
}
const big = (v, unit, accent) => `<div class="big"><span class="num" style="color:${accent}">${esc(v)}</span>${unit ? `<span class="unit">${esc(unit)}</span>` : ''}</div>`;
const facts = (items, card, valColor, labelColor) => `<div class="facts">${items.map((f) => `<div class="fact" style="${card}"><span class="fv" style="color:${valColor}">${esc(f.v)}</span><span class="fl" style="color:${labelColor}">${esc(f.l)}</span></div>`).join('')}</div>`;
const locked = (name, how, reason) => `<div class="locked"><h1>${esc(name)} ainda não conectado</h1><p>${esc(reason ?? '')}</p><p class="how">${esc(how ?? '')}</p></div>`;

const bibles = (t) => t.biggestSession * REF.wordsPerToken / REF.bibleWords;

const stories = [];
const connected = Object.entries(m.sources).filter(([, s]) => s === 'ok').map(([k]) => ({ github: 'GitHub', claude: 'Claude', codex: 'Codex', cursor: 'Cursor', linkedin: 'LinkedIn', luma: 'Luma' })[k]);

stories.push(shell({ bg: '#2340FF', fg: '#F2F7FF', accent: '#7FE3D0', kicker: 'Career Wrapped', body: `
  <div class="spacer"></div>
  <div class="year">${cfg.year}</div>
  <h1>Seu ano teve mais episódios que série coreana. Bora maratonar?</h1>
  <p class="sub">${esc(connected.join(', '))} no mesmo roteiro. Toque para avançar.</p>` }));

if (m.github) {
  const g = m.github, max = Math.max(...g.months, 1);
  stories.push(shell({ bg: '#0B1B4D', fg: '#F2F7FF', accent: '#7FE3D0', kicker: 'GitHub', body: `
    ${g.prs ? `<p class="pre">Você abriu</p>${big(nf(g.prs), plural(g.prs, 'PR', 'PRs'), '#7FE3D0')}
    <h1>Dá ${prRate(g.perBusinessDay)}. ${g.perBusinessDay >= 1 ? 'Mais pontual que o café.' : 'Com folga pro café.'}</h1>
    ${g.merged ? `<p class="sub">${nf(g.merged)} ${plural(g.merged, 'entrou', 'entraram')}. ${nf(g.fridayMerges)} ${fridayNote(g.fridayMerges)}.</p>` : ''}` : ''}
    <div class="label">Contribuições por mês · ${nf(g.contributions)} no ano</div>
    <div class="bars">${g.months.map((v, i) => `<div class="bar"><div style="height:${Math.round((v / max) * 88)}px;background:${i === g.peakMonth ? '#7FE3D0' : '#2340FF'}"></div><span>${MONTHS[i]}</span></div>`).join('')}</div>
    ${g.contributions ? `<p class="sub">${MONTH_NAMES[g.peakMonth][0].toUpperCase() + MONTH_NAMES[g.peakMonth].slice(1)}: o mês em que o gráfico virou prédio.${g.busiestDay ? ` Recorde em ${g.busiestDay.date.split('-').reverse().slice(0, 2).join('/')}: ${g.busiestDay.count} ${plural(g.busiestDay.count, 'contribuição', 'contribuições')} num dia.` : ''}</p>` : ''}
    ${g.topRepos.length ? `<div class="label">${g.topRepos.length > 1 ? `Seu top ${g.topRepos.length}` : 'Seu repo'} no repeat</div>` : ''}
    ${g.topRepos.map((r, i) => `<div class="row"><b>${i + 1}</b><span>${esc(r.name)}</span><em>${r.prs} ${plural(r.prs, 'PR', 'PRs')}</em></div>`).join('')}
    <p class="sub">${reviewsLine(g)}</p>` }));

  if (g.linesAdded || g.reposCreated) stories.push(shell({ bg: '#0E3B43', fg: '#EAFBF7', accent: '#7FE3D0', kicker: 'Fábrica de código', body: `
    ${big('+' + compact(g.linesAdded).v, compact(g.linesAdded).unit + ' linhas', '#7FE3D0')}
    ${g.linesDeleted ? `<p class="sub">e −${compact(g.linesDeleted).v} ${compact(g.linesDeleted).unit} apagadas. Apagar também é programar.</p>` : ''}
    <h1>Impresso, dá ${linesAnalogy(g.linesAdded)}. Com menos personagens e mais <code>TODO</code>.</h1>
    ${g.hugePrs ? `<p class="sub">Fora ${g.hugePrs} ${plural(g.hugePrs, 'PR monstro que soma', 'PRs monstro que somam')} +${compact(g.hugeLines).v} ${compact(g.hugeLines).unit}. Lockfile, dataset ou coragem: a gente nem contou.</p>` : ''}
    ${facts([
      ...(g.reposCreated ? [{ v: `${nf(g.reposCreated)} ${plural(g.reposCreated, 'repo', 'repos')}`, l: `no ano. ${g.reposTiny ? `${g.reposTiny} ainda quase ${plural(g.reposTiny, 'vazio: ideia', 'vazios: ideias')} hibernando` : 'Nenhum ficou vazio na gaveta'}` }] : []),
      ...(g.prs && g.medianPr != null ? [{ v: `${nf(g.medianPr)} ${plural(g.medianPr, 'linha', 'linhas')}`, l: medianPrNote(g.medianPr) }] : []),
      ...g.languages.slice(0, 2).map((l, i) => ({ v: `${l.name} ${l.pct}%`, l: i === 0 ? 'na frente, segundo os commits' : 'no retrovisor' })),
    ], 'border:1.5px solid #3F7A80', '#7FE3D0', '#D3F2EB')}` }));
}

if (m.ai) {
  const a = m.ai, hp = hourPersona(a.peakHour);
  const parts = m.tokens?.parts ?? [];
  const colors = { Claude: ['#0B1B4D', '#F2F7FF'], Codex: ['#F2F7FF', '#0B1B4D'] };
  const roles = ['vocal', 'guitarra base'];
  stories.push(shell({ bg: '#7FE3D0', fg: '#0B1B4D', accent: '#0B1B4D', kicker: 'Claude · Codex · Cursor', body: `
    <h1 class="h-lg">Você não programou sozinho. ${['claude', 'codex', 'cursor'].filter(ok).length > 1 ? 'Montou uma banda' : 'Formou uma dupla'}.</h1>
    ${parts.length ? `<div class="split">${parts.map((p) => `<div style="width:${Math.max(p.pct, 8)}%;background:${colors[p.name][0]};color:${colors[p.name][1]}">${p.pct}%</div>`).join('')}</div>
    <div class="legend">${parts.slice().sort((x, y) => y.pct - x.pct).map((p, i) => `<div><i style="background:${colors[p.name][0]}"></i><b>${p.name}</b> ${roles[i]}: ${p.pct}% dos tokens${p.name === 'Claude' && claudeSince(m.tokens) ? ` (desde ${claudeSince(m.tokens)})` : ''}</div>`).join('')}
    ${a.cursorLines ? `<div><i style="background:#2340FF"></i><b>Cursor</b> participação especial: ${nf(a.cursorLines)} linhas escritas por IA</div>` : ''}</div>` : ''}
    ${facts([
      { v: nf(a.prompts), l: `${plural(a.prompts, 'prompt', 'prompts')}.${a.claudeDays ? ` ${nf(a.claudePrompts / a.claudeDays)} por dia ativo no Claude Code` : ''}` },
      { v: hh(a.peakHour), l: `horário de pico, no ${hp.label}. ${hp.joke}` },
      ...(a.codexThreads ? [{ v: nf(a.codexThreads), l: `${plural(a.codexThreads, 'thread', 'threads')} no Codex, em ${nf(a.codexProjects)} ${plural(a.codexProjects, 'pasta', 'pastas diferentes')}` }] : []),
      { v: a.cursorAiPct != null ? `${a.cursorAiPct}%` : nf(a.claudeProjects), l: a.cursorAiPct != null ? 'das linhas nos commits rastreados pelo Cursor vieram de IA' : 'projetos no Claude Code' },
    ], 'background:#0B1B4D', '#7FE3D0', '#D6E2FF')}
    ${a.topPrompt ? `<div class="quote"><div class="label">Seu prompt mais repetido</div><div class="q">“${esc(a.topPrompt.text)}”</div><div>${a.topPrompt.count} vezes. Se funcionou na primeira, por que mudar?</div></div>` : ''}` }));
}

if (m.tokens) {
  const t = m.tokens, c = compact(t.total);
  const maxM = Math.max(...t.bars.map((b) => b.m));
  stories.push(shell({ bg: '#2340FF', fg: '#F2F7FF', accent: '#7FE3D0', kicker: 'Tokens', body: `
    <p class="pre">Você e ${['claude', 'codex', 'cursor'].filter(ok).length > 1 ? 'a banda' : 'a IA'} gastaram</p>${big(c.v, c.unit.endsWith('ões') ? `${c.unit} de tokens` : `${c.unit} tokens`.trim(), '#7FE3D0')}
    <h1>Isso dá ${esc(t.harryPotterText)}. Só que com mais stack trace.</h1>
    ${claudeSince(t) ? `<p class="sub">${partialTokensNote(t)}</p>` : ''}
    <div class="heights">${t.bars.map((b, i) => `<div class="hcol"><div class="hbar" style="height:${Math.max(6, Math.round((b.m / maxM) * 140))}px;background:${i === t.bars.length - 1 ? '#0B1B4D' : '#7FE3D0'}"></div><span>${esc(b.name)}<br><b>${b.m >= 1000 ? nf(b.m / 1000, 1) + ' km' : nf(b.m, b.m < 10 ? 1 : 0) + ' m'}</b></span></div>`).join('')}</div>
    <p class="sub">Tudo impresso em A4: uma pilha de ${esc(t.stackText)}, ${esc(t.heightCompare)}.</p>
    ${facts([
      { v: t.readingText.replace(' lendo sem parar', ''), l: 'lendo sem parar, nem pra dormir, pra ler tudo isso' },
      { v: compact(t.biggestSession).v + ' ' + compact(t.biggestSession).unit, l: `na maior sessão.${bibles(t) >= 2 ? ` ${nf(bibles(t))} Bíblias numa conversa só` : ''}` },
      ...(t.claudeCacheReadPct != null ? [{ v: `${t.claudeCacheReadPct}% cache`, l: 'dos tokens do Claude vieram do cache. Reciclagem nota 10' }] : []),
      ...(t.claudeOutput ? [{ v: compact(t.claudeOutput).v + ' ' + compact(t.claudeOutput).unit, l: 'tokens escritos pelo Claude. O resto foi leitura' }] : []),
    ], 'background:#0B1B4D', '#7FE3D0', '#D6E2FF')}` }));
}

stories.push(m.luma
  ? shell({ bg: '#4B32E0', fg: '#F4F2FF', accent: '#C9F2FF', kicker: 'Luma', body: `${big(nf(m.luma.events), plural(m.luma.events, 'crachá', 'crachás'), '#C9F2FF')}
      <h1>${lumaLine(m.luma)}</h1>
      ${m.luma.list.map((e) => `<div class="ticket"><b>${e.date.slice(8, 10)}/${e.date.slice(5, 7)}</b><span>${esc(e.name)}${e.hosted ? ' · no palco' : ''}</span></div>`).join('')}` })
  : shell({ bg: '#4B32E0', fg: '#F4F2FF', accent: '#C9F2FF', kicker: 'Luma', body: locked('Luma', src.luma.howTo, src.luma.reason) }));

stories.push(m.linkedin
  ? shell({ bg: '#DDF1FF', fg: '#0B1B4D', accent: '#0A66C2', kicker: 'LinkedIn', body: `${big('+' + nf(m.linkedin.newConnections), 'conexões', '#0A66C2')}
      <h1>${linkedinLine(m.linkedin)}</h1>
      ${facts([
        ...(m.linkedin.buses >= 1 ? [{ v: nf(m.linkedin.buses, 1), l: 'ônibus lotados de gente nova' }] : []),
        { v: nf(m.linkedin.posts), l: 'posts publicados' },
        { v: nf(m.linkedin.recommendationsReceived), l: 'recomendações. Raras como deploy de sexta sem incidente' },
      ], 'background:#FFFFFF', '#0A66C2', '#23336B')}` })
  : shell({ bg: '#DDF1FF', fg: '#0B1B4D', accent: '#0A66C2', kicker: 'LinkedIn', body: locked('LinkedIn', src.linkedin.howTo, src.linkedin.reason) }));

stories.push(shell({ bg: '#060E2E', fg: '#F2F7FF', accent: '#7FE3D0', kicker: `Seu arquétipo ${cfg.year}`, body: `
  <svg aria-hidden="true" viewBox="0 0 346 250" class="orb"><circle cx="173" cy="125" r="118" fill="#2340FF"/><path d="M173 7 A118 118 0 0 1 173 243 Z" fill="#7FE3D0"/><circle cx="173" cy="125" r="56" fill="#060E2E"/><circle cx="200" cy="100" r="14" fill="#DDF1FF"/></svg>
  <p class="pre">Você é</p><h1 class="h-xl">${esc(m.persona.name)}</h1>
  <div class="chips">${m.persona.traits.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` }));

const shortUnit = (n) => ({ bilhões: 'bi', milhões: 'mi' })[compact(n).unit] ?? compact(n).unit;
const shareCells = [
  m.github?.prs > 0 && { s: 'GitHub', v: `${nf(m.github.prs)} ${plural(m.github.prs, 'PR', 'PRs')}`, l: prRate(m.github.perBusinessDay) },
  m.github?.reviews > m.github?.prs && { s: 'Reviews', v: nf(m.github.reviews), l: 'mais do que PRs abertos' },
  m.tokens && { s: 'Tokens', v: `${compact(m.tokens.total).v} ${shortUnit(m.tokens.total)}`, l: claudeSince(m.tokens) ? `Claude só desde ${claudeSince(m.tokens)}` : m.tokens.harryPotterText },
  m.github?.linesAdded > 0 && { s: 'Linhas', v: `+${compact(m.github.linesAdded).v} ${compact(m.github.linesAdded).unit}`, l: `${linesAnalogy(m.github.linesAdded)}, no papel` },
  m.github?.reposCreated > 0 && { s: 'Repos', v: `${m.github.reposCreated} ${plural(m.github.reposCreated, 'novo', 'novos')}`, l: m.github.reposTiny ? `${m.github.reposTiny} hibernando` : 'nenhum vazio' },
  m.ai && { s: 'Prompts', v: nf(m.ai.prompts), l: `pico às ${hh(m.ai.peakHour)}` },
  m.luma ? { s: 'Luma', v: `${m.luma.events} ${plural(m.luma.events, 'crachá', 'crachás')}`, l: `${m.luma.hosted} no palco` } : m.linkedin ? { s: 'LinkedIn', v: `+${nf(m.linkedin.newConnections)}`, l: 'conexões' } : m.tokens && { s: 'Pilha A4', v: m.tokens.stackText, l: m.tokens.heightCompare },
].filter(Boolean);
stories.push({ bg: '#EEF4FF', fg: '#0B1B4D', html: `<div class="kick" style="color:#3A4A7A"><span>Seu resumo</span><span>${cfg.year}</span></div>
  <div class="card" id="share"><svg aria-hidden="true" viewBox="0 0 160 160" class="corner"><circle cx="80" cy="80" r="78" fill="#7FE3D0"/><circle cx="80" cy="80" r="36" fill="#2340FF"/></svg>
  <div class="label" style="color:#D6E2FF">Career Wrapped ${cfg.year}</div><div class="cname">${esc(m.persona.name)}</div><div class="who">@${esc(m.github?.login ?? '')}</div>
  <div class="grid">${shareCells.map((c) => `<div><span class="cs">${esc(c.s)}</span><span class="cv">${esc(c.v)}</span><span class="cl">${esc(c.l)}</span></div>`).join('')}</div></div>
  <p class="sub" style="color:#3A4A7A">Tire um print deste card para postar. Nada aqui saiu do seu computador.</p>` });

const css = `*{box-sizing:border-box}body{margin:0;background:#0A0F24;font-family:Inter,system-ui,sans-serif;display:flex;justify-content:center;min-height:100vh}
.phone{width:min(100vw,430px);height:min(100vh,900px);position:relative;overflow:hidden}
.story{position:absolute;inset:0;padding:20px 22px 28px;display:none;flex-direction:column;gap:16px;overflow:hidden}.story.on{display:flex}
.prog{display:grid;gap:4px}.prog i{height:3px;border-radius:2px;background:currentColor;opacity:.3}.prog i.f{opacity:1}
.kick{display:flex;justify-content:space-between;font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
h1{margin:0;font-family:'Space Grotesk',sans-serif;font-size:26px;line-height:1.1}.h-lg{font-size:34px}.h-xl{font-size:44px;line-height:1}
.year{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:120px;line-height:.85;letter-spacing:-.04em}
.spacer{flex:1}.pre{margin:0;font-size:15px;opacity:.85}.sub{margin:0;font-size:14px;line-height:1.4;opacity:.9}
.big{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.num{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:88px;line-height:.9;letter-spacing:-.04em}.unit{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:22px}
.label{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
.bars{display:flex;align-items:flex-end;gap:5px;height:104px}.bar{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10px}.bar div{width:100%;border-radius:4px}
.row{display:flex;gap:12px;align-items:baseline;border-bottom:1px solid rgba(184,198,240,.25);padding-bottom:6px}.row b{color:#7FE3D0;font-family:'Space Grotesk',sans-serif;font-size:18px}.row span{flex:1;font-weight:600}.row em{font-style:normal;font-size:13px;opacity:.8}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.fact{border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:4px}.fv{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:22px;line-height:1}.fl{font-size:12px;line-height:1.35}
.split{display:flex;height:60px;border-radius:14px;overflow:hidden}.split div{display:flex;align-items:flex-end;padding:8px 10px;font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:18px}
.legend{display:flex;flex-direction:column;gap:6px;font-size:13px}.legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:8px;vertical-align:-1px}
.quote{background:#F2F7FF;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:6px;font-size:13px}.q{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:22px;line-height:1.15}
.heights{display:flex;align-items:flex-end;gap:14px;height:180px}.hcol{display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;font-size:12px;text-align:center}.hbar{width:44px;border-radius:4px}
.ticket{display:flex;gap:12px;background:#F4F2FF;color:#1A1150;border-radius:12px;padding:10px 12px}.ticket b{font-family:'Space Grotesk',sans-serif}
.locked{margin:auto 0;display:flex;flex-direction:column;gap:12px;border:2px dashed currentColor;border-radius:20px;padding:22px}.locked p{margin:0;font-size:14px;line-height:1.4}.locked .how{opacity:.85}
.orb{width:100%;max-height:240px}.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}.chips span{border:1.5px solid #7FE3D0;color:#7FE3D0;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600}
.card{background:#2340FF;color:#F2F7FF;border-radius:24px;padding:22px;display:flex;flex-direction:column;gap:10px;position:relative;overflow:hidden}.corner{position:absolute;right:-78px;top:-78px;width:150px}
.cname{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:28px;line-height:1.05;position:relative}.who{font-size:14px;color:#D6E2FF}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:6px}.grid div{display:flex;flex-direction:column;gap:2px;border-top:1px solid rgba(242,247,255,.35);padding-top:8px}
.cs{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#C9D6FF}.cv{font-family:'Space Grotesk',sans-serif;font-weight:700;font-size:22px;line-height:1.05}.cl{font-size:12px;color:#D6E2FF}
code{font-size:.85em}.nav{position:absolute;top:60px;bottom:0;width:50%;background:none;border:0;cursor:pointer}.nav.prev{left:0}.nav.next{right:0}
.nav:focus-visible{outline:2px solid #7FE3D0;outline-offset:-4px}`;

const total = stories.length;
const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Career Wrapped ${cfg.year}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${css}</style></head><body><main class="phone">
${stories.map((s, i) => `<section class="story${i === 0 ? ' on' : ''}" style="background:${s.bg};color:${s.fg}" aria-label="Story ${i + 1} de ${total}">
<div class="prog" style="grid-template-columns:repeat(${total},minmax(0,1fr))">${Array.from({ length: total }, (_, k) => `<i class="${k <= i ? 'f' : ''}"></i>`).join('')}</div>
${s.html}</section>`).join('\n')}
<button class="nav prev" aria-label="Story anterior"></button><button class="nav next" aria-label="Próximo story"></button>
</main><script>
const s=[...document.querySelectorAll('.story')];let i=0;const go=(d)=>{s[i].classList.remove('on');i=Math.max(0,Math.min(s.length-1,i+d));s[i].classList.add('on');};
document.querySelector('.prev').onclick=()=>go(-1);document.querySelector('.next').onclick=()=>go(1);
document.addEventListener('keydown',(e)=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1);});
</script></body></html>
`;
writeFileSync(join(cfg.outDir, 'index.html'), html);
console.log(`[build] ${total} stories -> ${join(cfg.outDir, 'index.html')}`);
console.log(`[build] métricas -> ${join(cfg.outDir, 'wrapped.json')}`);
