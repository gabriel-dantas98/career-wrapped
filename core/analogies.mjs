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
  const duration = years >= 1 ? nf(years, years < 10 ? 1 : 0) + ' anos'
    : days >= 1 ? nf(days, 1) + ' dias'
    : minutes >= 60 ? nf(minutes / 60, 1) + ' h'
    : minutes >= 1 ? nf(minutes) + ' min' : 'menos de um minuto';
  const beaten = HEIGHTS.filter((h) => h.m <= stackM);
  const top = beaten[beaten.length - 1] ?? null;
  const times = top ? stackM / top.m : 0;
  const hp = words / REF.harryPotterWords;
  return {
    words,
    harryPotter: hp,
    harryPotterText: hp >= 1 ? `${nf(hp)} sagas inteiras de Harry Potter` : `${nf(hp * 7, 1)} livros de Harry Potter`,
    bibles: words / REF.bibleWords,
    readingText: duration + ' lendo sem parar',
    stackM,
    stackText: stackM >= 1000 ? `${nf(stackM / 1000, 1)} km` : stackM < 1 ? `${nf(Math.ceil(sheets))} folhas` : `${nf(stackM, stackM < 10 ? 1 : 0)} m`,
    heightCompare: top ? (times >= 2 ? `${nf(Math.floor(times))}× ${top.name}` : `mais alta que ${top.name}`) : 'menos de 1,75 m',
    bars: [...HEIGHTS.filter((h) => h.m <= stackM).slice(-2), { name: 'sua pilha de A4', m: stackM }],
  };
}

export function linesAnalogy(lines) {
  const pages = lines / REF.linesPerPage;
  const wp = pages / REF.warAndPeacePages;
  return wp >= 1 ? `${nf(wp, wp < 10 ? 1 : 0)} Guerra e Paz` : `${nf(pages)} páginas de livro`;
}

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
