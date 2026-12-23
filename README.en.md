<p align="center">
  <img src="./assets/banner.svg" alt="career wrapped: your dev year as a 3D video" width="820" />
</p>

<h1 align="center">career wrapped</h1>

<p align="center">
  <strong>Spotify Wrapped for your developer career.</strong><br/>
  A vertical 3D video with its own soundtrack and geeky jokes, built from your year on GitHub, Claude Code, Codex, Cursor, Luma and LinkedIn.
</p>

<p align="center">
  <a href="https://gabriel-dantas98.github.io/career-wrapped/"><img alt="Site" src="https://img.shields.io/badge/site-see%20demo-FF2E88"></a>
  <a href="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-7B2FF7"></a>
  <a href="./README.md"><img alt="Português" src="https://img.shields.io/badge/lang-Portugu%C3%AAs-00E5FF"></a>
</p>

> Everything user-facing (video copy, CLI messages, the skill) is in Brazilian Portuguese for now. An English copy pack is a welcome contribution (`core/copy.mjs`).

## What you get

- **A 1080×1920 video, about 70 s long**, with up to 15 scenes, plus a **30-second cut** with `--short`. Each scene is a full-frame 3D world (three.js) drawn from your own data: a city of months, a podium of repos, a rain of tokens. The soundtrack is composed on the spot and follows the script.
- **HTML stories** with the same numbers.
- **Your colors.** The agent asks for your favorite colors and keeps the text readable (7:1 contrast).
- **References of the year.** You pick the tone of the jokes:
  - `geek`: what was big that year (for 2026, from GTA VI to Artemis II), always sourced;
  - `free`: the agent writes the jokes;
  - `classic`: timeless analogies.
- **Self-review.** The agent renders one frame per scene, checks each against a [rubric](skills/career-wrapped/references/rubric.md), fixes problems and renders again.

## Requirements

- **Node.js 22+**, npm and Git.
- **macOS or Linux.** On Windows, the LinkedIn collector and the verifier still shell out to `unzip` and `diff`, so use WSL.
- Optional: a logged-in [`gh`](https://cli.github.com) for the GitHub source.

## Try it

Each link only pre-fills the prompt. You confirm before anything runs.

| Harness | How |
|---|---|
| **Cursor** | [Open in Cursor](https://cursor.com/link/prompt?text=Clone%20https%3A%2F%2Fgithub.com%2Fgabriel-dantas98%2Fcareer-wrapped%20into%20~%2F.career-wrapped%20(if%20missing)%2C%20run%20npm%20install%20there%20and%20follow%20skills%2Fcareer-wrapped%2FSKILL.md%20to%20make%20my%202026%20Career%20Wrapped.) |
| **Claude Code** (terminal) | button on the [landing page](https://gabriel-dantas98.github.io/career-wrapped/#try) (GitHub won't link `claude-cli://`) |
| **Codex** (app) | button on the [landing page](https://gabriel-dantas98.github.io/career-wrapped/#try) (`codex://new?prompt=…`) |
| **Anything else** | clone, open the folder in your agent and ask *"make my career wrapped"*. `AGENTS.md` points to the skill. |

To install just the skill into your agent's skill folders:

```bash
npx skills add gabriel-dantas98/career-wrapped
```

To try it with no connectors, using fake numbers. The demo produces the video and the review; HTML stories need `collect`.

```bash
git clone https://github.com/gabriel-dantas98/career-wrapped && cd career-wrapped && npm ci
```

```bash
node bin/wrapped.mjs demo && node bin/wrapped.mjs theme --preset=synthwave && node bin/wrapped.mjs video
```

## Connectors

Each source is one file in [`collectors/`](collectors/). A missing source breaks nothing: its scene is dropped or shows "not connected yet". `node bin/wrapped.mjs doctor` shows what your machine already has.

| Source | Becomes | Reads from | How to connect | Status |
|---|---|---|---|---|
| **GitHub** | contributions per month, PRs, Friday merges, new repos, lines | GitHub API via `gh` | `gh auth login` | ✅ |
| **Claude Code** | tokens, prompts, peak hour, most repeated prompt | `~/.claude` (local) | nothing | ✅ |
| **Codex** | tokens, threads, prompts | `~/.codex` (local, read-only) | nothing | ✅ |
| **Cursor** | AI-written lines | Cursor's local database | nothing | ✅ |
| **Luma** | events of the year, talks | Luma iCal | `LUMA_ICS_URL` in your shell, or `--luma-ics=<file>` | ✅ |
| **Talks** | which events you spoke at | your public talks page | `--talks=<URL>` | ✅ |
| **LinkedIn** | new connections, posts, recommendations | official data export (zip) | LinkedIn › Data privacy › Get a copy | ✅ (export takes up to 24 h) |
| Gemini CLI, Copilot, GitLab, Slack… | — | — | — | 💡 PRs welcome |

Each collector's details and limits are in [`sources.md`](skills/career-wrapped/references/sources.md).

### Writing a collector

A collector is a Node script that writes `.wrapped/data/<source>.json`:

```json
{ "source": "gitlab", "status": "ok", "year": 2026, "...": "your metrics" }
```

When the source is unavailable, it writes `"status": "missing"` plus a `"howTo"` that explains how to connect it. `core/build.mjs` then merges everything into `.wrapped/wrapped.json`.

## Harnesses

The heavy lifting lives in a plain Node CLI. The agent only asks questions, runs commands and reviews the frames, so any harness that reads `AGENTS.md` or [Agent Skills](https://agentskills.io) works.

| Harness | Skill found via | Local connectors | Verified (demo, up to self-review) |
|---|---|---|---|
| Claude Code (CLI, desktop) | `.claude/skills/` | all | ✅ 7/7 in 2m15s; looked at all 14 frames and fixed one line |
| Cursor (IDE, `cursor-agent`) | `.cursor/skills/`, `AGENTS.md` | all | ✅ 7/7 in 1m50s |
| Codex CLI and app | `.agents/skills/`, `AGENTS.md` | all | ⚠️ 4/7: the default `workspace-write` sandbox blocks headless Chrome, so no frames. Allow it for rendering |
| Claude Code on the web, Codex cloud | `AGENTS.md` | **demo only** for sure; GitHub if `gh` is logged in there | not verified |

The [`verifying-career-wrapped`](skills/verifying-career-wrapped/SKILL.md) skill runs the whole flow, unattended, in each CLI and compares the results:

```bash
node bin/verify-harness.mjs --harness=claude,codex,cursor
```

## How it works

```mermaid
flowchart LR
  subgraph collectors["collectors/ (one per source)"]
    gh[GitHub] & cc[Claude Code] & cx[Codex] & cu[Cursor] & lu[Luma] & li[LinkedIn]
  end
  collectors --> data[".wrapped/data/*.json"] --> build["core/build<br/>metrics + analogies"] --> w[".wrapped/wrapped.json"]
  w --> theme["core/theme<br/>your colors, contrast"] & copy["core/copy<br/>refs/2026.json"]
  theme & copy --> prep["video/prepare<br/>script + soundtrack"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4"]
  render --> review["video/review<br/>1 frame per scene"] -->|agent reviews and fixes| prep
```

## Privacy

- The CLI has no backend. It reads your machine and the APIs you connect (GitHub, Luma iCal, your talks page) and writes to `.wrapped/`, which is git-ignored.
- The agent runs on your harness provider (Anthropic, OpenAI, Cursor). Whatever it reads or shows in chat, review frames included, goes through that provider under its policy.
- The agent never asks for passwords, tokens or your Luma link in chat.
- The video shows repo names and your most repeated prompt. Check it before you post.

## Development

```bash
npm test            # contrast, copy limits, sourced refs, determinism
npm run typecheck   # strict TypeScript for the scenes
node site/brand.mjs # regenerate logo and banner
```

Illustrations are original. Films, games and shows appear as text references only.

## License

[MIT](LICENSE)
