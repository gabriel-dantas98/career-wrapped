<p align="center">
  <img src="./assets/banner.svg" alt="Career Wrapped" width="820" />
</p>

<h1 align="center">Career Wrapped</h1>

<p align="center">
  <strong>Look at what you built.</strong><br/>
  Your developer year in two videos and an interactive HTML story, based on the sources you choose.
</p>

<p align="center">
  <a href="https://gabriel-dantas98.github.io/career-wrapped/"><img alt="Site" src="https://img.shields.io/badge/site-see%20demo-FF2E88"></a>
  <a href="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-7B2FF7"></a>
  <a href="./README.md"><img alt="Português" src="https://img.shields.io/badge/lang-Portugu%C3%AAs-00E5FF"></a>
</p>

> Everything user-facing (video copy, CLI messages, the skill) is in Brazilian Portuguese for now. An English copy pack is a welcome contribution (`core/copy.mjs`).

## What you get

- **Video** in portrait (1080×1920) and landscape (1920×1080), with a synchronized soundtrack. The 14-scene demo lasts 112 seconds, or 84 with `--pace=fast`.
- **Offline HTML** with the same scenes, animation, transitions and soundtrack as the videos. Press play to watch continuously. Use the arrows, swipe or pick a scene to jump ahead.
- **An RPG class** with a skill and a supporting metric. For example, someone who reviewed more PRs than they opened may unlock Paladino do Review. The first matching rule in [classes.mjs](core/classes.mjs) wins.
- **Sharing at the end** with a text preview. The message includes the class, year and public project link. Adding the card metrics is optional. Use your device’s share sheet or copy the text.
- **Story selection** uses available data, with 12 perspectives including reviews, events and posts. `insights` compares unique peaks in the same year with at least three shared active months. Coincidences do not establish cause. Results can repeat. Change the variation with `theme --variant=encore`.
- **References** include comics (`comic`), music (`music`), film and TV (`cinema`), science and computing (`nerd`), history and culture (`culture`), annual references (`geek`), classic analogies (`classic`) or your own lines (`free`).

## Requirements

- **Node.js 22+**, npm and Git.
- **macOS or Linux.** On Windows, the LinkedIn collector and the verifier still shell out to `unzip` and `diff`, so use WSL.
- Optional: a logged-in [`gh`](https://cli.github.com) for the GitHub source.

## Try it

Paste this into your coding agent. [Choose an agent](https://gabriel-dantas98.github.io/career-wrapped/#comecar).

> I want to generate my year in review using Career Wrapped https://github.com/gabriel-dantas98/career-wrapped

### Try the demo in a separate folder

```bash
git clone https://github.com/gabriel-dantas98/career-wrapped
cd career-wrapped
npm ci
node bin/wrapped.mjs demo --out=.wrapped/demo
node bin/wrapped.mjs theme --out=.wrapped/demo --preset=synthwave --refs=music
node bin/wrapped.mjs html --preview --out=.wrapped/demo
node bin/wrapped.mjs review --out=.wrapped/demo --format=both
node bin/wrapped.mjs export --standalone --out=.wrapped/demo
```

### Which file should I open?

| File | How to use it |
|---|---|
| `index.html` | Open it in a browser alongside `wrapped.mp4` and `wrapped-horizontal.mp4`. Move all three files together. |
| `wrapped.html` | With `--standalone`, this additional file includes both videos and works on its own. Embedding the MP4s as base64 increases file size. |
| `preview.html` | A quick preview from `collect`, `prepare`, `review` or `html --preview`. Plays the composition locally with WebGL 2 or SVG. |

`wrapped html` and `wrapped export` render the user's videos and build the same player as the demo. The first run can take several minutes. The player follows screen orientation, keeps the playback position on rotation and preserves the 3D animation even without WebGL. If an MP4 fails to load, the player uses the local animated composition. A transcript follows the controls.

To package a standalone file after export, run `wrapped html --standalone` with the same profile, year, directory and pace. The CLI verifies the timeline and both files before reusing them. Pass `--force` to render again. Review the contents before sharing. The standalone file contains the entire recap, including the transcript.

Use `video --format=vertical` or `video --format=horizontal` for a single video. If a complete export already exists, the individual video goes into `video/`. Clips made with `--frames` use the `preview` prefix to preserve the final player.

The [public demo](https://gabriel-dantas98.github.io/career-wrapped/demo.html) uses two full 30 fps MP4s rendered from the fictional data in `examples/demo.json`. The player loads the current orientation and preserves playback position on rotation. If the video fails, the browser animates the script locally. Personal HTML files remain independent of the site.

After changing the demo script, music or composition, run `npm run demo:render` with FFmpeg installed. It regenerates the 720×1280 and 1280×720 videos, manifest and HTML. Commit both MP4s and `site/demo-media.json`. GitHub Pages runs `npm run demo:site` to check the manifest and build the HTML. Use `npm run test:player` with Chrome or set `CHROME_BIN` to your Chromium executable to check animation without WebGL.

### Personal profiles

Use a fresh destination for every collection. Repeat the same profile, year and output root throughout. Replace the sample name and login below. The active GitHub CLI account must match.

```bash
node bin/wrapped.mjs collect --profile=ana --year=2025 --sources=github --github-user=ana
node bin/wrapped.mjs insights --profile=ana --year=2025
node bin/wrapped.mjs theme --profile=ana --year=2025 --refs=cinema
node bin/wrapped.mjs export --profile=ana --year=2025
```

Files go to `.wrapped/profiles/ana/2025/`. A profile separates files but does not authenticate ownership. Confirm all inputs belong to that person. Without a profile, collection uses local accounts by default. For a named profile, pass `--sources` and explicit inputs for each connector. Use local files for sensitive exports.

| `--sources` | CLI |
|---|---|
| github | `--github-user` |
| claude | `--claude-dir` |
| codex | `--codex-dir` |
| cursor | `--cursor-db` |
| luma | `--luma-ics` / `--talks` |
| linkedin | `--linkedin-export` |
| activity | `--activity-file` |

### Optional connectors

The [consent guide](skills/career-wrapped/references/consent.md) covers MCP, browser and desktop access. Each account, time range, metric and access method needs explicit permission. The CLI only imports a confirmed local summary through `--sources=activity`. It cannot verify consent or ownership. No personal activity is needed for the demo.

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
  w --> theme["core/theme<br/>your colors, contrast"] & copy["core/copy<br/>refs/themes.json + refs/year.json"]
  theme & copy --> prep["video/prepare<br/>script + soundtrack"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4 + wrapped-horizontal.mp4"]
  prep --> preview["preview.html"]
  mp4 --> html["index.html"]
  mp4 -->|--standalone| portable["wrapped.html"]
  render --> review["video/review<br/>1 frame per scene"] -->|agent reviews and fixes| prep
```

## Privacy

- The CLI has no backend. It reads your machine and the APIs you connect (GitHub, Luma iCal, your talks page) and writes to `.wrapped/`, which is git-ignored.
- The agent runs on your harness provider (Anthropic, OpenAI, Cursor). Whatever it reads or shows in chat, review frames included, goes through that provider under its policy.
- The agent never asks for passwords, tokens or your Luma link in chat.
- Videos and HTML may show repo names and your most repeated prompt. Check it before you post.

## Development

```bash
npm test            # contrast, copy limits, sourced refs, determinism
npm run typecheck   # strict TypeScript for the scenes
node site/brand.mjs # regenerate logo and banner
```

Illustrations are original. Films, games and shows appear as text references only.

## License

[MIT](LICENSE)
