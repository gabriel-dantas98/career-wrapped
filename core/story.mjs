// The harness writes the story. Expose only aggregate evidence and the slots
// supported by this profile, never raw prompts, repositories or calendar entries.
import { createHash } from 'node:crypto';
import { selectSoundtrack } from './soundtracks.mjs';
import { waterComparison } from './ai.mjs';
import { MONTH_NAMES, nf } from './analogies.mjs';
import { profileArt, validateAvatar } from './avatar.mjs';

export { validateAvatar };

export const LIMITS = { h1: 92, sub: 110, pre: 60 };
const fields = {
  github: 'prs merged fridayMerges perBusinessDay contributions reviews issues reposCreated reposTiny linesAdded linesDeleted hugePrs hugeLines medianPr sampledPrs prPeakHour',
  tokens: 'total biggestSession words',
  luma: 'events hosted activeMonths',
  linkedin: 'newConnections distinctCompanies posts recommendationsReceived',
};

function slots(m) {
  const { github: g, ai: a, tokens: t } = m;
  const keys = ['intro.h1', 'intro.sub'];
  if (g?.prs) keys.push('github.h1');
  if (g?.peakMonth != null) keys.push('contrib.h1');
  if (g?.linesAdded || g?.linesDeleted) keys.push('factory.h1');
  if (g?.reposCreated || g?.languages?.length) keys.push('repos.sub');
  if (a) keys.push('band.h1');
  if (a?.prompts && a.peakHour != null && a.hours?.some(Boolean)) keys.push('prompts.sub');
  if (a?.topPrompt) keys.push('quote.sub');
  if (t) keys.push('tokens.h1', 'tokens.sub');
  if (t?.stackM >= 1) keys.push('a4.h1');
  if (m.luma) keys.push('luma.h1', 'luma.sub');
  if (m.linkedin) keys.push('linkedin.h1');
  keys.push('turn.h1', 'archetype.pre', 'summary.sub', 'share.pre');
  const limits = Object.fromEntries(keys.map(k => [k, LIMITS[k.split('.')[1]]]));
  if (t?.leader && a?.prompts) {
    // Two fact cards share the right column with these lines in landscape.
    limits['tokens.h1'] = 44;
    limits['tokens.sub'] = 58;
  }
  return limits;
}

export function brief(m, theme) {
  const facts = {};
  const ok = source => m.sources[source] === 'ok';
  const promptsMeasured = ok('claude') || ok('codex');
  // A missing source can leave zero-valued counters in the combined AI section.
  // Don't make those placeholders available to the writer as observations.
  for (const section of ['github', 'linkedin', 'luma', 'activity']) {
    if (m[section] && !ok(section)) throw new Error('Fonte incompatível com a coleta.');
  }
  if (!promptsMeasured && (m.tokens || m.ai?.topPrompt || m.ai?.prompts || (m.ai && !ok('cursor'))))
    throw new Error('Fonte de IA incompatível com a coleta.');
  const add = (key, value) => { if (Number.isFinite(value)) facts[key] = value; };
  const select = (section, names) => {
    for (const name of names.split(' ')) add(section + '.' + name, m[section]?.[name]);
  };
  for (const [section, names] of Object.entries(fields)) select(section, names);
  if (promptsMeasured) select('ai', 'prompts peakHour nightPct');
  if (ok('claude')) {
    select('ai', 'claudePrompts claudeDays claudeProjects');
    select('tokens', 'claudeCacheReadPct claudeOutput');
  }
  if (ok('codex')) select('ai', 'codexThreads codexProjects');
  if (ok('cursor')) select('ai', 'cursorAdded cursorCommits cursorLines cursorAiPct');
  for (const part of m.tokens?.parts ?? []) {
    const source = part.name.toLowerCase();
    if (['claude', 'codex'].includes(source) && ok(source)) add('tokens.' + source, part.tokens);
  }
  add('tokens.leadingModel', m.tokens?.leader?.tokens);
  add('ai.topPromptCount', m.ai?.topPrompt?.count);
  const activity = m.activity?.map(({ service, channel, label, count, coverage }, i) => {
    add('activity.' + i, count);
    return { service, channel, label, count, coverage };
  });
  const series = { github: m.github?.months, linkedin: m.linkedin?.months, luma: m.luma?.months, 'luma.hosted': m.luma?.hostedMonths,
    claude: m.ai?.claudeMonths, codex: m.ai?.codexMonths };
  for (const [source, counts] of Object.entries(series)) {
    if (!ok(source.split('.')[0]) || !Array.isArray(counts) || counts.length !== 12) continue;
    counts.forEach((n, i) => add(source + '.' + MONTH_NAMES[i], n));
  }
  const hours = promptsMeasured && m.ai?.peakHour != null ? m.ai.hours : undefined;
  if (hours && (!Array.isArray(hours) || hours.length !== 24 || hours.some(n => !Number.isSafeInteger(n) || n < 0)))
    throw new Error('Distribuição horária inválida.');
  if (hours) add('ai.peakHourCount', hours[m.ai.peakHour]);
  const limits = slots(m);
  const cursor = ok('cursor') && m.ai?.cursorCoverage;
  const day = value => typeof value === 'string' ? value.match(/^\d{4}-\d{2}-\d{2}/)?.[0] : undefined;
  return {
    ...profileArt(m, theme),
    year: m.year, soundtrack: selectSoundtrack(m, theme), refs: theme.refs, colors: theme.colors, variant: theme.variant,
    sources: Object.keys(m.sources).filter(k => m.sources[k] === 'ok'),
    facts, hours, activity, insights: m.insights,
    water: promptsMeasured ? waterComparison(m.ai?.prompts)?.water : undefined,
    coverage: {
      capped: m.github?.capped,
      claudeFrom: ok('claude') ? day(m.tokens?.claudeCoverageFrom) : undefined,
      cursor: cursor ? { from: day(cursor.from), to: day(cursor.to) } : undefined,
    },
    slots: limits,
    optionalSubtitles: Object.keys(limits).filter(k => k.endsWith('.sub') && k !== 'summary.sub'),
  };
}

export function planId(m, theme, plan) {
  const { snapshot, facts } = brief(m, theme);
  if (plan?.snapshot !== snapshot) throw new Error('Perfil, dados ou tema incompatíveis. Rode wrapped story novamente.');
  const parts = ['angle', 'hook', 'payoff', 'engagement'];
  const allowed = ['snapshot', 'evidence', ...parts];
  if (Object.keys(plan).some(k => !allowed.includes(k)))
    throw new Error('Salve apenas os campos do plano editorial.');
  for (const key of parts) {
    const value = plan[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 240) throw new Error('Revise o plano em ' + key);
  }
  if (!Array.isArray(plan.evidence) || !plan.evidence.length || plan.evidence.some(k => typeof k !== 'string' || !Object.hasOwn(facts, k)))
    throw new Error('Use apenas métricas disponíveis em evidence.');
  return createHash('sha256').update(JSON.stringify(plan)).digest('hex');
}

export function compileStory(m, theme, story) {
  const { facts, slots, optionalSubtitles, avatarSuggestion } = brief(m, theme);
  if (planId(m, theme, story?.plan) !== story.planId) throw new Error('Roteiro pendente ou de outro plano. Use wrapped story --apply.');
  validateAvatar(story.avatar, avatarSuggestion.kind);
  const copy = story.copy;
  if (!copy || typeof copy !== 'object' || Object.keys(copy).some(k => !Object.hasOwn(slots, k)))
    throw new Error('Confira as chaves de copy em wrapped story.');
  const result = {};
  for (const [key, limit] of Object.entries(slots)) {
    const line = copy[key];
    // A deliberate cut is different from forgetting a slot. Keep the ending mandatory.
    if (line === null && optionalSubtitles.includes(key)) continue;
    if (typeof line !== 'string' || !line.trim() || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(line)) throw new Error('Frase inválida ou ausente em ' + key);
    const literal = line.replace(/\{[^{}]+\}/g, '');
    if (/[{}\p{Nd}]/u.test(literal)) throw new Error('Use marcadores de facts para os números em ' + key);
    if (key === 'turn.h1' && !story.plan.evidence.some(name => line.includes('{' + name + '}')))
      throw new Error('Inclua uma métrica do plano em turn.h1.');
    const text = line.trim().replace(/\{([^{}]+)\}/g, (_, name) => {
      if (!Object.hasOwn(facts, name)) throw new Error('Métrica indisponível em ' + key + ': ' + name);
      return nf(facts[name], 2);
    });
    if (text.length > limit) throw new Error(key + ' excede ' + limit + ' caracteres após inserir os valores.');
    result[key] = text;
  }
  const normalized = Object.values(result).map(text => text.toLowerCase().replace(/[\s\p{P}]+/gu, ''));
  if (new Set(normalized).size !== normalized.length) throw new Error('Evite frases repetidas no roteiro.');
  return result;
}
