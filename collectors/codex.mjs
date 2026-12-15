#!/usr/bin/env node
// Codex: threads and tokens from ~/.codex/state_5.sqlite (read-only) and prompts from ~/.codex/history.jsonl.
import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config, writeSource, missing, readJsonl, hourHistogram, monthHistogram, inRange, topEntries, topPrompt, HOME } from '../core/lib.mjs';

const cfg = config();
const root = cfg.args['codex-dir'] ?? join(HOME, '.codex');
const stateFile = existsSync(root) && readdirSync(root).filter((f) => /^state_\d+\.sqlite$/.test(f)).sort().pop();
if (!stateFile) { missing(cfg, 'codex', `nenhum state_*.sqlite em ${root}`, 'Use o Codex nesta máquina ou passe --codex-dir.'); process.exit(0); }

const db = new DatabaseSync(join(root, stateFile), { readOnly: true });
const rows = db.prepare('SELECT created_at, tokens_used, model, cwd, source FROM threads WHERE created_at >= ? AND created_at < ?')
  .all(Math.floor(cfg.from.getTime() / 1000), Math.floor(cfg.to.getTime() / 1000));
db.close();

let tokens = 0, biggest = 0;
const hours = hourHistogram(), months = monthHistogram();
const models = new Map(), projects = new Set();
for (const r of rows) {
  tokens += r.tokens_used; biggest = Math.max(biggest, r.tokens_used);
  const ts = new Date(r.created_at * 1000);
  hours[ts.getHours()]++; months[ts.getMonth()]++;
  if (r.model) models.set(r.model, (models.get(r.model) ?? 0) + 1);
  if (r.cwd) projects.add(r.cwd);
}

const prompts = [];
readJsonl(join(root, 'history.jsonl'), (row) => {
  if (typeof row.text === 'string' && inRange(new Date(row.ts * 1000), cfg)) prompts.push(row.text);
});

writeSource(cfg, 'codex', {
  status: rows.length ? 'ok' : 'empty',
  reason: rows.length ? undefined : 'nenhuma thread no ano',
  threads: rows.length,
  tokens: { total: tokens, biggestThread: biggest },
  projects: projects.size,
  models: topEntries(models, 5),
  hours, months,
  prompts: { total: prompts.length, top: topPrompt(prompts) },
});
