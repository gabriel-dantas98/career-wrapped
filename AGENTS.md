# career-wrapped

Retrospectiva do ano de quem programa, em vídeos vertical e horizontal com trilha própria e em HTML navegável. Funciona com qualquer harness de agente (Claude Code, Codex, Cursor, Gemini CLI, etc.) porque todo o trabalho é feito pela CLI em Node; o agente só orquestra, pergunta e revisa.

## Se pedirem um wrapped

Siga `skills/career-wrapped/SKILL.md`. A skill também é exposta em `.claude/skills`, `.agents/skills` e `.cursor/skills`, que são links para `skills/`.

## Mapa

| Pasta | O que tem |
|---|---|
| `bin/wrapped.mjs` | CLI única: `doctor`, `demo`, `collect`, `theme`, `copy`, `insights`, `html`, `prepare`, `video`, `export`, `review` |
| `collectors/` | um arquivo por fonte (GitHub, Claude, Codex, Cursor, LinkedIn, Luma); cada um grava `.wrapped/data/<fonte>.json` |
| `core/` | relatos por perfil, cruzamentos mensais, HTML, métricas e analogias (`build`, `analogies`), tema e contraste (`theme`), frases (`copy`) |
| `refs/<ano>.json` | referências anuais e temáticas com fontes |
| `video/` | roteiro (`prepare`), trilha (`music`), render (`render`), autoavaliação (`review`), cenas Remotion + three.js (`src/`) |
| `skills/` | `career-wrapped` (gera) e `verifying-career-wrapped` (testa a skill em outros harnesses) |
| `examples/demo.json` | números fictícios para testar sem conectar nada |
| `site/` | landing page publicada no GitHub Pages |

## Regras do repo

- Determinismo: nada de `Math.random` nem `Date.now` no roteiro e no 3D; use o `rng` com semente de `video/src/three.tsx`.
- Contraste mínimo: texto 7:1 e destaque 3:1. `core/theme.mjs` garante, e `npm test` confere.
- Frase nova tem que caber em `LIMITS` (`core/copy.mjs`). Referência nova precisa de fonte em `refs/<ano>.json`.
- Ilustrações são originais. Títulos de filmes e jogos entram só como texto.
- `.wrapped/` guarda dados pessoais e nunca vai para o git.
- Antes de entregar: `npm test` e `npm run typecheck`. Se mexeu em cena, rode `wrapped review --format=both --scene=<n>` e olhe o PNG.
