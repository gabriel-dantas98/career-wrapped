// Rules are ordered. Explain the winning class with the same measured metric used to select it.
import { NIGHT_OWL_PCT, nf, plural } from './analogies.mjs';

export function character(m) {
  return classify(m).persona;
}

// Keep the class and its 3D object on the same rule. The public persona stays
// unchanged so existing profile snapshots and editorial plans remain valid.
export function classify(m) {
  const { github: g, ai, linkedin, luma, tokens } = m;
  const award = (kind, name, skill, proof) => ({ kind, persona: { name, skill, traits: [proof] } });
  if (ai?.nightPct >= NIGHT_OWL_PCT && ai.prompts > 0)
    return award('moon', 'Mago da Madrugada', 'Uma parte das suas perguntas veio à noite.', `${ai.nightPct}% dos prompts entre 22h e 4h`);
  if (luma?.hosted > 0)
    return award('lyre', 'Bardo da Squad', 'Você levou a conversa para o palco.', `No palco em ${nf(luma.hosted)} de ${nf(luma.events)} ${plural(luma.events, 'evento', 'eventos')}`);
  if (g?.reviews > 0 && g.reviews > g.prs)
    return award('shield', 'Paladino do Review', 'Ergue um escudo antes do merge.', `${nf(g.reviews)} reviews · ${nf(g.prs)} PRs abertos`);
  if (g?.fridayMerges >= 20)
    return award('shield', 'Bárbaro do Merge', 'Ignora o debuff de sexta-feira.', `${nf(g.fridayMerges)} merges em sextas-feiras`);
  if (g?.reposCreated >= 12)
    return award('prism', 'Artífice de Mundos', 'Abre portais com git init.', `${nf(g.reposCreated)} repositórios criados`);
  if (tokens?.total >= 1e9)
    return award('prism', 'Arquimago dos Tokens', 'Expande o grimório a cada conversa.', `${nf(tokens.total)} tokens registrados`);
  if (linkedin?.newConnections && luma?.events)
    return award('compass', 'Embaixador da Comunidade', 'Entre eventos e conversas, sua rede cresceu.', `${nf(luma.events)} ${plural(luma.events, 'evento', 'eventos')} · ${nf(linkedin.newConnections)} ${plural(linkedin.newConnections, 'conexão', 'conexões')}`);
  if (g?.prs > 0)
    return award('shield', 'Ferreiro de PRs', 'Forja mudanças na bigorna do Git.', `${nf(g.prs)} PRs abertos`);
  if (g?.contributions > 0)
    return award('shield', 'Guardião do Código', 'Deixa runas verdes pelo calendário.', `${nf(g.contributions)} contribuições`);
  if (ai?.cursorLines || ai?.cursorCommits)
    return award('prism', 'Alquimista do Editor', 'Transmuta sugestões em código.', ai.cursorLines
      ? `${nf(ai.cursorLines)} linhas de IA no Cursor` : `${nf(ai.cursorCommits)} commits avaliados`);
  if (ai?.prompts)
    return award('quill', 'Druida dos Prompts', 'Cultiva respostas com boas perguntas.', `${nf(ai.prompts)} prompts registrados`);
  if (tokens?.total || ai?.codexThreads)
    return award('quill', 'Escriba Arcano', 'Organiza pergaminhos de contexto.', tokens?.total
      ? `${nf(tokens.total)} tokens registrados` : `${nf(ai.codexThreads)} conversas no Codex`);
  if (luma?.events)
    return award('compass', 'Patrulheiro de Eventos', 'Descobre missões no mapa da agenda.', `${nf(luma.events)} ${plural(luma.events, 'evento', 'eventos')} no calendário`);
  if (linkedin?.posts)
    return award('quill', 'Cronista da Squad', 'Você levou suas ideias para o feed.', `${nf(linkedin.posts)} publicações no LinkedIn`);
  if (linkedin?.newConnections || linkedin?.recommendationsReceived)
    return award('compass', 'Diplomata da Rede', 'Uma história de conexões profissionais.', linkedin.newConnections
      ? `${nf(linkedin.newConnections)} novas conexões` : `${nf(linkedin.recommendationsReceived)} recomendações recebidas`);
  const item = m.activity?.[0];
  return award('compass', 'Explorador de Missões', 'Encontra caminhos fora do mapa.', item
    ? `${item.service} · ${nf(item.count)} ${item.label}${item.coverage === 'partial' ? ' (parcial)' : ''}`
    : `${Object.values(m.sources).filter(s => s === 'ok').length} fonte(s) com registros`);
}
