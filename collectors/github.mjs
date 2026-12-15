#!/usr/bin/env node
// GitHub: contributions, PRs (with lines), reviews, repos created. Uses the logged-in `gh` CLI, read-only.
import { execFileSync } from 'node:child_process';
import { config, writeSource, missing, monthHistogram, hourHistogram, inRange } from '../core/lib.mjs';

const cfg = config();

function gh(args, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      if (i >= tries) throw err;
      execFileSync('sleep', [String(2 * i)]);
    }
  }
}
function graphql(query, vars = {}) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(vars)) args.push(typeof v === 'number' ? '-F' : '-f', `${k}=${v}`);
  const res = JSON.parse(gh(args));
  if (res.errors?.length) throw new Error(res.errors.map((e) => e.message).join('; '));
  return res.data;
}

try { gh(['auth', 'status']); } catch {
  missing(cfg, 'github', 'gh CLI não autenticado', 'Rode `gh auth login`.');
  process.exit(0);
}

const now = new Date();
const to = (cfg.to < now ? cfg.to : now).toISOString();
const from = cfg.from.toISOString();

const contrib = graphql(`query($from:DateTime!,$to:DateTime!){viewer{login name
  contributionsCollection(from:$from,to:$to){
    totalCommitContributions totalPullRequestContributions totalPullRequestReviewContributions
    totalIssueContributions totalRepositoryContributions restrictedContributionsCount
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
    commitContributionsByRepository(maxRepositories:50){repository{nameWithOwner isPrivate primaryLanguage{name}} contributions{totalCount}}
    pullRequestContributionsByRepository(maxRepositories:50){repository{nameWithOwner isPrivate} contributions{totalCount}}
  }}}`, { from, to }).viewer;

const c = contrib.contributionsCollection;
const login = contrib.login;
if (cfg.args['github-user'] && login.toLowerCase() !== String(cfg.args['github-user']).toLowerCase()) {
  missing(cfg, 'github', 'O login do gh difere do perfil solicitado.', 'Confira gh auth status.');
  process.exit(0);
}

const months = monthHistogram();
let busiestDay = null;
for (const w of c.contributionCalendar.weeks) for (const d of w.contributionDays) {
  const dt = new Date(d.date + 'T12:00:00');
  if (dt.getFullYear() !== cfg.year) continue;
  months[dt.getMonth()] += d.contributionCount;
  if (!busiestDay || d.contributionCount > busiestDay.count) busiestDay = { date: d.date, count: d.contributionCount };
}

// PRs authored in the year, with additions/deletions (search API caps at 1000).
const prs = [];
let cursor = null;
const range = `${cfg.year}-01-01..${cfg.year}-12-31`;
for (let page = 0; page < 10; page++) {
  const data = graphql(`query($q:String!,$after:String){search(query:$q,type:ISSUE,first:100,after:$after){
    issueCount pageInfo{hasNextPage endCursor}
    nodes{... on PullRequest{createdAt mergedAt additions deletions repository{nameWithOwner isPrivate}}}}}`,
    cursor ? { q: `author:${login} is:pr created:${range}`, after: cursor } : { q: `author:${login} is:pr created:${range}` });
  prs.push(...data.search.nodes.filter((n) => n && n.createdAt));
  if (!data.search.pageInfo.hasNextPage) break;
  cursor = data.search.pageInfo.endCursor;
}
const prHours = hourHistogram();
let additions = 0, deletions = 0, merged = 0, fridayMerges = 0;
for (const p of prs) {
  additions += p.additions; deletions += p.deletions;
  prHours[new Date(p.createdAt).getHours()]++;
  if (p.mergedAt) { merged++; if (new Date(p.mergedAt).getDay() === 5) fridayMerges++; }
}

// Repositories owned by the user, created in the year.
const repos = [];
cursor = null;
for (let page = 0; page < 10; page++) {
  const data = graphql(`query($after:String){viewer{repositories(first:100,after:$after,ownerAffiliations:OWNER,orderBy:{field:CREATED_AT,direction:DESC}){
    pageInfo{hasNextPage endCursor} nodes{nameWithOwner createdAt isFork isPrivate diskUsage primaryLanguage{name}}}}}`,
    cursor ? { after: cursor } : {});
  const nodes = data.viewer.repositories.nodes;
  repos.push(...nodes);
  const oldest = nodes[nodes.length - 1];
  if (!data.viewer.repositories.pageInfo.hasNextPage || (oldest && new Date(oldest.createdAt) < cfg.from)) break;
  cursor = data.viewer.repositories.pageInfo.endCursor;
}
const created = repos.filter((r) => inRange(new Date(r.createdAt), cfg) && !r.isFork);

// Languages weighted by commit contributions.
const langs = new Map();
for (const r of c.commitContributionsByRepository) {
  const l = r.repository.primaryLanguage?.name ?? 'Outros';
  langs.set(l, (langs.get(l) ?? 0) + r.contributions.totalCount);
}
const langTotal = [...langs.values()].reduce((a, b) => a + b, 0) || 1;

const topRepos = c.pullRequestContributionsByRepository
  .map((r) => ({ name: r.repository.nameWithOwner, private: r.repository.isPrivate, prs: r.contributions.totalCount }))
  .sort((a, b) => b.prs - a.prs).slice(0, 5);

writeSource(cfg, 'github', {
  status: c.contributionCalendar.totalContributions || prs.length || created.length ? 'ok' : 'empty',
  login,
  window: { from, to },
  totals: {
    contributions: c.contributionCalendar.totalContributions,
    commits: c.totalCommitContributions,
    pullRequests: c.totalPullRequestContributions,
    reviews: c.totalPullRequestReviewContributions,
    issues: c.totalIssueContributions,
    reposCreated: created.length,
    reposCreatedTiny: created.filter((r) => r.diskUsage < 50).length,
    privateContributions: c.restrictedContributionsCount,
  },
  prs: { found: prs.length, merged, fridayMerges, additions, deletions, hours: prHours, capped: prs.length >= 1000,
    hugeThreshold: 50000, hugePrs: prs.filter((p) => p.additions > 50000).length,
    additionsWithoutHuge: prs.filter((p) => p.additions <= 50000).reduce((a, p) => a + p.additions, 0),
    deletionsWithoutHuge: prs.filter((p) => p.additions <= 50000).reduce((a, p) => a + p.deletions, 0),
    biggestAdditions: prs.map((p) => p.additions).sort((a, b) => b - a).slice(0, 5),
    medianAdditions: prs.length ? prs.map((p) => p.additions).sort((a, b) => a - b)[Math.floor(prs.length / 2)] : 0 },
  months,
  busiestDay,
  topRepos,
  languages: [...langs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([name, n]) => ({ name, pct: Math.round((n / langTotal) * 100) })),
  reposCreated: created.map((r) => ({ name: r.nameWithOwner, private: r.isPrivate, createdAt: r.createdAt, kb: r.diskUsage, language: r.primaryLanguage?.name ?? null })),
});
