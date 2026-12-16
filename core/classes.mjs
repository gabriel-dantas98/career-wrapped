// Rules are ordered. Keep the class and its 3D object on the same rule.
import { nf } from './analogies.mjs';

export function character(m) {
  return classify(m).persona;
}

export function classify(m) {
  const { github: g, ai, linkedin, luma, tokens } = m;
  // Older clients read skill directly. The player only needs a second line when it adds a detail.
  const award = (kind, name, proof, skill = proof) => ({ kind, persona: { name, skill, traits: [proof] } });
  if (ai?.nightPct >= 30 && ai.prompts > 0) {
    const h = ai.peakHour;
    const count = ai.hours?.[h];
    const detail = count > 0
      ? `Entre ${h}h e ${h === 23 ? 'meia-noite' : (h + 1) + 'h'}, você enviou ${nf(count)} ${count === 1 ? 'prompt' : 'prompts'}.`
      : undefined;
    return award('moon', 'Mago da Madrugada', `${ai.nightPct}% dos prompts entre 22h e 4h`, detail);
  }
  if (luma?.hosted > 0)
    return award('lyre', 'Bardo da Squad', `No palco em ${nf(luma.hosted)} de ${nf(luma.events)} eventos`);
  if (g?.reviews > 0 && g.reviews > g.prs)
    return award('shield', 'Paladino do Review', `${nf(g.reviews)} reviews · ${nf(g.prs)} PRs abertos`,
      'Você fez mais reviews do que abriu PRs.');
  if (g?.fridayMerges >= 20)
    return award('shield', 'Bárbaro do Merge', `${nf(g.fridayMerges)} merges em sextas-feiras`);
  if (g?.reposCreated >= 12)
    return award('prism', 'Artífice de Mundos', `${nf(g.reposCreated)} repositórios criados`);
  if (tokens?.total >= 1e9)
    return award('prism', 'Arquimago dos Tokens', `${nf(tokens.total)} tokens registrados`);
  if (linkedin?.newConnections && luma?.events)
    return award('compass', 'Embaixador da Comunidade', `${nf(luma.events)} eventos · ${nf(linkedin.newConnections)} conexões`);
  if (g?.prs > 0)
    return award('shield', 'Ferreiro de PRs', `${nf(g.prs)} PRs abertos`);
  if (g?.contributions > 0)
    return award('shield', 'Guardião do Código', `${nf(g.contributions)} contribuições`);
  if (ai?.cursorLines || ai?.cursorCommits)
    return award('prism', 'Alquimista do Editor', ai.cursorLines
      ? `${nf(ai.cursorLines)} linhas de IA no Cursor` : `${nf(ai.cursorCommits)} commits avaliados`);
  if (ai?.prompts)
    return award('quill', 'Druida dos Prompts', `${nf(ai.prompts)} prompts registrados`);
  if (tokens?.total || ai?.codexThreads)
    return award('quill', 'Escriba Arcano', tokens?.total
      ? `${nf(tokens.total)} tokens registrados` : `${nf(ai.codexThreads)} conversas no Codex`);
  if (luma?.events)
    return award('compass', 'Patrulheiro de Eventos', `${nf(luma.events)} eventos no calendário`);
  if (linkedin?.posts)
    return award('quill', 'Cronista da Squad', `${nf(linkedin.posts)} publicações no LinkedIn`);
  if (linkedin?.newConnections || linkedin?.recommendationsReceived)
    return award('compass', 'Diplomata da Rede', linkedin.newConnections
      ? `${nf(linkedin.newConnections)} novas conexões` : `${nf(linkedin.recommendationsReceived)} recomendações recebidas`);
  const item = m.activity?.[0];
  return award('compass', 'Explorador de Missões', item
    ? `${item.service} · ${nf(item.count)} ${item.label}${item.coverage === 'partial' ? ' (parcial)' : ''}`
    : `${Object.values(m.sources).filter(s => s === 'ok').length} fonte(s) com registros`);
}
