// Fictional, annual aggregates. Never read a developer's local .wrapped data here.
import { insights } from '../core/insights.mjs';

const series = (...values) => [...values, ...Array(12 - values.length).fill(0)];
const github = { status: 'ok', months: series(5, 9, 34) };
const linkedin = { status: 'ok', months: series(1, 2, 8) };

export const cases = [
  {
    id: 'agenda', soundtrack: 'samba-rock', refs: 'music', preset: 'oceano', expected: 'Bardo da Squad',
    prompt: 'Minha agenda em forma de disco, com trilha de samba-rock. Na virada, cite o mês em que fui ao palco. Faça o final conversar com o início.',
    metrics: {
      sources: { luma: 'ok' },
      luma: { events: 3, hosted: 1, activeMonths: 3, firstMonth: 1, months: series(0,1,0,0,1,0,0,0,1),
        hostedMonths: series(0,0,0,0,1), list: [{ date: '2026-05-17', name: 'Oficina local', hosted: true }] },
    },
    plan: {
      evidence: ['luma.events', 'luma.hosted.maio'], angle: 'A agenda como disco.',
      hook: 'Em qual faixa está sua voz?', payoff: 'A apresentação de maio.', engagement: 'Convidar a dupla para ouvir a faixa de maio.',
    },
    avatar: {
      kind: 'lyre', badge: 'round', color: '#7FE3D0',
      // Microphone, stand and base.
      emblem: ['..###..', '..###..', '#.###.#', '#..#..#', '.#####.', '...#...', '..###..'],
    },
    copy: {
      'intro.h1': 'Se a sua agenda fosse um disco, qual faixa teria a sua voz?',
      'intro.sub': 'São {luma.events} faixas. Uma delas veio com microfone.',
      'luma.h1': 'Fevereiro, maio e setembro.',
      'luma.sub': 'Dá uma olhada nos créditos da faixa do meio.',
      'turn.h1': 'Em maio, o palco foi seu. Foi a única vez nos {luma.events} eventos da agenda.',
      'archetype.pre': 'O microfone já tem dono.',
      'summary.sub': 'Na faixa de maio, a voz nos créditos é a sua.',
      'share.pre': 'Compartilhe com a sua dupla.',
    },
  },
  {
    id: 'coincidencia', refs: 'cinema', preset: 'terminal', expected: 'Guardião do Código',
    prompt: 'Faça uma montagem de cinema com a coincidência dos dois picos. Cite o mês e os dois números seguidos de suas unidades na virada.',
    metrics: {
      sources: { github: 'ok', linkedin: 'ok' },
      github: { months: github.months, contributions: 48, peakMonth: 2, prs: 0, reviews: 0, reposCreated: 0,
        perBusinessDay: 0, reposTiny: 0, linesAdded: 0, linesDeleted: 0, languages: [], topRepos: [] },
      linkedin: { months: linkedin.months, newConnections: 11, distinctCompanies: 6 },
      insights: insights({ github, linkedin }),
    },
    plan: {
      evidence: ['github.março', 'linkedin.março'], angle: 'Dois calendários em tela dividida.',
      hook: 'Qual quadro se alinha?', payoff: 'Os dois picos de março.', engagement: 'Uma lembrança do mês.',
    },
    avatar: {
      kind: 'shield', badge: 'hex', color: '#FFB000',
      // Two aligned peaks above a film strip.
      emblem: ['..#.#..', '..#.#..', '.#.#.#.', '#.....#', '##.##.#', '#.....#', '#######'],
    },
    copy: {
      'intro.h1': 'Em que mês as duas telas entram em sincronia?',
      'intro.sub': 'De um lado, o código. Do outro, as novas conexões.',
      'contrib.h1': 'Guarde o mês do prédio mais alto.',
      'linkedin.h1': 'Agora, corte para as pessoas.',
      'turn.h1': 'Dois picos em março. {github.março} contribuições e {linkedin.março} novas conexões.',
      'archetype.pre': 'Nos créditos do código, uma classe…',
      'summary.sub': 'Março juntou os dois picos no mesmo quadro.',
      'share.pre': 'Compartilhe com quem estava na cena.',
    },
  },
  {
    id: 'parcial', refs: 'comic', preset: 'synthwave', expected: 'Explorador de Missões',
    prompt: 'Use quadrinhos. Só tenho um recorte do Linear. Na virada, explicite o recorte parcial e quantas tarefas concluí.',
    metrics: {
      sources: { activity: 'ok' },
      activity: [{ service: 'Linear', channel: 'mcp', count: 17, label: 'tarefas concluídas', coverage: 'partial' }],
    },
    plan: {
      evidence: ['activity.0'], angle: 'Uma página encontrada no Linear.',
      hook: 'Quantos finais cabem na página?', payoff: 'Tarefas fechadas no recorte.', engagement: 'Escolher uma capa.',
    },
    avatar: {
      kind: 'compass', badge: 'shield', color: '#00E5FF',
      // Comic speech bubble.
      emblem: ['.#####.', '#.....#', '#.#.#.#', '#.....#', '.##.##.', '..##...', '..#....'],
    },
    copy: {
      'intro.h1': 'Quantos finais cabem numa página do Linear?',
      'intro.sub': 'A edição está incompleta, mas os últimos quadrinhos ficaram.',
      'turn.h1': 'Só nesse recorte do Linear, {activity.0} tarefas concluídas.',
      'archetype.pre': 'Na capa dessa edição…',
      'summary.sub': 'Fim da página. O resto do gibi ainda está no Linear.',
      'share.pre': 'Mostre sua classe a quem desenhou essa página com você.',
    },
  },
];
