// Pick only stories supported by this snapshot. No shared state, prompt text or raw IDs in output.
import { createHash } from 'node:crypto';
import { MONTH_NAMES, nf, plural } from './analogies.mjs';

const packs = {
  reviews: ['O outro lado do código', 'O que você viu antes do merge?', 'Entre uma mudança e outra, um segundo olhar.', 'Também existe autoria em uma boa revisão.'],
  repos: ['Primeiras páginas', 'Quantas vezes você começou do zero?', 'Todo projeto começa com uma pasta vazia.', 'A história também passa pelos novos repositórios.'],
  git: ['O ritmo do GitHub', 'Seu calendário tem uma assinatura.', 'O ano contado em quadradinhos.', 'Vamos ler as entrelinhas do seu gráfico.'],
  prompts: ['Diário de perguntas', 'O que cabe em uma conversa?', 'Seu ano também foi escrito em perguntas.', 'Uma caixa de texto, muitos caminhos.'],
  cursor: ['Nos bastidores do editor', 'O editor também guardou parte da história.', 'Vamos olhar de perto as linhas de código.', 'Uma pista ficou no histórico do Cursor.'],
  tokens: ['Nas entrelinhas', 'Quanto texto passou pelas suas ferramentas?', 'Um ano contado em pedaços de texto.', 'Sua retrospectiva também cabe em tokens.'],
  talks: ['O outro lado do microfone', 'Desta vez, a palavra era sua.', 'Uma história que também passou pelo palco.', 'Hora de olhar para quem estava no palco.'],
  agenda: ['A agenda conta', 'Qual foi o ritmo do seu calendário?', 'A agenda também guarda uma memória do ano.', 'Entre datas e crachás, uma retrospectiva.'],
  network: ['Novas conexões', 'Como mudou o mapa da sua rede?', 'O ano pelos contatos que chegaram.', 'Vamos seguir as novas conexões.'],
  posts: ['Em público', 'O que saiu dos rascunhos?', 'Seu ano também passou pelo feed.', 'Uma retrospectiva das suas publicações.'],
  mentions: ['Em outras palavras', 'O olhar de quem trabalhou com você.', 'Sua história também tem outras vozes.', 'O ano pelas palavras de outras pessoas.'],
  threads: ['Fios da conversa', 'Cada conversa abre outra possibilidade.', 'Seu ano deixou uma trilha de conversas.', 'O que ficou registrado no Codex?'],
};

export function narrative(m, variant = '') {
  const choices = [];
  const add = (key, value, label, one) => {
    if (Number.isFinite(value) && value > 0) choices.push({ key, value, label: plural(value, one, label) });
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
  const [title, ...openings] = packs[lead.key];
  const fact = nf(lead.value) + ' ' + lead.label;
  const detail = pick('detailStyle', [fact, 'No ano, ' + fact, 'Em números · ' + fact, 'No recorte, ' + fact]);
  const intro = pick('intro', openings);
  const outro = pick('outro', [
    'Nos créditos deste ano, ' + fact + '.',
    'A cena que abriu o ano ganhou um lugar nos créditos.',
    'A primeira pista estava lá no começo. ' + fact + '.',
  ]);
  const pivot = pick('pivot', ['Seu papel na squad…', 'Uma pista para a sua classe…', 'Sua classe deste ano…', 'Pelos seus registros…']);
  const extras = [];
  const detailFrom = (label, text) => extras.push({ label, text });
  if (m.github?.reviews > 0 && m.github.prs > 0)
    detailFrom('Colaboração', nf(m.github.reviews) + ' reviews e ' + nf(m.github.prs) + ' PRs abertos.');
  if (m.ai?.claudeDays > 0) detailFrom('Claude Code', nf(m.ai.claudeDays) + ' dias com prompts no histórico.');
  if (m.ai?.codexProjects > 0) detailFrom('Codex', nf(m.ai.codexProjects) + ' diretórios diferentes nas conversas.');
  if (m.ai?.cursorAiPct != null && m.ai.cursorAdded > 0)
    detailFrom('Cursor', m.ai.cursorAiPct + '% das linhas adicionadas nos commits avaliados vieram da IA.');
  if (m.linkedin?.distinctCompanies > 0)
    detailFrom('LinkedIn', nf(m.linkedin.distinctCompanies) + ' empresas diferentes nas novas conexões.');
  if (m.luma?.activeMonths > 0) {
    const { activeMonths, firstMonth, events } = m.luma;
    const month = MONTH_NAMES[firstMonth];
    const span = activeMonths === 1 ? 'um mês' : activeMonths + ' meses';
    detailFrom('Agenda', pick('agenda', [
      'Eventos em ' + span + '. Primeiro registro em ' + month + '.',
      'Tudo começou em ' + month + '. A agenda registra eventos em ' + span + '.',
      'No calendário, ' + span + ' com eventos. O primeiro foi em ' + month + '.',
      'Média de ' + nf(events / activeMonths, 1) + ' eventos por mês com registros.',
      'Desde ' + month + ', ' + nf(events) + ' eventos registrados em ' + span + '.',
    ]));
  }
  const comparison = m.insights?.filter(item => item.text.length <= 92);
  const extra = comparison?.length
    ? { label: 'Pistas nos registros', text: pick('comparison', comparison).text }
    : extras.length ? pick('detail', extras) : null;
  return { title, detail, intro, outro, pivot, extra };
}
