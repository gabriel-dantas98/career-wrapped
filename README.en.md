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
- **Four upbeat soundtracks.** Listen to [disco](assets/trilhas/disco.mp3), [samba-rock](assets/trilhas/samba-rock.mp3), [arcade](assets/trilhas/arcade.mp3) and [synth-pop](assets/trilhas/synthpop.mp3). Each track is synthesized locally and follows the scene cuts. Add “with a samba-rock soundtrack” to your prompt to pick one. You can also attach your own song.
- **Offline HTML** with the same scenes, animation, transitions and soundtrack as the videos. Press play to watch continuously. Use the arrows, swipe or pick a scene to jump ahead.
- **An RPG class** with a skill and a supporting metric. For example, someone who reviewed more PRs than they opened may unlock Paladino do Review. The first matching rule in [classes.mjs](core/classes.mjs) wins.
- **Sharing at the end** with a text preview. The message includes the class, year and public project link. Adding the card metrics is optional. Use your device’s share sheet or copy the text.
- **An agent-written story.** Your client's model reads approved aggregates, chooses a discovery and writes a hook, a payoff and a closing line. You approve sources. The agent handles styling unless you specify preferences.
- **AI usage.** See recorded tokens and the leading model by attributed tokens. Each logged prompt is compared to one average ChatGPT query using a [2025 estimate](https://blog.samaltman.com/the-gentle-singularity). Animated Monster cans, Coca-Cola bottles and water jugs illustrate the estimated volume. The [source notes](skills/career-wrapped/references/sources.md) cover caching, model switches and missing data.
- **Class badge.** Your class sets the 3D symbol on your card, such as a crescent moon for the Mage or a lyre for the Bard. You can pick the frame, color and motif. The agent in your client draws a 7×7 pixel emblem tied to your story. The artwork appears on both videos and the HTML card. Choose **Baixar badge em PNG** in the HTML share dialog to save the illustration without a name or metrics.
- **12 CLI perspectives.** Without an agent the CLI picks lines and artwork deterministically from the profile. Text can repeat. Use `theme --variant=encore` to vary it. The `insights` command compares unique peaks across at least three shared active months. Coincidence alone does not imply cause.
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

Run `node bin/wrapped.mjs theme --out=.wrapped/demo --show` to inspect the palette. The theme adjusts colors to keep contrast at or above 7:1 for body text and labels and 4.5:1 for large numbers and headlines. The `review` command checks each scene, including cards and changes in brightness from animated backgrounds. It writes the results to `review/review.json` and `review-horizontal/review.json` in the output folder.

### How do I change the soundtrack?

Automatic selection uses the profile, year, variant and activity counts. The same inputs reproduce the same choice. Different people can get the same track. The selection makes no assumptions about musical taste.

```bash
node bin/wrapped.mjs theme --list
node bin/wrapped.mjs theme --out=.wrapped/demo --soundtrack=samba-rock
node bin/wrapped.mjs html --out=.wrapped/demo --preview
```

Choose `disco`, `samba-rock`, `arcade`, `synthpop` or `auto`. The theme saves your choice. Run `export` again with the same profile, year and directory to update both videos and the final HTML. The approved script and badge stay intact. The `--refs=music` option controls references in the text and works with any soundtrack.

When you export again, saved lo-fi themes use disco and bossa themes use samba-rock. Existing exports keep their original audio until you replace them.

### Can I use my favorite song?

Attach an audio file and ask the agent to use it in your recap. If the agent can access the file locally, give it the path. With FFmpeg installed, you can also use the CLI.

```bash
node bin/wrapped.mjs theme --out=.wrapped/demo --music-file="My song.mp3"
node bin/wrapped.mjs html --out=.wrapped/demo --preview
node bin/wrapped.mjs export --out=.wrapped/demo --standalone
```

Use a local MP3, WAV, FLAC, OGG or M4A file. FFmpeg saves up to ten minutes of audio privately in the profile, without the original filename or metadata. Playback starts at the beginning, loops short songs and fades out when the recap ends. Scene timing stays the same.

Both videos, the preview and the final HTML include the audio. Share only the final files and use music you have permission to share. To clear the preference and the private source copy, run `theme --soundtrack=auto` in the same directory and export again. Previous exports retain their original audio.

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

The public demo uses samba-rock. To refresh just the 16-second previews and waveforms, run `npm run demo:tracks` with FFmpeg and commit `assets/trilhas/`. After changing the demo script, music or composition, run `npm run demo:render` with FFmpeg installed. It regenerates the 720×1280 and 1280×720 videos, manifest and HTML. Commit the landing previews, poster and `site/frames/` images alongside both videos and `site/demo-media.json`. GitHub Pages runs `npm run demo:site` to check the manifest and build the HTML. Use `npm run test:player` with Chrome or set `CHROME_BIN` to your Chromium executable to check animation without WebGL.

Use `npm run badges` to generate the six sample badges for the landing page with FFmpeg and the same 3D models as the final card. The personal badge download in the HTML player is a transparent 1024 × 1024 PNG.

The public recording uses the copy and artwork in [recording.mjs](examples/recording.mjs). Rendering also updates the 14 landing frames, the poster and both opening clips. Commit the refreshed media in `site/`.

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

### From collection to personal story

The example above runs the CLI alone. When you use the skill, the model in your client follows the [storytelling guide](skills/career-wrapped/references/storytelling.md) between theme selection and export. No additional API key is needed. The initial brief provides aggregates and coverage while omitting prompt text, project names and event lists.

```bash
node bin/wrapped.mjs story --profile=ana --year=2025
node bin/wrapped.mjs story --profile=ana --year=2025 --plan=.wrapped/profiles/ana/2025/plano.json
node bin/wrapped.mjs story --profile=ana --year=2025 --apply=.wrapped/profiles/ana/2025/texto.json
node bin/wrapped.mjs review --profile=ana --year=2025 --format=both
node bin/wrapped.mjs export --profile=ana --year=2025 --standalone
```

The agent creates both JSON files in the private directory. The plan records the idea and its evidence. The text uses placeholders like `{github.reviews}` for the CLI to insert values and includes the avatar and emblem design. The CLI rejects plans for other profiles and blocks exports while a plan is incomplete. Rebuild the plan after changing the reference pack or variant. Use `story --clear` to restore automatic mode. Editorial review is still needed to check the meaning of comparisons.

### Optional connectors

The [consent guide](skills/career-wrapped/references/consent.md) covers MCP, browser and desktop access. Each account, time range, metric and access method needs explicit permission. The CLI only imports a confirmed local summary through `--sources=activity`. It cannot verify consent or ownership. No personal activity is needed for the demo.

## Connectors

The [collectors](collectors/) supply the recap with data for the selected period. The CLI skips unavailable sources and stops if none have data. Run `node bin/wrapped.mjs doctor` to check local installations and GitHub login status.

| Source | Becomes | Reads from | How to connect | Status |
|---|---|---|---|---|
| **GitHub** | contributions per month, PRs, Friday merges, new repos, lines | GitHub API via `gh` | `gh auth login` | ✅ |
| **Claude Code** | tokens by model, prompts and peak hour | `~/.claude` (local) | nothing | ✅ |
| **Codex** | tokens by model, threads and prompts | `~/.codex` (local, read-only) | nothing | ✅ |
| **Cursor** | AI-written lines | Cursor's local database | nothing | ✅ |
| **Luma** | events of the year, talks | Luma iCal | Use `--luma-ics=<file>` for a local calendar. `LUMA_ICS_URL` works only without `--profile`. | ✅ |
| **Talks** | which events you spoke at | your public talks page | `--talks=<URL>` | ✅ |
| **LinkedIn** | new connections, posts, recommendations | official data export (zip) | LinkedIn › Data privacy › Get a copy | ✅ (export takes up to 24 h) |
| **Additional activity** | up to three confirmed metrics | [local summary](skills/career-wrapped/references/consent.md) | `--profile`, `--sources=activity` and `--activity-file=<file>` | ✅ |
| Gemini CLI, Copilot, GitLab, Slack… | — | — | — | 💡 PRs welcome |

Each collector's details and limits are in [`sources.md`](skills/career-wrapped/references/sources.md).

### Writing a collector

1. Create `collectors/<source>.mjs`. Use `config()` and `writeSource()` from [core/lib.mjs](core/lib.mjs) to save the source, profile, year and metrics in `data/<source>.json` under the run directory. Use `missing()` to explain how to connect an unavailable source.
2. Add the source to the help text, source selection and profile input checks in [bin/wrapped.mjs](bin/wrapped.mjs). Every entry in `COLLECTORS` also runs by default without a profile. Follow the `activity` example for imports that require explicit selection.
3. Load the source in [core/build.mjs](core/build.mjs) and compute the aggregates for `wrapped.json`. Expose only authorized evidence to the agent in [core/story.mjs](core/story.mjs). Build the scene in [video/prepare.mjs](video/prepare.mjs).
4. Test with fictional data, including a missing source and different profiles. Document coverage in [sources.md](skills/career-wrapped/references/sources.md).

## Clients and evals

Claude Code, Codex and Cursor discover the skill in `.claude/skills/`, `.agents/skills/` and `.cursor/skills/`. Other clients can follow `AGENTS.md`. The CLI computes metrics and renders the script written by the model. Collectors and browser access depend on environment permissions.

Run `npm run eval` before delivering changes. CI also runs these [evals](evals/README.md) with three fictional profiles. For model evaluation, run `npm run eval:live` with an authenticated Codex CLI. This consumes tokens, records JSONL traces and uses a separate read-only grader with a structured rubric. Results live under `.wrapped/evals/`.

The [cross-client check](skills/verifying-career-wrapped/SKILL.md) runs the demo in each installed, authenticated CLI through frame review in both orientations. It skips the final export.

```bash
node bin/verify-harness.mjs --harness=claude,codex,cursor
```

## How it works

Output paths in the diagram are relative to the run directory, which defaults to `.wrapped/` or `.wrapped/profiles/<profile>/<year>/`.

```mermaid
flowchart LR
  subgraph collectors["collectors/ (one per source)"]
    gh[GitHub] & cc[Claude Code] & cx[Codex] & cu[Cursor] & lu[Luma] & li[LinkedIn] & act[activity]
  end
  collectors --> data["data/*.json"] --> build["core/build<br/>metrics + analogies"] --> w["wrapped.json"]
  w --> theme["core/theme"] --> story["core/story · plan, script, avatar"] --> prep["video/prepare<br/>script + soundtrack"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4 + wrapped-horizontal.mp4"]
  prep --> preview["preview.html"]
  mp4 --> html["index.html"]
  mp4 -->|--standalone| portable["wrapped.html"]
  render --> review["video/review<br/>1 frame per scene"] -->|agent reviews and fixes| prep
```

## Privacy

- The CLI has no backend. It reads your machine and the APIs you connect (GitHub, Luma iCal, your talks page) and writes to `.wrapped/`, which is git-ignored.
- The agent runs on your harness provider (Anthropic, OpenAI, Cursor). Whatever it reads or shows in chat, review frames included, goes through that provider under its policy.
- The agent never asks for passwords, tokens or your Luma link in chat.
- Check repository and model names before posting. New collections only show the most repeated prompt text if you opt in with `collect --show-prompts`.

## Development

```bash
npm run eval
npm test            # contrast, copy limits, sourced refs, determinism
npm run typecheck   # strict TypeScript for the scenes
node site/brand.mjs # regenerate logo and banner
```

Illustrations are original. Films, games and shows appear as text references only.

The [official OpenAI Blossom](https://openai.com/brand/) identifies Codex and belongs to OpenAI. GitHub, Claude and Cursor use paths from Simple Icons. All brands belong to their respective owners. This is an independent project.

## License

[MIT](LICENSE)
