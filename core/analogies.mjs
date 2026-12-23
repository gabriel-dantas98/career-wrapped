// Deterministic analogies. Every comparison is computed from a fixed reference table, so the same data
// always yields the same sentence. Reference values are approximations, stated here once.
export const REF = {
  wordsPerToken: 0.75,          // English-ish average; PT-BR is a bit lower, good enough for a joke
  wordsPerA4: 500,
  a4ThicknessM: 0.0001,         // 0,1 mm per sheet
  readingWpm: 250,
  harryPotterWords: 1_084_000,  // seven books
  bibleWords: 783_000,
  warAndPeacePages: 1_225,
  linesPerPage: 50,
  busSeats: 50,
};

const HEIGHTS = [
  { name: 'uma pessoa', m: 1.75 },
  { name: 'uma girafa', m: 5.5 },
  { name: 'um prédio de 3 andares', m: 9 },
  { name: 'o Cristo Redentor', m: 38 },
  { name: 'o Edifício Itália', m: 165 },
  { name: 'a Torre Eiffel', m: 330 },
  { name: 'o Burj Khalifa', m: 828 },
];

export const nf = (n, d = 0) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(n);

/** Portuguese count agreement: 1 PR, 0 PRs, 2 PRs. */
export const plural = (n, one, many) => (n === 1 ? one : many);

export function compact(n) {
  if (n >= 1e9) return { v: nf(n / 1e9, n >= 1e10 ? 0 : 2), unit: 'bilhões' };
  if (n >= 1e6) return { v: nf(n / 1e6, n >= 1e7 ? 0 : 1), unit: 'milhões' };
  if (n >= 1e4) return { v: nf(n / 1e3, 0), unit: 'mil' };
  return { v: nf(n), unit: '' };
}

export function tokenAnalogies(tokens) {
  const words = tokens * REF.wordsPerToken;
  const sheets = words / REF.wordsPerA4;
  const stackM = sheets * REF.a4ThicknessM;
  const minutes = words / REF.readingWpm;
  const years = minutes / 60 / 24 / 365;
  const days = minutes / 60 / 24;
  const beaten = HEIGHTS.filter((h) => h.m <= stackM);
  const top = beaten[beaten.length - 1] ?? null;
  const times = top ? stackM / top.m : 0;
  const hp = words / REF.harryPotterWords;
  return {
    words,
    harryPotter: hp,
    harryPotterText: hp >= 1.5 ? `${nf(hp)} sagas inteiras de Harry Potter` : hp >= 1 ? 'uma saga inteira de Harry Potter'
      : hp * 7 >= 2 ? `${nf(hp * 7, 1)} livros de Harry Potter` : hp * 7 >= 1 ? 'um livro de Harry Potter' : 'menos de um livro de Harry Potter',
    bibles: words / REF.bibleWords,
    readingText: years >= 1 ? `${nf(years, years < 10 ? 1 : 0)} ${years < 2 ? 'ano' : 'anos'} lendo sem parar`
      : days >= 1.5 ? `${nf(days)} dias lendo sem parar` : days >= 1 ? '1 dia lendo sem parar' : 'menos de 1 dia lendo sem parar',
    stackM,
    stackText: stackM >= 1000 ? `${nf(stackM / 1000, 1)} km` : stackM >= 1 ? `${nf(stackM, stackM < 10 ? 1 : 0)} m` : `${nf(Math.max(1, stackM * 100))} cm`,
    heightCompare: top ? (times >= 2 ? `${nf(Math.floor(times))}× ${top.name}` : `mais alta que ${top.name}`) : stackM >= 1.4 ? 'quase da sua altura' : 'ainda cabe do lado da mesa',
    bars: [...HEIGHTS.filter((h) => h.m <= stackM).slice(-2), { name: 'sua pilha de A4', m: stackM }],
  };
}

export function linesAnalogy(lines) {
  const pages = lines / REF.linesPerPage;
  const wp = pages / REF.warAndPeacePages;
  return wp >= 1 ? `${nf(wp, wp < 10 ? 1 : 0)} Guerra e Paz` : pages >= 1.5 ? `${nf(pages)} páginas de livro` : 'uma página de livro';
}

// ---------- lines that depend on the number: shared by the video and the HTML stories ----------
// Every joke that makes a claim about the person checks the number first.

export const NIGHT_OWL_PCT = 30;

export function prRate(perDay) {
  return perDay >= 0.1 ? `${nf(perDay, 1)} por dia útil` : `1 a cada ${nf(1 / Math.max(perDay, 1 / 366))} dias úteis`;
}

/** Few reviews next to the PRs opened. */
export const isSoloist = (g) => g.prs > 0 && g.reviews < g.prs / 20;

export function reviewsLine(g) {
  if (!g.reviews) return 'Nenhuma review. O porteiro tirou o ano sabático.';
  const n = `E ${nf(g.reviews)} ${plural(g.reviews, 'review', 'reviews')}.`;
  if (isSoloist(g)) return `${n} O porteiro tirou o ano sabático.`;
  return g.reviews > g.prs ? `${n} Você leu mais PR do que abriu.` : `${n} O porteiro bateu ponto.`;
}

export const fridayNote = (n) => (n > 0 ? 'numa sexta-feira. Coragem que não se ensina' : 'numa sexta-feira. Fim de semana em paz');

export function medianPrNote(lines) {
  if (lines <= 400) return 'no seu PR típico. Review civilizada';
  return lines <= 1500 ? 'no seu PR típico. Review com pausa pro café' : 'no seu PR típico. Review com índice e capítulos';
}

export function nightLine(pct) {
  if (pct < 1) return 'Quase nada depois das 22h. Sono em dia.';
  return pct < 10 ? `Só ${pct}% dos prompts depois das 22h. Sono em dia.` : `${pct}% dos prompts depois das 22h.`;
}

export function lumaLine(l) {
  if (!l.hosted) return 'Teve gente que te viu de corpo inteiro. Não só da webcam pra cima.';
  return l.hosted === l.events ? (l.events === 1 ? 'E você tava no palco.' : 'Em todos, você tava no palco.') : `Em ${l.hosted} deles, você tava no palco.`;
}

export const linkedinLine = (l) => (l.newConnections >= REF.busSeats ? 'Sua rede cresceu tipo grupo da família em dezembro.' : 'Rede enxuta. Dá pra lembrar o nome de todo mundo.');

/** "17/06" when Claude transcripts from before that day were already deleted, else null. */
export const claudeSince = (t) => (t?.claudePartialFrom ? t.claudePartialFrom.split('-').reverse().slice(0, 2).join('/') : null);
export const partialTokensNote = (t) => (claudeSince(t) ? `Claude contado só desde ${claudeSince(t)}: ele apaga o histórico antigo.` : null);


export function perBusinessDay(count, year, now = new Date()) {
  const end = now.getFullYear() === year ? now : new Date(year, 11, 31);
  let d = new Date(year, 0, 1), days = 0;
  while (d <= end) { const w = d.getDay(); if (w !== 0 && w !== 6) days++; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
  return days ? count / days : 0;
}

export function hourPersona(hour) {
  if (hour >= 22 || hour <= 3) return { label: 'fuso da coruja', joke: 'Seu código acorda quando a cidade dorme.' };
  if (hour <= 8) return { label: 'turno do galo', joke: 'Commit antes do café. Respeito.' };
  if (hour <= 17) return { label: 'horário comercial', joke: 'Um ser humano funcional. Raro por aqui.' };
  return { label: 'pós-expediente', joke: 'O expediente acaba. O terminal, não.' };
}

export const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
export const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
