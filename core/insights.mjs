// Descriptive comparisons only. Never infer attendance, causality or missing months.
import { MONTH_NAMES, nf } from './analogies.mjs';

export function insights(annual) {
  const candidates = [];
  const series = [
    ['github', 'contribuições', annual.github?.months],
    ['luma', 'eventos', annual.luma?.months],
    ['linkedin', 'conexões', annual.linkedin?.months],
    ['claude', 'prompts no Claude', annual.claude?.prompts?.months],
    ['codex', 'prompts no Codex', annual.codex?.prompts?.months],
  ].filter(([key, , counts]) => annual[key]?.status === 'ok' &&
    counts?.length === 12 && counts.every(n => Number.isSafeInteger(n) && n >= 0));

  for (const [i, [a, labelA, xs]] of series.entries()) {
    for (const [b, labelB, ys] of series.slice(i + 1)) {
      const overlap = xs.map((_, k) => k).filter(k => xs[k] && ys[k]);
      if (overlap.length < 3) continue;
      const peak = values => {
        const max = Math.max(...values);
        return max >= 2 && values.indexOf(max) === values.lastIndexOf(max) ? values.indexOf(max) : -1;
      };
      const p = peak(xs), q = peak(ys);
      if (!overlap.includes(p) || !overlap.includes(q)) continue;
      const month = MONTH_NAMES[p];
      const evidence = { sources: [a, b], month: p + 1, sharedMonths: overlap.length, values: [xs[p], ys[p]] };
      if (p === q) {
        candidates.push({ ...evidence, text: `Dois picos em ${month} · ${nf(xs[p])} ${labelA} e ${nf(ys[p])} ${labelB}.` });
      } else if (ys[p] >= 2 && ys[p] * 2 <= ys[q] && xs[q] * 2 <= xs[p]) {
        candidates.push({ ...evidence, otherMonth: q + 1, otherValues: [xs[q], ys[q]],
          text: `Em ${month}, ${nf(xs[p])} ${labelA} e ${nf(ys[p])} ${labelB}. Em ${MONTH_NAMES[q]}, ${nf(xs[q])} e ${nf(ys[q])}.` });
      }
    }
  }
  return candidates;
}
