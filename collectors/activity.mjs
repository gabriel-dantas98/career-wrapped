// Import an already approved local summary. Never invoke a browser, MCP server or desktop.
import { readFileSync } from 'node:fs';
import { config, missing, writeSource } from '../core/lib.mjs';

const cfg = config();
const file = cfg.args['activity-file'];
if (!cfg.profile || typeof file !== 'string') throw new Error('Informe --profile e --activity-file.');
const data = JSON.parse(readFileSync(file, 'utf8'));
if (data.profile !== cfg.profile || data.year !== cfg.year) throw new Error('Perfil ou ano incompatível.');
if (!Array.isArray(data.metrics) || data.metrics.length > 3) throw new Error('Informe até três métricas.');
const seen = new Set();
const valid = (s, limit) => typeof s === 'string' && s.trim() && s.length <= limit && /^[\p{L}\p{M}\d .()+-]+$/u.test(s);
const metrics = data.metrics.map(({ service, channel, label, count, coverage }) => {
  if (!valid(service, 20) || !valid(label, 42) || !['mcp', 'browser', 'desktop'].includes(channel)
      || !Number.isSafeInteger(count) || count < 0 || !['partial', 'full'].includes(coverage))
    throw new Error('Métrica inválida. Confira references/consent.md.');
  const key = [service, label].map(v => v.trim().toLowerCase()).join('/');
  if (seen.has(key)) throw new Error('Métrica duplicada.');
  seen.add(key);
  return { service, channel, label, count, coverage };
}).filter(m => m.count > 0);
if (metrics.length) writeSource(cfg, 'activity', { status: 'ok', metrics });
else missing(cfg, 'activity', 'Sem atividade positiva', 'Confira o período.');
