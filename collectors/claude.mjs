#!/usr/bin/env node
// Claude Code: token usage from local transcripts (~/.claude/projects) and prompts from ~/.claude/history.jsonl.
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { recordModel } from '../core/ai.mjs';
import { config, writeSource, missing, readJsonl, walk, hourHistogram, monthHistogram, inRange, topPrompt, HOME } from '../core/lib.mjs';

const cfg = config();
const root = cfg.args['claude-dir'] ?? join(HOME, '.claude');
if (!existsSync(root)) { missing(cfg, 'claude', `${root} não existe`, 'Use o Claude Code nesta máquina ou passe --claude-dir.'); process.exit(0); }

// 1) Token usage. Each assistant API response is counted once (dedupe by requestId/message id).
const seen = new Set();
const tok = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
const sessions = new Map();
const modelTokens = new Map();
const tokenHours = hourHistogram();
let firstLog = null, lastLog = null;
for (const file of walk(join(root, 'projects'), (p) => p.endsWith('.jsonl'))) {
  readJsonl(file, (row) => {
    const u = row?.message?.usage;
    if (row?.type !== 'assistant' || !u || !row.timestamp) return;
    const ts = new Date(row.timestamp);
    if (!inRange(ts, cfg)) return;
    const key = row.requestId ?? row.message.id ?? row.uuid;
    if (key) {
      if (seen.has(key)) return;
      seen.add(key);
    }
    const total = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.output_tokens ?? 0);
    tok.input += u.input_tokens ?? 0;
    tok.cacheWrite += u.cache_creation_input_tokens ?? 0;
    tok.cacheRead += u.cache_read_input_tokens ?? 0;
    tok.output += u.output_tokens ?? 0;
    const sid = row.sessionId ?? file;
    sessions.set(sid, (sessions.get(sid) ?? 0) + total);
    recordModel(modelTokens, row.message.model, total);
    tokenHours[ts.getHours()]++;
    if (!firstLog || ts < firstLog) firstLog = ts;
    if (!lastLog || ts > lastLog) lastLog = ts;
  });
}
const tokenTotal = tok.input + tok.cacheWrite + tok.cacheRead + tok.output;
const biggest = [...sessions.values()].sort((a, b) => b - a)[0] ?? 0;

// 2) Prompts typed (history keeps more than transcripts do).
const prompts = cfg.args['show-prompts'] === true ? [] : null;
const promptHours = hourHistogram();
const promptMonths = monthHistogram();
const projects = new Map();
const days = new Set();
let firstPrompt = null;
readJsonl(join(root, 'history.jsonl'), (row) => {
  const ts = new Date(row.timestamp);
  if (!inRange(ts, cfg) || typeof row.display !== 'string') return;
  prompts?.push(row.display);
  if (!firstPrompt || ts < firstPrompt) firstPrompt = ts;
  promptHours[ts.getHours()]++;
  promptMonths[ts.getMonth()]++;
  days.add(ts.toDateString());
  if (row.project) projects.set(row.project, (projects.get(row.project) ?? 0) + 1);
});

const promptCount = promptHours.reduce((sum, count) => sum + count, 0);
writeSource(cfg, 'claude', {
  status: tokenTotal || promptCount ? 'ok' : 'empty',
  reason: tokenTotal || promptCount ? undefined : 'nenhum uso no ano',
  tokens: { total: tokenTotal, ...tok, apiCalls: tokenHours.reduce((sum, count) => sum + count, 0), sessions: sessions.size, biggestSession: biggest,
    coverage: { from: firstLog?.toISOString() ?? null, to: lastLog?.toISOString() ?? null,
      note: 'O Claude Code apaga transcrições antigas; tokens cobrem só o que ainda está em disco.' } },
  modelTokens: [...modelTokens],
  prompts: { total: promptCount, firstAt: firstPrompt?.toISOString() ?? null, activeDays: days.size, projects: projects.size, hours: promptHours, months: promptMonths, top: prompts ? topPrompt(prompts) : null },
  tokenHours,
});
