#!/usr/bin/env node
// Codex: threads and tokens from ~/.codex/state_5.sqlite (read-only) and prompts from ~/.codex/history.jsonl.
import { join } from 'node:path';
import { existsSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { recordModel } from '../core/ai.mjs';
import { config, writeSource, missing, readJsonl, hourHistogram, monthHistogram, inRange, topPrompt, HOME } from '../core/lib.mjs';

const cfg = config();
const root = cfg.args['codex-dir'] ?? join(HOME, '.codex');
const stateFile = existsSync(root) && readdirSync(root).filter((f) => /^state_\d+\.sqlite$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop();
if (!stateFile && !existsSync(join(root, 'history.jsonl'))) { missing(cfg, 'codex', `nenhum histórico ou state_*.sqlite em ${root}`, 'Use o Codex nesta máquina ou passe --codex-dir.'); process.exit(0); }

let rows = [];
if (stateFile) {
  const db = new DatabaseSync(join(root, stateFile), { readOnly: true });
  try {
    const hasModel = db.prepare('PRAGMA table_info(threads)').all().some(column => column.name === 'model');
    const model = hasModel ? 'model' : 'NULL AS model';
    rows = db.prepare(`SELECT created_at, tokens_used, ${model}, cwd FROM threads WHERE created_at >= ? AND created_at < ?`)
      .all(Math.floor(cfg.from.getTime() / 1000), Math.floor(cfg.to.getTime() / 1000));
  } finally {
    db.close();
  }
}

let tokens = 0, biggest = 0;
const hours = hourHistogram(), months = monthHistogram();
const modelTokens = new Map(), projects = new Set();
for (const r of rows) {
  tokens += r.tokens_used; biggest = Math.max(biggest, r.tokens_used);
  const ts = new Date(r.created_at * 1000);
  hours[ts.getHours()]++; months[ts.getMonth()]++;
  recordModel(modelTokens, r.model, r.tokens_used);
  if (r.cwd) projects.add(r.cwd);
}

const prompts = cfg.args['show-prompts'] === true ? [] : null, promptHours = hourHistogram(), promptMonths = monthHistogram();
readJsonl(join(root, 'history.jsonl'), (row) => {
  const ts = new Date(row.ts * 1000);
  if (typeof row.text !== 'string' || !inRange(ts, cfg)) return;
  prompts?.push(row.text);
  promptHours[ts.getHours()]++;
  promptMonths[ts.getMonth()]++;
});

const promptCount = promptHours.reduce((sum, count) => sum + count, 0);
writeSource(cfg, 'codex', {
  status: rows.length || promptCount ? 'ok' : 'empty',
  reason: rows.length || promptCount ? undefined : 'nenhuma thread no ano',
  threads: rows.length,
  tokens: { total: tokens, biggestThread: biggest },
  projects: projects.size,
  modelTokens: [...modelTokens],
  hours, months,
  prompts: { total: promptCount, hours: promptHours, months: promptMonths, top: prompts ? topPrompt(prompts) : null },
});
