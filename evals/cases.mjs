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
      'intro.h1': 'Seu disco tem {luma.events} faixas. Em qual delas você pegou o microfone?',
      'intro.sub': null,
      'luma.h1': 'A ordem das faixas é fevereiro, maio e setembro.',
      'luma.sub': null,
      'turn.h1': 'Em maio você subiu ao palco. Foi a única vez nos {luma.events} eventos.',
      'archetype.pre': 'Foi essa apresentação que definiu sua classe.',
      'summary.sub': 'Pra ouvir sua voz, pule pra faixa de maio.',
      'share.pre': 'Mande pra quem você convidaria pra próxima apresentação.',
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
      hook: 'O mês com mais contribuições também teve mais conexões?', payoff: 'Os dois picos de março.', engagement: 'Uma lembrança do mês.',
    },
    avatar: {
      kind: 'shield', badge: 'hex', color: '#FFB000',
      // Two aligned peaks above a film strip.
      emblem: ['..#.#..', '..#.#..', '.#.#.#.', '#.....#', '##.##.#', '#.....#', '#######'],
    },
    copy: {
      'intro.h1': 'O mês com mais contribuições também foi o das novas conexões?',
      'intro.sub': 'Primeiro, o GitHub. Depois, um corte pro LinkedIn.',
      'contrib.h1': 'Mais da metade das suas contribuições veio de um único mês.',
      'linkedin.h1': 'Suas novas conexões vieram de {linkedin.distinctCompanies} empresas.',
      'turn.h1': 'Em março, você fez {github.março} contribuições e {linkedin.março} novas conexões.',
      'archetype.pre': 'O que contou pra sua classe foi a atividade no GitHub.',
      'summary.sub': 'Só março já responde por mais da metade de cada total.',
      'share.pre': 'Mande pra alguém que você conheceu em março.',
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
      evidence: ['activity.0'], angle: 'A tarefa que parecia rápida em uma tirinha.',
      hook: 'O primeiro quadrinho mostra uma tarefa nova.', payoff: 'Tarefas fechadas no recorte.', engagement: 'Lembrar quem viu a tarefa até o fim.',
    },
    avatar: {
      kind: 'compass', badge: 'shield', color: '#00E5FF',
      // Comic speech bubble.
      emblem: ['.#####.', '#.....#', '#.#.#.#', '#.....#', '.##.##.', '..##...', '..#....'],
    },
    copy: {
      'intro.h1': 'No primeiro quadrinho, uma tarefa nova no Linear.',
      'intro.sub': null,
      'turn.h1': 'Nesse recorte, você concluiu {activity.0} tarefas.',
      'archetype.pre': 'Sua classe no Linear',
      'summary.sub': 'Qual delas parecia coisa de cinco minutos?',
      'share.pre': 'Manda pra quem lembra quanto tempo levou.',
    },
  },
];
