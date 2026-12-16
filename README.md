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
- **Quatro trilhas animadas.** Ouça [disco](assets/trilhas/disco.mp3), [samba-rock](assets/trilhas/samba-rock.mp3), [arcade](assets/trilhas/arcade.mp3) e [synth-pop](assets/trilhas/synthpop.mp3). A música é sintetizada localmente e acompanha os cortes das cenas. Para escolher, inclua “com trilha de samba-rock” no pedido. Também vale anexar uma música sua ao pedido.
- **HTML offline** com as mesmas cenas, animações, transições e trilha dos vídeos. Aperte play para assistir de uma vez. Use setas, toque ou o seletor para pular para outra cena.
- **Uma classe de RPG** com habilidade e evidência. Por exemplo, quem fez mais reviews do que abriu PRs pode virar Paladino do Review. As regras em [classes.mjs](core/classes.mjs) usam a primeira condição atendida pelo perfil.
- **Compartilhamento no final** com prévia do texto. A mensagem inclui a classe, o ano e o link público do projeto. Os números do cartão são opcionais. Você escolhe o destino pelo sistema ou copia a mensagem.
- **Roteiro escrito pelo agente.** O modelo do seu cliente lê os agregados autorizados, escolhe uma descoberta e transforma as pistas em uma história com abertura, virada e desfecho. Você autoriza as fontes. O agente cuida do estilo, a menos que você indique preferências.
- **IA em números.** Veja o total registrado e o modelo com mais tokens identificados. Para dar escala, comparamos cada prompt a uma consulta média ao ChatGPT pela [estimativa de 2025](https://blog.samaltman.com/the-gentle-singularity). Latinhas de Monster, garrafas de Coca-Cola e galões de água animados dão uma ideia do volume estimado. Veja [como tratamos cache, trocas de modelo e dados ausentes](skills/career-wrapped/references/sources.md).
- **Insígnia da classe.** A classe determina o objeto 3D do cartão, como a lua crescente do Mago ou a lira do Bardo. Você pode escolher a moldura, a cor e o motivo. O agente de cada cliente desenha um emblema de 7×7 pixels ligado à história. A arte aparece no cartão dos dois vídeos e do HTML. No painel de compartilhamento do HTML, use **Baixar badge em PNG** para salvar a ilustração sem nome ou métricas.
- **12 perspectivas na CLI.** Sem agente, o gerador local seleciona frases e uma identidade visual a partir do perfil. Pode haver repetição. Use `theme --variant=bis` para variar. O comando `insights` compara picos únicos com pelo menos três meses ativos em comum. Coincidência não prova causa.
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

Para conferir a paleta, rode `node bin/wrapped.mjs theme --out=.wrapped/demo --show`. O tema ajusta as cores para manter pelo menos 7:1 nos textos e rótulos e 4,5:1 nos números e títulos grandes. O comando `review` verifica cada cena, incluindo os cartões e a variação de luminosidade do fundo animado, e grava os resultados em `review/review.json` e `review-horizontal/review.json` dentro da pasta de saída.

### Como mudar a trilha?

A escolha automática usa o perfil, o ano, a variante e números da atividade. Os mesmos dados reproduzem a mesma escolha. Pessoas diferentes podem receber a mesma trilha. A música não indica o gosto musical de ninguém.

```bash
node bin/wrapped.mjs theme --list
node bin/wrapped.mjs theme --out=.wrapped/demo --soundtrack=samba-rock
node bin/wrapped.mjs html --out=.wrapped/demo --preview
```

Use `disco`, `samba-rock`, `arcade`, `synthpop` ou `auto`. A escolha fica salva no tema. Para atualizar os vídeos e o HTML final, rode `export` de novo com o mesmo perfil, ano e pasta. O roteiro e o emblema aprovados são preservados. A opção `--refs=music` controla as referências do texto e pode ser combinada com qualquer trilha.

Em temas salvos, lo-fi passa a usar disco e bossa passa a usar samba-rock na próxima exportação.

### Posso usar minha música favorita?

Anexe o áudio ao pedido e escreva “use esta música na minha retrospectiva”. Se o agente tiver acesso ao arquivo local, indique o caminho. Com o FFmpeg instalado, você também pode usar a CLI.

```bash
node bin/wrapped.mjs theme --out=.wrapped/demo --music-file="Minha faixa.mp3"
node bin/wrapped.mjs html --out=.wrapped/demo --preview
node bin/wrapped.mjs export --out=.wrapped/demo --standalone
```

O projeto aceita MP3, WAV, FLAC, OGG e M4A locais. O FFmpeg salva uma cópia privada no perfil, sem o nome e os metadados originais, com até dez minutos de áudio. A faixa começa do início, repete se for curta e termina com uma queda suave de volume no fim da retrospectiva. O tempo das cenas permanece igual.

O áudio entra nos vídeos, na prévia e no HTML final. Compartilhe somente os arquivos finais e use músicas que você tenha autorização para compartilhar. Para remover a preferência e a cópia de origem do perfil, rode `theme --soundtrack=auto` na mesma pasta e exporte novamente. As versões exportadas antes da troca mantêm a música anterior.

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

O demo público usa samba-rock. Para atualizar só os trechos de 16 segundos e as formas de onda da landing, rode `npm run demo:tracks` com FFmpeg e versione `assets/trilhas/`. Para atualizar o demo público, rode `npm run demo:render` com FFmpeg instalado após alterações no roteiro, na trilha ou na composição. O comando regenera os vídeos em 720×1280 e 1280×720, o manifesto e o HTML. Versione também as prévias da landing, a capa e os quadros de `site/frames/` junto com os vídeos e `site/demo-media.json`. O GitHub Pages roda `npm run demo:site` para verificar o manifesto e montar o HTML. Use `npm run test:player` com Chrome ou defina `CHROME_BIN` com o caminho do Chromium para conferir a animação sem WebGL.

Use `npm run badges` para gerar as seis insígnias de exemplo da landing com FFmpeg e os mesmos modelos 3D do cartão. O download individual no HTML é um PNG transparente de 1024 × 1024.

A gravação pública usa o roteiro e a arte de [recording.mjs](examples/recording.mjs). A renderização também atualiza os 14 quadros da landing, a capa e os trechos de abertura nas duas orientações. Versione as mídias atualizadas em `site/`.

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

### Da coleta ao roteiro personalizado

O exemplo acima roda apenas a CLI. Na skill, o modelo do próprio cliente segue o [guia de storytelling e engajamento](skills/career-wrapped/references/storytelling.md) entre a escolha do tema e a exportação. Não precisa configurar outra chave de API. A primeira etapa mostra agregados e cobertura sem incluir os textos dos prompts, os nomes dos projetos ou a lista de eventos.

```bash
node bin/wrapped.mjs story --profile=ana --year=2025
node bin/wrapped.mjs story --profile=ana --year=2025 --plan=.wrapped/profiles/ana/2025/plano.json
node bin/wrapped.mjs story --profile=ana --year=2025 --apply=.wrapped/profiles/ana/2025/texto.json
node bin/wrapped.mjs review --profile=ana --year=2025 --format=both
node bin/wrapped.mjs export --profile=ana --year=2025 --standalone
```

O agente cria os dois JSONs no diretório privado. O plano registra a ideia e as evidências. O texto usa marcadores como `{github.reviews}` para a CLI inserir os valores e inclui o avatar com o desenho do emblema. A CLI recusa o plano de outro perfil e bloqueia exportações com um plano incompleto. Depois de alterar referências ou variante, refaça o plano. Use `story --clear` para voltar ao modo automático. A revisão editorial ainda é necessária para verificar o sentido das comparações.

### Fontes adicionais com permissão

O [guia de consentimento](skills/career-wrapped/references/consent.md) cobre MCP, navegador e controle do computador. Cada conta, período, métrica e canal precisa de autorização explícita. A CLI só importa o resumo local confirmado com `--sources=activity`. Ela não verifica a permissão nem a titularidade. O demo dispensa acesso a dados pessoais.

## Conectores

Os coletores ficam em [`collectors/`](collectors/). A retrospectiva usa apenas as fontes com dados no período. Se nenhuma tiver dados, a coleta para. Rode `node bin/wrapped.mjs doctor` para consultar as instalações locais e o login do GitHub.

| Fonte | O que vira cena | De onde lê | Como conectar | Status |
|---|---|---|---|---|
| **GitHub** | contribuições por mês, PRs, merges de sexta, repos novos, linhas | API do GitHub via `gh` | `gh auth login` | ✅ |
| **Claude Code** | tokens por modelo, prompts e horário de pico | `~/.claude` (local) | nada, é só ter usado | ✅ |
| **Codex** | tokens por modelo, threads e prompts | `~/.codex` (local, só leitura) | nada | ✅ |
| **Cursor** | linhas escritas por IA | banco local do Cursor | nada | ✅ |
| **Luma** | eventos do ano, palestras | iCal do Luma | `--luma-ics=<arquivo>` para um calendário local. `LUMA_ICS_URL` só funciona sem `--profile`. | ✅ |
| **Palestras** | quais eventos foram no palco | página pública sua | `--talks=<URL>` | ✅ |
| **LinkedIn** | conexões novas, posts, recomendações | export oficial (zip) | LinkedIn › Privacidade de dados › Obter uma cópia | ✅ (o export leva até 24 h) |
| **Atividade adicional** | até três métricas confirmadas | [resumo local](skills/career-wrapped/references/consent.md) | `--profile`, `--sources=activity` e `--activity-file=<arquivo>` | ✅ |
| Gemini CLI, Copilot, GitLab, Slack… | — | — | — | 💡 aceita PR |

Os detalhes e as limitações de cada coletor estão em [`sources.md`](skills/career-wrapped/references/sources.md). Por exemplo, o Claude Code apaga transcrições antigas e o Cursor não guarda tokens em disco.

### Escrever um coletor novo

1. Crie `collectors/<fonte>.mjs`. Use `config()` e `writeSource()` de [core/lib.mjs](core/lib.mjs) para gravar `data/<fonte>.json` na pasta da execução com a fonte, o perfil, o ano e as métricas. Use `missing()` para explicar como conectar uma fonte indisponível.
2. Registre a fonte na ajuda, na seleção e na validação dos parâmetros de perfil em [bin/wrapped.mjs](bin/wrapped.mjs). Cada entrada em `COLLECTORS` também roda por padrão sem perfil. Para importações que exigem seleção explícita, siga o exemplo de `activity`.
3. Inclua a fonte na leitura de [core/build.mjs](core/build.mjs) e calcule os agregados de `wrapped.json`. Em [core/story.mjs](core/story.mjs), exponha ao agente só as evidências autorizadas. Monte a cena em [video/prepare.mjs](video/prepare.mjs).
4. Teste com dados fictícios, inclusive com a fonte ausente e com perfis diferentes. Documente a cobertura em [sources.md](skills/career-wrapped/references/sources.md).

## Clientes e evals

Claude Code, Codex e Cursor encontram a skill em `.claude/skills/`, `.agents/skills/` e `.cursor/skills/`. Outros clientes podem seguir `AGENTS.md`. A CLI calcula as métricas e renderiza o que o modelo escreveu. O acesso a coletores e ao navegador depende das permissões do ambiente.

Antes de entregar mudanças, rode `npm run eval`. O CI também executa esses [evals](evals/README.md) com três perfis fictícios. Para avaliar a escrita do modelo, rode `npm run eval:live` com o Codex CLI autenticado. Essa rodada consome tokens, registra o fluxo em JSONL e usa uma segunda leitura com rubrica estruturada. Os resultados ficam em `.wrapped/evals/`.

A [verificação entre clientes](skills/verifying-career-wrapped/SKILL.md) usa as CLIs instaladas e autenticadas para testar o demo até a revisão de quadros nas duas orientações. A exportação final fica fora desse teste.

```bash
node bin/verify-harness.mjs --harness=claude,codex,cursor
```

## Como funciona

Os caminhos no diagrama são relativos à pasta da execução, por padrão `.wrapped/` ou `.wrapped/profiles/<perfil>/<ano>/`.

```mermaid
flowchart LR
  subgraph collectors["collectors/ (um por fonte)"]
    gh[GitHub] & cc[Claude Code] & cx[Codex] & cu[Cursor] & lu[Luma] & li[LinkedIn] & act[activity]
  end
  collectors --> data["data/*.json"] --> build["core/build<br/>métricas + analogias"] --> w["wrapped.json"]
  w --> theme["core/theme"] --> story["core/story · plano, roteiro, avatar"] --> prep["video/prepare<br/>roteiro + trilha"] --> render["Remotion + three.js"] --> mp4["wrapped.mp4 + wrapped-horizontal.mp4"]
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
- Confira nomes de repositórios e modelos antes de postar. Em novas coletas, o texto do prompt mais repetido só aparece se você usar `collect --show-prompts`.

## Desenvolvimento

```bash
npm run eval
npm test            # contraste, limites das frases, fontes das refs, determinismo
npm run typecheck   # TypeScript estrito nas cenas
node bin/wrapped.mjs review --format=both --scene=0,6   # renderiza só algumas cenas
node site/brand.mjs                       # regenera logo e banner
```

As ilustrações são originais. Filmes, jogos e séries aparecem só como texto, como referência.

O [símbolo oficial da OpenAI](https://openai.com/brand/) identifica o Codex e pertence à OpenAI. GitHub, Claude e Cursor usam traçados do Simple Icons. As marcas pertencem aos respectivos titulares. O projeto é independente.

## Licença

[MIT](LICENSE)
