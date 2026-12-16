// Direct CLI previews can use annual references, a theme or manual copy.
// A saved editorial plan always takes precedence over these defaults.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { waterScale } from './ai.mjs';
import { compileStory, LIMITS } from './story.mjs';
import { narrative } from './narratives.mjs';
import themes from '../refs/themes.json' with { type: 'json' };
import { nf, compact, linesAnalogy, MONTH_NAMES, REF } from './analogies.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const COPY_KEYS = ['intro.h1', 'intro.sub', 'github.h1', 'contrib.h1', 'factory.h1', 'repos.sub', 'band.h1', 'prompts.sub', 'tokens.h1', 'tokens.sub', 'a4.h1', 'luma.h1', 'luma.sub', 'linkedin.h1', 'quote.sub', 'archetype.pre', 'summary.sub', 'share.pre'];
export { LIMITS };

export function loadRefs(year) {
  const f = join(here, '..', 'refs', `${year}.json`);
  if (!existsSync(f)) return null;
  const data = JSON.parse(readFileSync(f, 'utf8'));
  return Object.fromEntries(data.refs.map((r) => [r.id, r]));
}

function codeComparison(g, refs) {
  if (!g.linesAdded) return 'Na amostra, só houve remoções.';
  if (g.hugePrs === 1 && g.hugeLines) return `Um PR com ${nf(g.hugeLines)} adições ficou fora da conta.`;
  const verses = refs?.odyssey?.anchors.verses;
  if (verses && g.linesAdded >= verses) {
    const times = nf(g.linesAdded / verses, 1);
    return `São ${times} linhas de código por verso da Odisseia de Homero.`;
  }
  if (g.linesAdded <= REF.linesPerPage) return `Tudo cabe em uma página de ${REF.linesPerPage} linhas.`;
  return `A ${REF.linesPerPage} linhas por página, o código ocuparia ${linesAnalogy(g.linesAdded)}.`;
}

function paperComparison(t, refs) {
  const height = refs?.artemis2?.anchors.slsHeightM;
  if (height && t.stackM >= height)
    return `A pilha teria ${t.stackText}. O foguete da Artemis II mede ${height} m.`;
  return `A pilha de papel teria ${t.stackText}.`;
}

// The card already gives the hypothetical water volume and the container.
// Only make a joke when the amount actually sets it up.
function waterLine({ unit, full, percent }) {
  if (unit === 'galao') return percent ? 'Precisou abrir mais um galão.' : 'Deu pra esvaziar o galão até a última gota.';
  if (unit === 'cocaCola') return full === 1 && !percent ? 'Dois litros. O gelo vai no copo.' : 'Uma garrafa de dois litros não ia dar.';
  if (!full) return 'Nem encheu a latinha.';
  if (full === 1 && percent && percent <= 50) return 'A segunda lata dá pra dividir.';
  return null;
}

/** The model writes the full story. These defaults are for direct CLI use. */
export function lines(m, theme, story = narrative(m, theme?.variant)) {
  if (theme?.story) return compileStory(m, theme, theme.story);
  const mode = theme?.refs ?? 'geek';
  const refs = ['geek', 'geek2026', 'free'].includes(mode) ? loadRefs(m.year) : null;
  const pack = Object.hasOwn(themes, mode) ? themes[mode] : null;
  const { github: g, tokens: t, ai: a, luma } = m;
  const month = MONTH_NAMES[g?.peakMonth];
  const water = waterScale(a?.prompts);
  const joke = water && waterLine(water);
  const activity = m.activity?.[0];
  const words = t && Math.round(t.words ?? t.total * REF.wordsPerToken);
  const out = {
    'intro.h1': pack?.['intro.h1'].replace('{year}', m.year) ?? story?.title ?? activity?.service ?? 'Sua retrospectiva',
    'intro.sub': story ? story.detail + '.' : null,
    'github.h1': g && (g.prPeakHour != null ? `O horário mais comum pra abrir um PR foi às ${g.prPeakHour}h.`
      : `Em média, ${nf(g.perBusinessDay, 1)} PRs por dia útil.`),
    'contrib.h1': month && `Você fez ${nf(g.months[g.peakMonth])} ${g.months[g.peakMonth] === 1 ? 'contribuição' : 'contribuições'} em ${month}.`,
    'factory.h1': g && codeComparison(g, refs),
    'repos.sub': g?.reposTiny ? `${nf(g.reposTiny)} com menos de 50 KB.` : null,
    'band.h1': a?.claudeDays ? `Você usou o Claude Code em ${nf(a.claudeDays)} ${a.claudeDays === 1 ? 'dia' : 'dias'}.` : 'Como você usou IA',
    'prompts.sub': !t && joke ? joke : a?.nightPct != null ? `Você enviou ${a.nightPct}% dos prompts entre 22h e 4h.` : null,
    'quote.sub': a?.topPrompt ? pack?.['quote.sub'] ?? 'Já dá pra criar um atalho.' : null,
    'tokens.h1': t && (joke ?? `Isso equivale a cerca de ${nf(words)} ${words === 1 ? 'palavra' : 'palavras'}.`),
    'tokens.sub': t?.readingText && t.total >= 1_000_000 ? `Pra ler tudo, seriam ${t.readingText}.` : null,
    'a4.h1': t && paperComparison(t, refs),
    'luma.h1': luma && (luma.hosted ? `Você subiu ao palco em ${nf(luma.hosted)} ${luma.hosted === 1 ? 'evento' : 'eventos'}.`
      : 'O que estava na sua agenda'),
    'linkedin.h1': m.linkedin?.distinctCompanies && story?.extra?.label !== 'LinkedIn'
      ? (m.linkedin.distinctCompanies === 1 ? 'Os novos contatos vieram de uma única empresa.' : `Os novos contatos vieram de ${nf(m.linkedin.distinctCompanies)} empresas.`) : null,
    'archetype.pre': story?.pivot ?? 'Sua classe neste ano',
    'summary.sub': story?.outro ?? null,
    'share.pre': 'Compartilhe com a sua equipe.',
  };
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
