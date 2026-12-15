// Rules are ordered. Explain the winning class with the same measured metric used to select it.
import { nf } from './analogies.mjs';

export function character(m) {
  const { github: g, ai, linkedin, luma, tokens } = m;
  const award = (name, skill, proof) => ({ name, skill, traits: [proof] });
  if (ai?.nightPct >= 30 && ai.prompts > 0)
    return award('Mago da Madrugada', 'Conjura soluções enquanto a vila dorme.', `${ai.nightPct}% dos prompts entre 22h e 4h`);
  if (luma?.hosted > 0)
    return award('Bardo das Guildas', 'Transforma um microfone em bônus de carisma.', `No palco em ${nf(luma.hosted)} de ${nf(luma.events)} eventos`);
  if (g?.reviews > 0 && g.reviews > g.prs)
    return award('Paladino do Review', 'Ergue um escudo antes do merge.', `${nf(g.reviews)} reviews · ${nf(g.prs)} PRs abertos`);
  if (g?.fridayMerges >= 20)
    return award('Bárbaro do Merge', 'Ignora o debuff de sexta-feira.', `${nf(g.fridayMerges)} merges em sextas-feiras`);
  if (g?.reposCreated >= 12)
    return award('Artífice de Mundos', 'Abre portais com git init.', `${nf(g.reposCreated)} repositórios criados`);
  if (tokens?.total >= 1e9)
    return award('Arquimago dos Tokens', 'Expande o grimório a cada conversa.', `${nf(tokens.total)} tokens registrados`);
  if (linkedin?.newConnections && luma?.events)
    return award('Embaixador de Reinos', 'Une guildas que nunca dividiram uma mesa.', `${nf(luma.events)} eventos · ${nf(linkedin.newConnections)} conexões`);
  if (g?.prs > 0)
    return award('Ferreiro de PRs', 'Forja mudanças na bigorna do Git.', `${nf(g.prs)} PRs abertos`);
  if (g?.contributions > 0)
    return award('Guardião do Código', 'Deixa runas verdes pelo calendário.', `${nf(g.contributions)} contribuições`);
  if (ai?.cursorLines || ai?.cursorCommits)
    return award('Alquimista do Editor', 'Transmuta sugestões em código.', ai.cursorLines
      ? `${nf(ai.cursorLines)} linhas de IA no Cursor` : `${nf(ai.cursorCommits)} commits avaliados`);
  if (ai?.prompts)
    return award('Druida dos Prompts', 'Cultiva respostas com boas perguntas.', `${nf(ai.prompts)} prompts registrados`);
  if (tokens?.total || ai?.codexThreads)
    return award('Escriba Arcano', 'Organiza pergaminhos de contexto.', tokens?.total
      ? `${nf(tokens.total)} tokens registrados` : `${nf(ai.codexThreads)} conversas no Codex`);
  if (luma?.events)
    return award('Patrulheiro de Eventos', 'Descobre missões no mapa da agenda.', `${nf(luma.events)} eventos no calendário`);
  if (linkedin?.posts)
    return award('Cronista da Guilda', 'Transforma aventuras em histórias.', `${nf(linkedin.posts)} publicações no LinkedIn`);
  if (linkedin?.newConnections || linkedin?.recommendationsReceived)
    return award('Diplomata das Guildas', 'Ganha aliados além da própria equipe.', linkedin.newConnections
      ? `${nf(linkedin.newConnections)} novas conexões` : `${nf(linkedin.recommendationsReceived)} recomendações recebidas`);
  const item = m.activity?.[0];
  return award('Explorador de Missões', 'Encontra caminhos fora do mapa.', item
    ? `${item.service} · ${nf(item.count)} ${item.label}${item.coverage === 'partial' ? ' (parcial)' : ''}`
    : `${Object.values(m.sources).filter(s => s === 'ok').length} fonte(s) com registros`);
}
