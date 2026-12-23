// Calls (Claude) and conversations (Codex) are not comparable. Weight the
// recorded model by the tokens attributed to its response or conversation.
import { nf } from './analogies.mjs';
import references from '../refs/2026.json' with { type: 'json' };

export function recordModel(map, id, tokens) {
  if (typeof id !== 'string' || !Number.isSafeInteger(tokens) || tokens <= 0) return;
  const name = id.trim();
  if (!/^[a-z0-9][a-z0-9 ._:/+-]{0,79}$/i.test(name) || /^(unknown|null|none|default|auto|n\/a)$/i.test(name)) return;
  if (name.includes('://') || name.includes('..') || /^[a-z]:\//i.test(name)) return;
  map.set(name, (map.get(name) ?? 0) + tokens);
}

export function modelLeader(sources) {
  const totals = new Map();
  for (const source of sources) {
    if (source.status !== 'ok') continue;
    for (const [name, tokens] of source.modelTokens ?? []) recordModel(totals, name, tokens);
  }
  if (!totals.size) return null;
  const attributed = [...totals.values()].reduce((sum, count) => sum + count, 0);
  const highest = Math.max(...totals.values());
  const winners = [...totals.keys()].filter(name => totals.get(name) === highest);
  return { name: winners.length === 1 ? winners[0] : null, tied: winners.length, tokens: highest, attributed };
}

// This is a hypothetical comparison with a published ChatGPT average.
// A logged human prompt is not a count of model calls or a water meter.
export const waterReference = references.refs.find(r => r.id === 'chatgptWater');
const { gallonsPerQuery, litersPerGallon } = waterReference.anchors;
const capacities = references.refs.find(r => r.id === 'waterContainers').anchors;
const containers = {
  monster: ['latinha', 'latinhas', `de Monster (${capacities.monster * 1000} mL)`, 'da próxima'],
  cocaCola: ['garrafa', 'garrafas', `de Coca-Cola de ${capacities.cocaCola} L`, 'da próxima'],
  galao: ['galão', 'galões', `de água de ${capacities.galao} L`, 'do próximo'],
};

export function waterScale(prompts) {
  if (!Number.isSafeInteger(prompts) || prompts < 1) return null;
  const liters = prompts * gallonsPerQuery * litersPerGallon;
  const unit = liters >= capacities.galao ? 'galao' : liters >= capacities.cocaCola ? 'cocaCola' : 'monster';
  // Round once in hundredths of the container, before formatting liters for display.
  const hundredths = Math.round(liters / capacities[unit] * 100);
  return { liters, unit, full: Math.floor(hundredths / 100), percent: hundredths % 100 };
}

export function waterComparison(prompts) {
  const scale = waterScale(prompts);
  if (!scale) return null;
  const { liters, unit, full, percent } = scale;
  const [singular, plural, label, next] = containers[unit];
  const name = (full > 1 ? plural : singular) + ' ' + label;
  const amount = full
    ? nf(full) + ' ' + name + (percent ? ' e ' + percent + '% ' + next : '')
    : (percent || 'Menos de 1') + '% de uma ' + name;
  const rounded = nf(Number(liters.toPrecision(2)), 5);
  const subject = prompts === 1 ? 'esse prompt fosse uma consulta média' : 'os ' + nf(prompts) + ' prompts fossem consultas médias';
  return { reference: waterReference.id, water: { unit, full, percent }, v: '≈ ' + rounded + ' L de água', l: amount + ', se ' + subject + ' ao ChatGPT (2025).' };
}
