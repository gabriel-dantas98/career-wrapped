// The jokes. Three modes, picked in theme.json:
//   geek2026 — references from refs/<year>.json, each line computed from the person's numbers;
//   classic  — timeless analogies (Harry Potter, Guerra e Paz, Torre Eiffel);
//   free     — the agent writes its own lines into theme.json `copy`; anything missing falls back to geek2026.
// Same metrics + same theme = same text.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nf, compact, linesAnalogy, plural, prRate, nightLine, lumaLine, NIGHT_OWL_PCT, MONTH_NAMES } from './analogies.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const COPY_KEYS = ['intro.h1', 'intro.sub', 'github.h1', 'contrib.h1', 'factory.h1', 'repos.sub', 'band.h1', 'prompts.sub', 'tokens.h1', 'tokens.sub', 'a4.h1', 'luma.h1', 'luma.sub', 'quote.sub', 'archetype.pre', 'summary.sub'];
export const LIMITS = { h1: 92, sub: 110, pre: 60 };

export function loadRefs(year) {
  const f = join(here, '..', 'refs', `${year}.json`);
  if (!existsSync(f)) return null;
  const data = JSON.parse(readFileSync(f, 'utf8'));
  return Object.fromEntries(data.refs.map((r) => [r.id, r]));
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** AI tools that showed up this year: one is a duo, two or more are a band. */
export const bandSize = (m) => ['claude', 'codex', 'cursor'].filter((k) => m.sources?.[k] === 'ok').length;

function clues(m) {
  const found = [m.github?.prs > 0 && 'PRs', m.tokens && 'tokens', m.ai?.nightPct >= NIGHT_OWL_PCT && 'madrugadas', m.luma && 'crachás', m.linkedin && 'conexões'].filter(Boolean).slice(0, 3);
  return found.length > 1 ? `Juntando ${found.slice(0, -1).join(', ')} e ${found.at(-1)}...` : 'Juntando as pistas...';
}

function classic(m) {
  const g = m.github, t = m.tokens, a = m.ai;
  return {
    'intro.h1': 'Seu ano teve mais episódios que série coreana.',
    'intro.sub': 'Aumenta o som. Bora maratonar.',
    'github.h1': g && `Dá ${prRate(g.perBusinessDay)}. ${g.perBusinessDay >= 1 ? 'Mais pontual que o café.' : 'Com folga pro café.'}`,
    'contrib.h1': g && `${cap(MONTH_NAMES[g.peakMonth])}: o mês em que o gráfico virou prédio.`,
    'factory.h1': g && `Impresso, dá ${linesAnalogy(g.linesAdded)}. Com menos personagens e mais TODO.`,
    'repos.sub': g && (g.reposTiny ? `${g.reposTiny} ainda quase ${plural(g.reposTiny, 'vazio: ideia', 'vazios: ideias')} hibernando.` : 'Nenhum ficou vazio na gaveta.'),
    'band.h1': bandSize(m) > 1 ? 'Você não programou sozinho. Montou uma banda.' : 'Você não programou sozinho. Formou uma dupla.',
    'prompts.sub': a && nightLine(a.nightPct),
    'tokens.h1': t && `Isso dá ${t.harryPotterText}. Só que com mais stack trace.`,
    'tokens.sub': t && `${cap(t.readingText)}, nem pra dormir, pra ler tudo.`,
    'a4.h1': t && `Uma pilha de ${t.stackText}. ${cap(t.heightCompare)}.`,
    'luma.h1': m.luma && lumaLine(m.luma),
    'luma.sub': null,
    'archetype.pre': clues(m),
    'summary.sub': 'Montado no seu computador, com os seus números.',
  };
}

function geek(m, R) {
  const base = classic(m);
  if (!R) return base;
  const g = m.github, t = m.tokens, a = m.ai;
  const byMonth = Object.values(R).filter((r) => r.month).reduce((acc, r) => ((acc[r.month] ??= r), acc), {});
  const peakRef = g ? byMonth[g.peakMonth + 1] : null;
  const odyssey = R.odyssey?.anchors, gta = R.gta6?.anchors, sls = R.artemis2?.anchors?.slsHeightM, aranha = R.spiderman?.anchors?.grossBillionUsd;
  const odysseys = g && odyssey ? g.linesAdded / odyssey.verses : 0;
  const boxOffices = t && aranha ? t.total / (aranha * 1e9) : 0;
  const rockets = t && sls ? Math.floor(t.stackM / sls) : 0;
  const peakLine = {
    gta6: 'Mesmo mês do GTA VI. Você não jogou: você commitou.',
    spiderman: 'Teve Homem-Aranha no cinema e você no terminal.',
    odyssey: 'Mês de Odisseia no cinema. A sua foi no GitHub.',
    doomsday: 'Nem o Dunesday segurou você.',
    grogu: 'Nem o Grogu no cinema te tirou do teclado.',
    toystory5: 'Toy Story 5 no cinema, você no infinito e além do backlog.',
    mario: 'Mario na tela grande, você pulando de PR em PR.',
    strangerthings: 'Começou o ano no ritmo do final de Stranger Things.',
    frieren: 'Frieren voltou, e você também.',
  };
  return {
    ...base,
    'intro.h1': R.strangerthings ? 'Seu ano teve mais plot twist que o final de Stranger Things.' : base['intro.h1'],
    'intro.sub': 'Aperta o play. Sem spoiler, prometo.',
    'github.h1': g && gta ? `Dá ${prRate(g.perBusinessDay)}. Ninguém aqui esperou ${gta.waitYears} anos por um lançamento.` : base['github.h1'],
    'contrib.h1': g && peakRef && peakLine[peakRef.id] ? `${cap(MONTH_NAMES[g.peakMonth])} foi seu pico. ${peakLine[peakRef.id]}` : base['contrib.h1'],
    'factory.h1': odysseys >= 2 ? `Dá ${nf(odysseys, odysseys < 10 ? 1 : 0)} Odisseias de Homero em versos. O Nolan só filmou uma.` : base['factory.h1'],
    'repos.sub': g?.reposTiny ? `${g.reposTiny} ainda quase ${plural(g.reposTiny, 'vazio. Spin-off', 'vazios. Spin-offs')} em pré-produção.` : base['repos.sub'],
    'band.h1': R.doomsday && bandSize(m) > 1 ? 'Seu crossover do ano. Os Vingadores só se juntaram em dezembro.' : base['band.h1'],
    'prompts.sub': a && (gta && a.nightPct >= NIGHT_OWL_PCT ? `${a.nightPct}% depois das 22h. Horário nobre de quem virou a noite no GTA VI.` : base['prompts.sub']),
    'tokens.h1': t && R.frieren ? `${cap(t.readingText)}. Pra Frieren, um piscar de olhos.` : base['tokens.h1'],
    'tokens.sub': boxOffices >= 0.1 ? `Se cada token fosse um dólar: ${nf(boxOffices, 1)} ${boxOffices < 2 ? 'bilheteria' : 'bilheterias'} do Homem-Aranha: Um Novo Dia.` : t && `Ou ${t.harryPotterText}.`,
    'a4.h1': t && rockets >= 1 ? `Uma pilha de ${t.stackText}. ${rockets === 1 ? 'Mais alta que o foguete' : `${rockets} foguetes`} da Artemis II${rockets === 1 ? '' : ', um em cima do outro'}.` : base['a4.h1'],
    'luma.sub': m.luma && R.doomsday && m.luma.hosted > 1 ? 'Mais turnê que elenco de Vingadores divulgando filme.' : null,
  };
}

/** Lines for every copy key. Lines the agent saved with `wrapped copy --set` win in any mode, if they fit. */
export function lines(m, theme) {
  const R = loadRefs(m.year);
  const mode = theme?.refs ?? 'geek2026';
  const out = mode === 'classic' ? classic(m) : geek(m, R);
  out['quote.sub'] ??= m.ai?.topPrompt ? 'Se funcionou na primeira, por que mudar?' : null;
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
