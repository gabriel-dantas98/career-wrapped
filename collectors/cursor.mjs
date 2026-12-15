#!/usr/bin/env node
// Cursor: AI code tracking database (~/.cursor/ai-tracking/ai-code-tracking.db), read-only.
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config, writeSource, missing, HOME } from '../core/lib.mjs';

const cfg = config();
const file = cfg.args['cursor-db'] ?? join(HOME, '.cursor', 'ai-tracking', 'ai-code-tracking.db');
if (!existsSync(file)) { missing(cfg, 'cursor', `${file} não existe`, 'Use o Cursor com AI code tracking ou passe --cursor-db.'); process.exit(0); }

const db = new DatabaseSync(file, { readOnly: true });
const from = cfg.from.getTime(), to = cfg.to.getTime();
const q = (sql, ...p) => db.prepare(sql).all(...p);

// Each row in ai_code_hashes is one AI-written line, keyed by its hash.
const bySource = q('SELECT source, COUNT(*) AS n FROM ai_code_hashes WHERE createdAt >= ? AND createdAt < ? GROUP BY source ORDER BY n DESC', from, to);
const byExt = q('SELECT fileExtension AS ext, COUNT(*) AS n FROM ai_code_hashes WHERE createdAt >= ? AND createdAt < ? GROUP BY ext ORDER BY n DESC LIMIT 5', from, to);
const span = q('SELECT MIN(createdAt) AS a, MAX(createdAt) AS b, COUNT(DISTINCT conversationId) AS convs FROM ai_code_hashes WHERE createdAt >= ? AND createdAt < ?', from, to)[0];
const commits = q(`SELECT COUNT(*) AS commits, SUM(linesAdded) AS added, SUM(linesDeleted) AS deleted,
  SUM(composerLinesAdded) AS composer, SUM(tabLinesAdded) AS tab, SUM(humanLinesAdded) AS human
  FROM scored_commits WHERE scoredAt >= ? AND scoredAt < ?`, from, to)[0];
db.close();

const aiLines = bySource.reduce((a, r) => a + r.n, 0);
writeSource(cfg, 'cursor', {
  status: aiLines || commits.commits ? 'ok' : 'empty',
  reason: aiLines || commits.commits ? undefined : 'sem rastreio no ano',
  aiLines,
  bySource: bySource.map((r) => ({ source: r.source, lines: r.n })),
  extensions: byExt.map((r) => ({ ext: r.ext, lines: r.n })),
  conversations: span.convs,
  coverage: { from: span.a ? new Date(span.a).toISOString() : null, to: span.b ? new Date(span.b).toISOString() : null },
  scoredCommits: {
    commits: commits.commits, added: commits.added ?? 0, deleted: commits.deleted ?? 0,
    aiAdded: (commits.composer ?? 0) + (commits.tab ?? 0), humanAdded: commits.human ?? 0,
  },
});
