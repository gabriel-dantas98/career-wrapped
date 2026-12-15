<p align="center">
  <img src="./assets/banner.svg" alt="Career Wrapped" width="820" />
</p>

<h1 align="center">Career Wrapped</h1>

<p align="center">
  <strong>Olha o que você construiu.</strong><br/>
  Seu ano como dev em dois vídeos e uma retrospectiva interativa em HTML, com as fontes que você escolher.
</p>

<p align="center">
  <a href="https://gabriel-dantas98.github.io/career-wrapped/"><img alt="Site" src="https://img.shields.io/badge/site-ver%20demo-FF2E88"></a>
  <a href="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gabriel-dantas98/career-wrapped/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-7B2FF7"></a>
  <a href="./README.en.md"><img alt="English" src="https://img.shields.io/badge/lang-English-00E5FF"></a>
</p>

---

## O que sai

- **Vídeo vertical** (1080×1920) e **horizontal** (1920×1080) com trilha sincronizada. O demo de 14 cenas dura 112 segundos, ou 84 com `--pace=fast`.
- **HTML offline** com as mesmas cenas, animações, transições e trilha dos vídeos. Aperte play para assistir de uma vez. Use setas, toque ou o seletor para pular para outra cena.
- **Uma classe de RPG** com habilidade e evidência. Por exemplo, quem fez mais reviews do que abriu PRs pode virar Paladino do Review. As regras em [classes.mjs](core/classes.mjs) usam a primeira condição atendida pelo perfil.
- **Compartilhamento no final** com prévia do texto. A mensagem inclui a classe, o ano e o link público do projeto. Os números do cartão são opcionais. Você escolhe o destino pelo sistema ou copia a mensagem.
- **12 tipos de relato** incluem revisões, agenda e publicações. A seleção depende das métricas disponíveis. `insights` cruza picos únicos do mesmo ano com pelo menos três meses ativos em comum. Coincidência não prova causa. Pode haver repetição. Troque a versão com `theme --variant=bis`.
- **Referências** de quadrinhos (`comic`), música (`music`), cinema e séries (`cinema`), ciência e tecnologia (`nerd`), história e cultura (`culture`), destaques do ano (`geek`), analogias clássicas (`classic`) ou texto próprio (`free`).

## Pré-requisitos

- **Node.js 22+**, npm e Git.
- **macOS ou Linux.** No Windows, o coletor do LinkedIn e o verificador ainda dependem de `unzip` e `diff`. Use WSL.
- Opcional: [`gh`](https://cli.github.com) logado, para a fonte GitHub.

## Experimente

Cole este texto no seu agente de código ou [escolha onde abrir](https://gabriel-dantas98.github.io/career-wrapped/#comecar).

> Quero gerar a minha retrospectiva usando o Career Wrapped https://github.com/gabriel-dantas98/career-wrapped

### Testar o demo em uma pasta separada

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

### Qual arquivo abrir?

| Arquivo | Como usar |
|---|---|
| `index.html` | Abra no navegador com `wrapped.mp4` e `wrapped-horizontal.mp4` na mesma pasta. Para mover o player, leve os três arquivos juntos. |
| `wrapped.html` | Com `--standalone`, este arquivo adicional inclui os dois vídeos e funciona sozinho. Ocupa mais espaço porque incorpora os MP4 em base64. |
| `preview.html` | Prévia rápida de `collect`, `prepare`, `review` ou `html --preview`. Anima o roteiro localmente em WebGL 2 ou SVG. |

`wrapped html` e `wrapped export` renderizam os vídeos da pessoa e montam o mesmo player do demo. A primeira execução pode demorar vários minutos. O player escolhe o formato pela orientação da tela, mantém a posição ao girar e preserva as animações 3D mesmo sem WebGL. Se o MP4 não abrir, o roteiro animado local assume a reprodução. Há uma transcrição abaixo dos controles.

Para criar o arquivo independente depois da exportação, rode `wrapped html --standalone` com o mesmo perfil, ano, pasta e ritmo. A CLI verifica o roteiro e os dois vídeos antes de reutilizá-los. Para renderizar de novo, use `--force`. Confira o conteúdo antes de compartilhar. O arquivo independente inclui a retrospectiva inteira, inclusive o texto do roteiro.

Use `video --format=vertical` ou `video --format=horizontal` para um vídeo. Se já houver uma exportação completa, o vídeo avulso vai para `video/`. Recortes com `--frames` usam o prefixo `preview` para preservar o player final.

O [demo do site](https://gabriel-dantas98.github.io/career-wrapped/demo.html) usa dois MP4 completos a 30 fps com os dados fictícios de `examples/demo.json`. O player carrega a orientação da tela e preserva a posição ao girar. Se o vídeo não carregar, o navegador anima o roteiro localmente. Os arquivos pessoais continuam independentes do site.

Para atualizar o demo público, rode `npm run demo:render` com FFmpeg instalado após alterações no roteiro, na trilha ou na composição. O comando regenera os vídeos em 720×1280 e 1280×720, o manifesto e o HTML. Versione os dois MP4 e `site/demo-media.json`. O GitHub Pages roda `npm run demo:site` para verificar o manifesto e montar o HTML. Use `npm run test:player` com Chrome ou defina `CHROME_BIN` com o caminho do Chromium para conferir a animação sem WebGL.

### Perfis pessoais

Use um destino novo por coleta. Repita perfil, ano e pasta base em todos os comandos. Substitua o apelido e o login do exemplo. A conta ativa do GitHub CLI precisa corresponder ao login.

```bash
node bin/wrapped.mjs collect --profile=ana --year=2025 --sources=github --github-user=ana
node bin/wrapped.mjs insights --profile=ana --year=2025
node bin/wrapped.mjs theme --profile=ana --year=2025 --refs=cinema
node bin/wrapped.mjs export --profile=ana --year=2025
```

Os arquivos ficam em `.wrapped/profiles/ana/2025/`. O perfil separa pastas, mas não autentica a titularidade. Confira se todos os arquivos são da pessoa. Sem perfil, a coleta usa por padrão as contas locais. Com perfil, informe `--sources` e os parâmetros das fontes escolhidas. Prefira arquivos locais para exportações sensíveis.

| `--sources` | CLI |
|---|---|
| github | `--github-user` |
| claude | `--claude-dir` |
| codex | `--codex-dir` |
| cursor | `--cursor-db` |
| luma | `--luma-ics` / `--talks` |
| linkedin | `--linkedin-export` |
| activity | `--activity-file` |

### Fontes adicionais com permissão

O [guia de consentimento](skills/career-wrapped/references/consent.md) cobre MCP, navegador e controle do computador. Cada conta, período, métrica e canal precisa de autorização explícita. A CLI só importa o resumo local confirmado com `--sources=activity`. Ela não verifica a permissão nem a titularidade. O demo dispensa acesso a dados pessoais.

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
  w --> theme["core/theme<br/>suas cores, contraste"] & copy["core/copy<br/>refs/themes.json + refs/year.json"]
  theme & copy --> prep["video/prepare<br/>roteiro + trilha"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4 + wrapped-horizontal.mp4"]
  prep --> preview["preview.html"]
  mp4 --> html["index.html"]
  mp4 -->|--standalone| portable["wrapped.html"]
  render --> review["video/review<br/>1 quadro por cena"] -->|agente avalia e corrige| prep
```

| Pasta | O que tem |
|---|---|
| `bin/` | `wrapped.mjs` (CLI) e `verify-harness.mjs` |
| `collectors/` | um arquivo por fonte |
| `core/` | métricas, analogias, tema e contraste, frases |
| `refs/` | referências temáticas e anuais, com fontes |
| `video/` | roteiro, trilha, render, autoavaliação, cenas 3D (`src/`) |
| `skills/` | `career-wrapped` e `verifying-career-wrapped` |
| `site/` | landing page (GitHub Pages) e gerador do logo |

## Privacidade

- A CLI não tem servidor próprio. Ela lê os dados da sua máquina e das APIs que você conectou (GitHub, iCal do Luma, sua página de palestras) e grava tudo em `.wrapped/`, que está no `.gitignore`.
- O agente roda no provedor do seu harness (Anthropic, OpenAI, Cursor). O que ele lê e mostra no chat, inclusive os quadros da revisão, passa por lá, sob a política de cada provedor.
- O agente nunca pede senha, token nem o link do Luma no chat.
- Os vídeos e o HTML podem mostrar nomes de repositório e o seu prompt mais repetido. Confira antes de postar.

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
