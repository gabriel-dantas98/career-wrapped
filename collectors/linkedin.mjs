#!/usr/bin/env node
// LinkedIn: reads the official data export (folder or .zip). The LinkedIn API does not expose personal activity.
// Usage: --linkedin-export=~/Downloads/Basic_LinkedInDataExport_12-10-2026.zip
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { config, writeSource, missing, monthHistogram, HOME } from '../core/lib.mjs';

const cfg = config();
const how = 'LinkedIn › Configurações › Privacidade de dados › Obter uma cópia dos seus dados. Depois rode com --linkedin-export=<zip ou pasta>.';
let src = cfg.args['linkedin-export'];
if (!src) {
  const dl = join(HOME, 'Downloads');
  const found = existsSync(dl) && readdirSync(dl).filter((f) => /linkedin.*dataexport.*\.zip$/i.test(f) || /^Basic_LinkedInDataExport/i.test(f)).sort().pop();
  if (found) src = join(dl, found);
}
if (!src) { missing(cfg, 'linkedin', 'sem export de dados do LinkedIn', how); process.exit(0); }
src = src.replace(/^~/, HOME);
if (!existsSync(src)) { missing(cfg, 'linkedin', `${src} não existe`, how); process.exit(0); }

function readEntry(name) {
  if (statSync(src).isDirectory()) {
    const p = join(src, name);
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
  }
  try { return execFileSync('unzip', ['-p', src, name], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }); } catch { return null; }
}

// Minimal CSV parser (quotes, commas, newlines inside quotes).
function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function table(name, headerStart) {
  const text = readEntry(name);
  if (!text) return null;
  const rows = parseCsv(text);
  const h = rows.findIndex((r) => r[0]?.trim() === headerStart);
  if (h < 0) return null;
  const head = rows[h];
  return rows.slice(h + 1).filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((k, i) => [k.trim(), r[i]])));
}

const connections = table('Connections.csv', 'First Name') ?? [];
const months = monthHistogram();
let newConnections = 0;
const companies = new Map();
for (const c of connections) {
  const d = new Date(c['Connected On']);
  if (d.getFullYear() !== cfg.year) continue;
  newConnections++; months[d.getMonth()]++;
  if (c.Company) companies.set(c.Company, (companies.get(c.Company) ?? 0) + 1);
}
const shares = (table('Shares.csv', 'Date') ?? []).filter((s) => new Date(s.Date).getFullYear() === cfg.year);
const recs = (table('Recommendations_Received.csv', 'First Name') ?? []).filter((r) => String(r['Creation Date'] ?? '').includes(String(cfg.year)));

writeSource(cfg, 'linkedin', {
  status: 'ok',
  totalConnections: connections.length,
  newConnections,
  months,
  distinctCompanies: companies.size,
  posts: shares.length,
  recommendationsReceived: recs.length,
  note: 'O export não traz impressões de posts; esse número só aparece no LinkedIn.',
});
