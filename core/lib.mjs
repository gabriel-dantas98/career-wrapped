// Shared helpers for the Career Wrapped collectors. Node >= 22, no dependencies.
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const HOME = homedir();

export function parseArgs(argv = process.argv.slice(2)) {
  const out = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) out[m[1]] = m[2] ?? true;
  }
  return out;
}

/** The year being wrapped when nobody says: in January people still want the year that just ended. */
export function defaultYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

export function config() {
  const args = parseArgs();
  const year = Number(args.year ?? process.env.WRAPPED_YEAR ?? defaultYear());
  const profile = args.profile;
  if (profile !== undefined && (typeof profile !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(profile)))
    throw new Error('Perfil inválido. Use letras, números, - ou _.');
  if (!Number.isInteger(year) || year < 1900 || year > 9999) throw new Error('Ano inválido.');
  const base = args.out ?? process.env.WRAPPED_OUT ?? join(process.cwd(), '.wrapped');
  const outDir = profile ? join(base, 'profiles', profile, String(year)) : base;
  return {
    profile,
    args,
    year,
    outDir,
    dataDir: join(outDir, 'data'),
    from: new Date(year, 0, 1),
    to: new Date(year + 1, 0, 1),
  };
}

export function inRange(date, cfg) {
  const t = date instanceof Date ? date.getTime() : Number(date);
  return Number.isFinite(t) && t >= cfg.from.getTime() && t < cfg.to.getTime();
}

export function writeSource(cfg, source, payload) {
  mkdirSync(cfg.dataDir, { recursive: true });
  const file = join(cfg.dataDir, `${source}.json`);
  const body = { ...payload, source, profile: cfg.profile, year: cfg.year, collectedAt: new Date().toISOString() };
  writeFileSync(file, JSON.stringify(body, null, 2) + '\n');
  const status = body.status === 'ok' ? 'ok' : `${body.status}: ${body.reason ?? ''}`;
  console.log(`[${source}] ${status} -> ${file}`);
  return body;
}

export function missing(cfg, source, reason, howTo) {
  return writeSource(cfg, source, { status: 'missing', reason, howTo });
}

export function readJsonl(file, onRow) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, 'utf8');
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { onRow(JSON.parse(line)); } catch { /* skip malformed line */ }
  }
}

export function walk(dir, predicate, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, predicate, acc);
    else if (predicate(p)) acc.push(p);
  }
  return acc.sort();
}

export function hourHistogram() { return Array.from({ length: 24 }, () => 0); }
export function monthHistogram() { return Array.from({ length: 12 }, () => 0); }

export function topEntries(map, n = 5) {
  return [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

// Most repeated prompt, ignoring slash commands and very short inputs.
export function topPrompt(prompts) {
  const counts = new Map();
  for (const p of prompts) {
    const norm = String(p).trim().toLowerCase().replace(/\s+/g, ' ');
    if (norm.length < 8 || norm.length > 80 || norm.startsWith('/')) continue;
    counts.set(norm, (counts.get(norm) ?? 0) + 1);
  }
  const [top] = topEntries(counts, 1);
  return top && top.count >= 3 ? { text: top.key, count: top.count } : null;
}
