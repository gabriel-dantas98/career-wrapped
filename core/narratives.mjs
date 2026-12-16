// Pick only stories supported by this snapshot. No shared state, prompt text or raw IDs in output.
import { createHash } from 'node:crypto';
import { MONTH_NAMES, nf } from './analogies.mjs';

// One topic, one closing question. Never invent an answer on the person's behalf.
const packs = {
  reviews: ['Suas revisões no GitHub', 'Qual comentário de review você ainda lembra?'],
  repos: ['Os projetos que você começou', 'Qual desses projetos você abriria de novo hoje?'],
  git: ['Sua atividade no GitHub', 'Qual mudança você mais gostou de fazer?'],
  prompts: ['O que você pediu à IA', 'Qual pedido você salvaria pra usar de novo?'],
  cursor: ['Seu código no Cursor', 'O que você ainda prefere escrever à mão?'],
  tokens: ['Quanto texto passou pela IA', 'Qual conversa valeu a releitura?'],
  talks: ['Suas participações no palco', 'Sobre o que você falaria da próxima vez?'],
  agenda: ['Os eventos da sua agenda', 'Qual evento você colocaria na agenda de novo?',
    'Pra qual evento você chamaria um colega?', 'Qual dessas datas você ainda lembra?',
    'Se desse pra repetir um evento, qual seria?'],
  network: ['Quem entrou na sua rede', 'Com quem você gostaria de conversar de novo?'],
  posts: ['O que você publicou no LinkedIn', 'Qual assunto renderia outro post?'],
  mentions: ['As recomendações que você recebeu', 'Que trecho você guardaria dessas recomendações?'],
  threads: ['Suas conversas no Codex', 'Qual conversa você retomaria hoje?'],
};

export function narrative(m, variant = '') {
  const choices = [];
  const add = (key, value, label, singular) => {
    if (Number.isFinite(value) && value > 0) choices.push({ key, value, label: value === 1 ? singular : label });
  };
  add('reviews', m.github?.reviews, 'reviews no GitHub', 'review no GitHub');
  add('repos', m.github?.reposCreated, 'novos repositórios', 'novo repositório');
  add('git', m.github?.contributions, 'contribuições no GitHub', 'contribuição no GitHub');
  add('prompts', m.ai?.prompts, 'prompts registrados', 'prompt registrado');
  add('cursor', m.ai?.cursorLines, 'linhas de IA no Cursor', 'linha de IA no Cursor');
  add('cursor', !m.ai?.cursorLines && m.ai?.cursorCommits, 'commits avaliados pelo Cursor', 'commit avaliado pelo Cursor');
  add('tokens', m.tokens?.total, 'tokens registrados', 'token registrado');
  add('threads', m.ai?.codexThreads, 'conversas no Codex', 'conversa no Codex');
  add('talks', m.luma?.hosted, 'eventos com participação no palco', 'evento com participação no palco');
  add('agenda', m.luma?.events, 'eventos no calendário', 'evento no calendário');
  add('network', m.linkedin?.newConnections, 'conexões novas no LinkedIn', 'conexão nova no LinkedIn');
  add('posts', m.linkedin?.posts, 'publicações no LinkedIn', 'publicação no LinkedIn');
  add('mentions', m.linkedin?.recommendationsReceived, 'recomendações recebidas', 'recomendação recebida');
  if (!choices.length) return null;

  const seed = JSON.stringify([m.profile, m.github?.login, m.year, choices, m.ai?.peakHour, variant]);
  const pick = (key, options) => {
    const n = createHash('sha256').update(seed + key).digest().readUInt32BE();
    return options[n % options.length];
  };
  const lead = pick('lead', choices);
  const [title, ...closings] = packs[lead.key];
  const fact = nf(lead.value) + ' ' + lead.label;
  const detail = pick('detailStyle', [fact, 'Em ' + m.year + ', ' + fact, 'Você teve ' + fact, fact + ' em ' + m.year]);
  const outro = pick('outro', closings);
  const pivot = pick('pivot', ['Como você ganhou essa classe', 'Por que essa classe combina com você',
    'Sua classe em ' + m.year, 'O que contou na escolha da classe']);
  const extras = [];
  const detailFrom = (label, text) => extras.push({ label, text });
  if (m.github?.reviews > 0 && m.github.prs > 0)
    detailFrom('Colaboração', nf(m.github.reviews) + ' reviews e ' + nf(m.github.prs) + ' PRs abertos.');
  if (m.ai?.claudeProjects > 0) detailFrom('Claude Code', m.ai.claudeProjects === 1
    ? 'Todos os prompts vieram de um projeto.' : `Você usou o Claude Code em ${nf(m.ai.claudeProjects)} projetos.`);
  if (m.ai?.codexProjects > 0) detailFrom('Codex', nf(m.ai.codexProjects) + ' diretórios diferentes nas conversas.');
  if (m.ai?.cursorAiPct != null && m.ai.cursorAdded > 0)
    detailFrom('Cursor', m.ai.cursorAiPct + '% das linhas adicionadas nos commits avaliados vieram da IA.');
  if (m.linkedin?.distinctCompanies > 0)
    detailFrom('LinkedIn', m.linkedin.distinctCompanies === 1
      ? 'As novas conexões vieram de uma única empresa.' : nf(m.linkedin.distinctCompanies) + ' empresas diferentes nas novas conexões.');
  if (m.luma?.activeMonths > 0 && MONTH_NAMES[m.luma.firstMonth]) {
    const { activeMonths, firstMonth, events } = m.luma;
    const month = MONTH_NAMES[firstMonth];
    const span = activeMonths === 1 ? 'um mês' : activeMonths + ' meses';
    detailFrom('Agenda', pick('agenda', [
      'Sua agenda tem eventos em ' + span + ', a partir de ' + month + '.',
      'O primeiro evento foi em ' + month + '. Há registros em ' + span + '.',
      'A partir de ' + month + ', você teve eventos em ' + span + '.',
      'Média de ' + nf(events / activeMonths, 1) + ' eventos por mês com registros.',
      'Desde ' + month + ', ' + nf(events) + ' eventos registrados em ' + span + '.',
    ]));
  }
  const comparison = m.insights?.filter(item => item.text.length <= 92);
  const extra = comparison?.length
    ? { label: 'Comparação por mês', text: pick('comparison', comparison).text }
    : extras.length ? pick('detail', extras) : null;
  const showExtra = comparison?.length || Object.values(m.sources ?? {}).filter(s => s === 'ok').length <= 2;
  return { title, detail, outro, pivot, extra: showExtra ? extra : null };
}
