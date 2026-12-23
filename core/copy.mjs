// Fallback copy for direct CLI use without an editorial plan. Modes in theme.json:
//   geek2026 — references from refs/<year>.json, each line computed from the person's numbers;
//   classic  — timeless analogies (Harry Potter, Guerra e Paz, Torre Eiffel);
//   free     — the agent writes its own lines into theme.json `copy`; anything missing falls back to geek2026.
// Same metrics + same theme = same text.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waterScale } from './ai.mjs';
import { compileStory, LIMITS } from './story.mjs';
import { narrative } from './narratives.mjs';
import themes from '../refs/themes.json' with { type: 'json' };
import { nf, compact, linesAnalogy, plural, prRate, nightLine, lumaLine, NIGHT_OWL_PCT, MONTH_NAMES } from './analogies.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const COPY_KEYS = ['intro.h1', 'intro.sub', 'github.h1', 'contrib.h1', 'factory.h1', 'repos.sub', 'band.h1', 'prompts.sub', 'tokens.h1', 'tokens.sub', 'a4.h1', 'luma.h1', 'luma.sub', 'quote.sub', 'archetype.pre', 'summary.sub'];
export { LIMITS };

export function loadRefs(year) {
  const f = join(here, '..', 'refs', `${year}.json`);
  if (!existsSync(f)) return null;
  const data = JSON.parse(readFileSync(f, 'utf8'));
  return Object.fromEntries(data.refs.map((r) => [r.id, r]));
}

const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

/** AI tools that showed up this year: one is a duo, two or more are a band. */
const bandSize = (m) => ['claude', 'codex', 'cursor'].filter((k) => m.sources?.[k] === 'ok').length;

function classic(m) {
  const g = m.github, t = m.tokens, a = m.ai;
  return {
    'intro.h1': 'Seu ano teve mais episódios que série coreana.',
    'intro.sub': 'Aumenta o som. Bora maratonar.',
    'github.h1': g && `Dá ${prRate(g.perBusinessDay)}. ${g.perBusinessDay >= 1 ? 'Mais pontual que o café.' : 'Com folga pro café.'}`,
    'contrib.h1': g?.peakMonth != null && `${cap(MONTH_NAMES[g.peakMonth])}: o mês em que o gráfico virou prédio.`,
    'factory.h1': g && `Impresso, dá ${linesAnalogy(g.linesAdded)}. Com menos personagens e mais TODO.`,
    'repos.sub': g?.reposCreated > 0 ? (g.reposTiny ? `${g.reposTiny} ainda quase ${plural(g.reposTiny, 'vazio: ideia', 'vazios: ideias')} hibernando.` : 'Nenhum ficou vazio na gaveta.') : null,
    'band.h1': bandSize(m) > 1 ? 'Você não programou sozinho. Montou uma banda.' : 'Você não programou sozinho. Formou uma dupla.',
    'prompts.sub': a && nightLine(a.nightPct),
    'tokens.h1': t && `Isso dá ${t.harryPotterText}. Só que com mais stack trace.`,
    'tokens.sub': t && `${cap(t.readingText)}, nem pra dormir, pra ler tudo.`,
    'a4.h1': t && `Uma pilha de ${t.stackText}. ${cap(t.heightCompare)}.`,
    'luma.h1': m.luma && lumaLine(m.luma),
    'luma.sub': null,
    'archetype.pre': 'Com base nos seus registros…',
    'summary.sub': 'Montado no seu computador, com os seus números.',
  };
}

function geek(m, R) {
  const base = classic(m);
  if (!R) return base;
  const g = m.github, t = m.tokens, a = m.ai;
  const byMonth = Object.values(R).filter((r) => r.month).reduce((acc, r) => ((acc[r.month] ??= r), acc), {});
  const peakRef = g?.peakMonth != null ? byMonth[g.peakMonth + 1] : null;
  const odyssey = R.odyssey?.anchors, gta = R.gta6?.anchors, sls = R.artemis2?.anchors?.slsHeightM, aranha = R.spiderman?.anchors?.grossBillionUsd;
  const odysseys = g && odyssey ? g.linesAdded / odyssey.verses : 0;
  const boxOffices = t && aranha ? t.total / (aranha * 1e9) : 0;
  const rockets = t && sls ? Math.floor(t.stackM / sls) : 0;
  const peakLine = {
    gta6: 'Seu gráfico de commits entrou no modo GTA VI.',
    spiderman: 'Teve Homem-Aranha no cinema e você no terminal.',
    odyssey: 'Mês de Odisseia no cinema. A sua foi no GitHub.',
    doomsday: 'Nem o Dunesday segurou você.',
    grogu: 'Seu gráfico entrou em órbita.',
    toystory5: 'Toy Story 5 no cinema, você no infinito e além do backlog.',
    mario: 'Mario na tela grande, você pulando de PR em PR.',
    strangerthings: 'Começou o ano no ritmo do final de Stranger Things.',
    frieren: 'Frieren voltou, e você também.',
  };
  return {
    ...base,
    'github.h1': g && gta ? `Dá ${prRate(g.perBusinessDay)}. Ninguém aqui esperou ${gta.waitYears} anos por um lançamento.` : base['github.h1'],
    'contrib.h1': g && peakRef && peakLine[peakRef.id] ? `${cap(MONTH_NAMES[g.peakMonth])} foi seu pico. ${peakLine[peakRef.id]}` : base['contrib.h1'],
    'factory.h1': odysseys >= 2 ? `Dá ${nf(odysseys, odysseys < 10 ? 1 : 0)} Odisseias de Homero em versos. O Nolan só filmou uma.` : base['factory.h1'],
    'repos.sub': g?.reposCreated > 0 && g.reposTiny ? `${g.reposTiny} ainda quase ${plural(g.reposTiny, 'vazio. Spin-off', 'vazios. Spin-offs')} em pré-produção.` : base['repos.sub'],
    'band.h1': R.doomsday && bandSize(m) > 1 ? 'Seu crossover do ano. Os Vingadores só se juntaram em dezembro.' : base['band.h1'],
    'prompts.sub': a && (gta && a.nightPct >= NIGHT_OWL_PCT ? `${a.nightPct}% entre 22h e 4h. O terminal em modo noturno.` : base['prompts.sub']),
    'tokens.h1': t && R.frieren ? `${cap(t.readingText)}. Pra Frieren, um piscar de olhos.` : base['tokens.h1'],
    'tokens.sub': boxOffices >= 0.1 ? `Se cada token fosse um dólar: ${nf(boxOffices, 1)} ${boxOffices < 2 ? 'bilheteria' : 'bilheterias'} do Homem-Aranha: Um Novo Dia.` : base['tokens.sub'],
    'a4.h1': t && rockets >= 1 ? `Uma pilha de ${t.stackText}. ${rockets === 1 ? 'Mais alta que o foguete' : `${rockets} foguetes`} da Artemis II${rockets === 1 ? '' : ', um em cima do outro'}.` : base['a4.h1'],
    'luma.sub': m.luma && R.doomsday && m.luma.hosted > 1 ? 'Mais turnê que elenco de Vingadores divulgando filme.' : null,
  };
}

function themed(m, pack) {
  const base = classic(m);
  const values = {
    daily: m.github && nf(m.github.perBusinessDay, 1),
    tiny: m.github?.reposTiny,
    month: m.github && MONTH_NAMES[m.github.peakMonth],
    night: m.ai?.nightPct,
    reading: m.tokens && cap(m.tokens.readingText),
  };
  // A pack line only stays when the number backs it up. Otherwise the checked base line does the job.
  const holds = {
    'github.h1': m.github?.perBusinessDay >= 0.5, 'repos.sub': m.github?.reposCreated > 0 && m.github.reposTiny > 1,
    'band.h1': bandSize(m) > 1, 'prompts.sub': m.ai?.nightPct >= NIGHT_OWL_PCT, 'luma.sub': m.luma?.events > 1,
  };
  for (const key of COPY_KEYS) {
    if (!pack[key] || holds[key] === false) continue;
    if (key === 'quote.sub' && !m.ai?.topPrompt) continue;
    if (key === 'luma.sub' && !m.luma) continue;
    if (base[key] == null && key !== 'quote.sub' && key !== 'luma.sub') continue;
    base[key] = pack[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  }
  return base;
}

// The illustration sets up the joke. Only use a topical reference in its own year.
function waterLines({ unit, full, percent }, hour, refs) {
  if (unit === 'galao') return ['“Quem acabar troca o galão.”', 'O último gole tá lá até hoje.'];
  if (unit === 'cocaCola') {
    if (full === 1 && !percent) return ['“Leva a Coca que eu levo o gelo.”', 'O gelo ficou em casa.'];
    return ['“Uma de dois litros dá pra todo mundo.”', 'Não deu.'];
  }
  if (hour != null && (hour >= 22 || hour < 4)) {
    const setup = refs?.saborEnergetico ? 'Água sabor “hoje eu durmo cedo”.' : '“Hoje eu durmo cedo.”';
    return [setup, 'Seu pico de prompts foi às ' + String(hour).padStart(2, '0') + 'h.'];
  }
  return full
    ? ['A latinha é de Monster.', 'O conteúdo é de bebedouro.']
    : ['Nem encheu a latinha.', 'Dava pra ter usado um copo.'];
}

/** A model-authored story must validate in full. Only manual mode uses fallback lines. */
export function lines(m, theme, story = narrative(m, theme?.variant)) {
  if (theme?.story) return compileStory(m, theme, theme.story);
  const R = loadRefs(m.year);
  const mode = theme?.refs ?? 'geek';
  const out = Object.hasOwn(themes, mode) ? themed(m, themes[mode]) : mode === 'classic' ? classic(m) : geek(m, R);
  if (story) {
    out['intro.sub'] = story.intro;
    out['archetype.pre'] = story.pivot;
    out['summary.sub'] = story.outro;
    if (Object.values(m.sources).filter(v => v === 'ok').length === 1) {
      const lead = story.intro + ' ' + story.detail + '.';
      out['intro.sub'] = lead.length <= LIMITS.sub ? lead : story.detail + '.';
    }
  }
  if (!Object.hasOwn(themes, mode)) {
    out['intro.h1'] = story?.intro ?? 'O que ficou registrado no seu ano?';
    out['intro.sub'] = story ? story.detail + '.' : m.activity?.[0]?.service;
  }
  if (m.github && m.github.linesAdded < 50) out['factory.h1'] = 'Até uma linha muda o resultado.';
  if (m.ai?.nightPct == null) out['prompts.sub'] = null;
  if (m.tokens && m.tokens.total < 1_000_000) {
    out['tokens.h1'] = 'Uma estimativa de ' + nf(m.tokens.words) + ' palavras.';
    out['tokens.sub'] = m.tokens.readingText;
  }
  if (m.tokens && m.tokens.total < 100_000_000 && (mode === 'geek' || mode === 'geek2026')) out['tokens.sub'] = null;
  const water = waterScale(m.ai?.prompts);
  if (water) {
    const hour = m.ai.peakHour;
    const [setup, payoff] = waterLines(water, hour, R);
    if (m.tokens) {
      out['tokens.h1'] = setup;
      out['tokens.sub'] = payoff;
    } else if (hour != null) out['prompts.sub'] = setup + ' ' + payoff;
  }
  out['quote.sub'] ??= m.ai?.topPrompt ? 'Esse já merecia um atalho no teclado.' : null;
  for (const [k, v] of Object.entries(theme?.copy ?? {})) {
    const kind = k.split('.')[1];
    if (COPY_KEYS.includes(k) && typeof v === 'string' && v.trim() && v.length <= (LIMITS[kind] ?? 110)) out[k] = v.trim();
  }
  return out;
}

export function compactCount(n) {
  const c = compact(n);
  return { to: Number(c.v.replace(/\./g, '').replace(',', '.')), decimals: c.v.includes(',') ? c.v.split(',')[1].length : 0, unit: c.unit };
}
