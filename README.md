<p align="center">
  <img src="./assets/banner.svg" alt="career wrapped: seu ano de dev em um vídeo 3D" width="820" />
</p>

<h1 align="center">career wrapped</h1>

<p align="center">
  <strong>O Spotify Wrapped da sua carreira de dev.</strong><br/>
  Um vídeo vertical em 3D, com trilha própria e piadas geek, montado a partir do que você fez no ano no GitHub, Claude Code, Codex, Cursor, Luma e LinkedIn.
</p>

<p align="center">
  <a href="https://gabriel-dantas98.github.io/career-wrapped/"><img alt="Site" src="https://img.shields.io/badge/site-ver%20demo-FF2E88"></a>
  <a href="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FF7"></a>
  <a href="./README.en.md"><img alt="English" src="https://img.shields.io/badge/lang-English-00E5FF"></a>
</p>

---

## O que sai

- **Vídeo 1080×1920 de cerca de 70 s** em até 15 cenas, e um **corte de 30 s** com `--short`. Cada cena é um mundo 3D em tela cheia (three.js) desenhado com o seu dado: a cidade dos meses, o pódio dos repos, a chuva de tokens. A trilha é composta na hora e acompanha o roteiro.
- **Stories HTML** com os mesmos números, para abrir no navegador.
- **Suas cores.** O agente pergunta suas cores favoritas e garante contraste legível (texto 7:1).
- **Referências do ano.** Você escolhe o tom das piadas:
  - `geek`: o que bombou no ano (em 2026, de GTA VI à Artemis II), sempre com fonte;
  - `free`: o agente escreve as piadas;
  - `classic`: analogias atemporais.
- **Autoavaliação.** O agente renderiza um quadro por cena, olha cada um contra uma [rubrica](skills/career-wrapped/references/rubric.md), corrige e renderiza de novo.

## Pré-requisitos

- **Node.js 22+**, npm e Git.
- **macOS ou Linux.** No Windows, o coletor do LinkedIn e o verificador ainda dependem de `unzip` e `diff`. Use WSL.
- Opcional: [`gh`](https://cli.github.com) logado, para a fonte GitHub.

## Experimente

Abra no seu agente favorito. O link só preenche o prompt e você confirma antes de enviar:

| Harness | Como abrir |
|---|---|
| **Cursor** | [Abrir no Cursor](https://cursor.com/link/prompt?text=Clone%20https%3A%2F%2Fgithub.com%2Fgabriel-dantas98%2Fcareer-wrapped%20em%20~%2F.career-wrapped%20(se%20ainda%20n%C3%A3o%20existir)%2C%20rode%20npm%20install%20l%C3%A1%20e%20siga%20skills%2Fcareer-wrapped%2FSKILL.md%20para%20fazer%20meu%20Career%20Wrapped%20de%202026.) |
| **Claude Code** (terminal) | botão na [landing](https://gabriel-dantas98.github.io/career-wrapped/#try) (o GitHub não deixa clicar em `claude-cli://`) |
| **Codex** (app) | botão na [landing](https://gabriel-dantas98.github.io/career-wrapped/#try) (`codex://new?prompt=…`) |
| **Qualquer outro** | clone o repo, abra a pasta no agente e peça *"faz meu career wrapped"*. O `AGENTS.md` aponta para a skill. |

Para só instalar a skill nos diretórios do seu agente:

```bash
npx skills add gabriel-dantas98/career-wrapped
```

Para testar sem conectar nada, use números fictícios. O demo gera o vídeo e a revisão; os stories HTML só saem com `collect`.

```bash
git clone https://github.com/gabriel-dantas98/career-wrapped && cd career-wrapped && npm ci
```

```bash
node bin/wrapped.mjs demo && node bin/wrapped.mjs theme --preset=synthwave && node bin/wrapped.mjs video
```

## Conectores

Cada fonte é um arquivo em [`collectors/`](collectors/). Fonte que falta não quebra nada: a cena dela sai do vídeo ou aparece como "ainda não conectado". Rode `node bin/wrapped.mjs doctor` para ver o que a sua máquina já tem.

| Fonte | O que vira cena | De onde lê | Como conectar | Status |
|---|---|---|---|---|
| **GitHub** | contribuições por mês, PRs, merges de sexta, repos novos, linhas | API do GitHub via `gh` | `gh auth login` | ✅ |
| **Claude Code** | tokens, prompts, horário de pico, prompt mais repetido | `~/.claude` (local) | nada, é só ter usado | ✅ |
| **Codex** | tokens, threads, prompts | `~/.codex` (local, só leitura) | nada | ✅ |
| **Cursor** | linhas escritas por IA | banco local do Cursor | nada | ✅ |
| **Luma** | eventos do ano, palestras | iCal do Luma | `LUMA_ICS_URL` no seu terminal, ou `--luma-ics=<arquivo>` | ✅ |
| **Palestras** | quais eventos foram no palco | página pública sua | `--talks=<URL>` | ✅ |
| **LinkedIn** | conexões novas, posts, recomendações | export oficial (zip) | LinkedIn › Privacidade de dados › Obter uma cópia | ✅ (o export leva até 24 h) |
| Gemini CLI, Copilot, GitLab, Slack… | — | — | — | 💡 aceita PR |

Os detalhes e as limitações de cada coletor estão em [`sources.md`](skills/career-wrapped/references/sources.md). Por exemplo, o Claude Code apaga transcrições antigas e o Cursor não guarda tokens em disco.

### Escrever um coletor novo

Um coletor é um script Node que grava `.wrapped/data/<fonte>.json`:

```json
{ "source": "gitlab", "status": "ok", "year": 2026, "...": "suas métricas" }
```

Se a fonte não está disponível, ele grava `"status": "missing"` e um `"howTo"` explicando como conectar. Depois disso, `core/build.mjs` junta tudo em `.wrapped/wrapped.json`.

## Harnesses

O trabalho pesado fica na CLI em Node. O agente só pergunta, roda os comandos e revisa os quadros, então qualquer harness que lê `AGENTS.md` ou skills no formato [Agent Skills](https://agentskills.io) funciona.

| Harness | Skill descoberta por | Conectores locais | Verificação (demo, até a revisão) |
|---|---|---|---|
| Claude Code (CLI e desktop) | `.claude/skills/` | todos | ✅ 7/7 em 2 min 15 s; olhou os 14 quadros e corrigiu uma frase |
| Cursor (IDE e `cursor-agent`) | `.cursor/skills/` e `AGENTS.md` | todos | ✅ 7/7 em 1 min 50 s |
| Codex CLI e app | `.agents/skills/` e `AGENTS.md` | todos | ⚠️ 4/7: o sandbox padrão (`workspace-write`) bloqueia o Chrome headless, então não gera os quadros. Libere o sandbox para o render |
| Claude Code na web, Codex cloud | `AGENTS.md` | **só demo** garantido; GitHub se o ambiente tiver `gh` logado | não verificado |

A skill [`verifying-career-wrapped`](skills/verifying-career-wrapped/SKILL.md) roda o fluxo inteiro, sem interação, em cada CLI e compara os resultados:

```bash
node bin/verify-harness.mjs --harness=claude,codex,cursor
```

## Como funciona

```mermaid
flowchart LR
  subgraph collectors["collectors/ (um por fonte)"]
    gh[GitHub] & cc[Claude Code] & cx[Codex] & cu[Cursor] & lu[Luma] & li[LinkedIn]
  end
  collectors --> data[".wrapped/data/*.json"] --> build["core/build<br/>métricas + analogias"] --> w[".wrapped/wrapped.json"]
  w --> theme["core/theme<br/>suas cores, contraste"] & copy["core/copy<br/>refs/2026.json"]
  theme & copy --> prep["video/prepare<br/>roteiro + trilha"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4"]
  render --> review["video/review<br/>1 quadro por cena"] -->|agente avalia e corrige| prep
```

| Pasta | O que tem |
|---|---|
| `bin/` | `wrapped.mjs` (CLI) e `verify-harness.mjs` |
| `collectors/` | um arquivo por fonte |
| `core/` | métricas, analogias, tema e contraste, frases |
| `refs/` | referências geek por ano, com fonte |
| `video/` | roteiro, trilha, render, autoavaliação, cenas 3D (`src/`) |
| `skills/` | `career-wrapped` e `verifying-career-wrapped` |
| `site/` | landing page (GitHub Pages) e gerador do logo |

## Privacidade

- A CLI não tem servidor próprio. Ela lê os dados da sua máquina e das APIs que você conectou (GitHub, iCal do Luma, sua página de palestras) e grava tudo em `.wrapped/`, que está no `.gitignore`.
- O agente roda no provedor do seu harness (Anthropic, OpenAI, Cursor). O que ele lê e mostra no chat, inclusive os quadros da revisão, passa por lá, sob a política de cada provedor.
- O agente nunca pede senha, token nem o link do Luma no chat.
- O vídeo mostra nomes de repositório e o seu prompt mais repetido. Confira antes de postar.

## Desenvolvimento

```bash
npm test            # contraste, limites das frases, fontes das refs, determinismo
npm run typecheck   # TypeScript estrito nas cenas
node bin/wrapped.mjs review --scene=0,6   # renderiza só algumas cenas
node site/brand.mjs                       # regenera logo e banner
```

As ilustrações são originais. Filmes, jogos e séries aparecem só como texto, como referência.

## Licença

[MIT](LICENSE)
