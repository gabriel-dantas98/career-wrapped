---
name: career-wrapped
description: Use when someone wants a personalized recap of their year as a developer (GitHub PRs and contributions, Claude Code, Codex and Cursor usage, tokens, prompts, Luma events, talks, LinkedIn) as vertical and landscape videos with music or a continuous offline HTML player with an RPG class reveal and share preview, also "career wrapped", "retrospectiva do ano", "wrapped de carreira", "meu ano em código".
---

# Career Wrapped

Transforma o ano de quem programa em vídeos vertical e horizontal com trilha própria e em um player HTML offline com as mesmas animações e trilha. A CLI roda na máquina da pessoa e grava tudo em `.wrapped/`; não tem servidor próprio. O que você lê e mostra no chat passa pelo provedor do seu harness, então mostre números, não dados brutos.

## Onde está a CLI

A CLI é `bin/wrapped.mjs` na raiz do repo `career-wrapped`, dois níveis acima desta pasta. Se a skill foi instalada sozinha e essa raiz não existe:

```bash
git clone --depth 1 https://github.com/gabriel-dantas98/career-wrapped ~/.career-wrapped && (cd ~/.career-wrapped && npm ci)
```

Se o repositório já existe, confira se as dependências do player e dos vídeos estão instaladas. Rode `npm ci` na raiz se necessário.

Daqui pra frente, `wrapped` = `node <raiz>/bin/wrapped.mjs`. Rode da pasta onde os dados devem ficar (`.wrapped/`). `wrapped help` lista tudo.

## Fluxo

1. Inventarie apenas os nomes das capacidades anunciadas pelo ambiente, inclusive MCPs e apps. Ao testar com dados fictícios, pule a descoberta de contas. Use o perfil de teste fornecido ou, se solicitado, o demo. Antes de acessar dados pessoais, leia [Permissões](references/consent.md). Proponha fontes e solicite autorização por conta, período, métrica e canal. Navegador e controle do computador exigem permissões distintas. Nunca extrapole a autorização, nem use uma alternativa para contornar uma negativa. Rode `wrapped doctor` somente com permissão para o diagnóstico local e de login.
2. **Peça só o que falta para autorizar a coleta.** Reúna as fontes numa proposta curta, com seleção por fonte, conta, ano e canal. Aceite recusas e espere pela autorização. Se a pessoa já autorizou esse escopo, prossiga. Mantenha as confirmações de agregados externos previstas em [Permissões](references/consent.md).
   - Não faça um questionário de estilo. Use as preferências já informadas. Escolha cores, referências e arte com base nos dados autorizados. Por padrão, entregue os dois vídeos e o HTML em ritmo tranquilo. Use `--pace=fast` se solicitado.
   - Conte prompts sem exibir o texto. Use `--show-prompts` na coleta somente se a pessoa pedir expressamente para incluir a frase mais repetida. Confira esse escopo também antes de reutilizar coletas antigas.
   - Para o Luma com perfil, use um arquivo iCal local (`--luma-ics=<arquivo>`), uma página pública de palestras (`--talks=<URL>`) ou ambos. A CLI só lê `LUMA_ICS_URL` sem perfil. Mantenha o link privado fora do chat e da linha de comando.
3. Após a confirmação dos agregados de MCP, navegador ou desktop, importe-os como `activity` conforme [Permissões](references/consent.md). Para dados reais, use `wrapped collect --profile=<apelido> --year=<ano> --sources=<lista>` com os parâmetros de cada fonte de `wrapped help`. Repita perfil, ano e eventual `--out` em **todos** os comandos seguintes. Confirme a titularidade dos arquivos e o login do GitHub. Não misture históricos locais em máquina compartilhada. Se faltar uma fonte, omita-a e avise. Se já houver uma coleta autorizada desse perfil, ano e conjunto de fontes, use-a sem recolher dados. Reaproveite também o tema escolhido, se houver. Use `wrapped demo` somente em pasta separada e a pedido, sem perfil. Nunca complete lacunas com números do demo.
4. Aplique as cores e o universo escolhido com `wrapped theme --colors="<cores>" --refs=<modo>` ou `--preset=<nome>`. Para outra versão, use `--variant=<apelido-da-versão>`. O tema ajusta o contraste.
   - **Música própria, opcional.** Só se a pessoa pedir, use um arquivo de áudio local autorizado com `wrapped theme --music-file="<arquivo>"` no mesmo perfil e ano. Um anexo fornecido para esse fim basta. Se vier apenas um nome ou link, peça o arquivo de áudio, sem baixar de serviços de streaming nem vasculhar pastas. Use FFmpeg local. O briefing mostra `custom`. Preserve o roteiro e o emblema ao trocar a faixa. Avise que o trecho entra nos MP4 e no HTML, mesmo offline, e que é preciso ter autorização para compartilhar a música. Não envie a pasta de trabalho nem o áudio de origem.
   - **Trilha.** Sem pedido específico, mantenha a escolha automática do perfil ou a preferência já salva, sem perguntar. Se a pessoa pedir disco, samba-rock, arcade ou synth-pop, use `wrapped theme --soundtrack=disco|samba-rock|arcade|synthpop` com um único valor. Para voltar à seleção automática, use `--soundtrack=auto`. O campo `soundtrack` do briefing mostra a faixa resolvida. Não deduza gostos pessoais a partir dela. `--refs=music` controla só as referências do texto. Se mudar apenas a trilha de uma história aprovada, preserve o plano, as frases e o emblema e refaça a exportação.
5. **Storytelling e engajamento obrigatórios.** Leia [o guia de roteiro](references/storytelling.md). Use o próprio modelo do agente para analisar o conjunto de agregados autorizados de `wrapped story`, escolher um ângulo e escrever cada frase em todos os modos. Salve o plano editorial com `wrapped story --plan=<arquivo>` antes de escrever. **Criar um avatar e um badge personalizados é obrigatório para cada perfil.** O avatar mostra apenas o objeto 3D da classe. Copie `avatarSuggestion.kind` de `wrapped story` para `avatar.kind`. Em cada cliente que roda a skill, o próprio modelo escolhe a moldura e a cor e desenha um emblema original em pixel art de 7×7 com base nas evidências do plano. Antes de gravar, faça a **revisão de texto do guia**. Corte frases que serviriam para qualquer pessoa. Use `null` nas legendas de `optionalSubtitles` que repetem o que a tela já mostra. Aplique a história completa, incluindo `avatar`, com `wrapped story --apply=<arquivo>`. Verifique o gancho, a descoberta, a ponte para a classe, o desfecho e o convite para compartilhar. Reserve a brincadeira de RPG para a revelação. Leia as frases em sequência. Se você não diria aquilo a um colega, reescreva. Não entregue a prévia automática da coleta. Não use `wrapped all` para pular a análise. Reutilize o texto e a arte aprovados em novas renderizações do mesmo perfil.
6. **Autoavaliação:**
   - `wrapped review --format=both` refaz o roteiro com o tema e as frases atuais, gera um PNG por cena em `review/` e `review-horizontal/` na pasta da execução e o `review.json` com os alertas automáticos.
   - Abra **cada** PNG e avalie contra `references/rubric.md`.
   - Corrija, rode `wrapped review --format=both --scene=<n,...>` nas cenas mexidas e repita até passar, no máximo 3 rodadas.
   - Se o harness não lê imagens, fique com o `review.json` e diga que a checagem visual não foi feita.
7. `wrapped export` gera `wrapped.mp4`, `wrapped-horizontal.mp4` e `index.html`. Mantenha os três juntos para o player alternar entre os vídeos. Se a pessoa pedir um HTML independente ou só o HTML, use `wrapped html --standalone` e entregue `wrapped.html`. Esse arquivo inclui os dois vídeos e o roteiro completo. Avise sobre o tamanho e confira os dados antes de compartilhar. Para um vídeo, use `wrapped video --format=vertical|horizontal`. Repita o ritmo escolhido em todas as etapas. Os comandos `html` e `export` reutilizam as renderizações verificadas deste perfil. Reserve `preview.html` de `wrapped html --preview` para revisão. Confira a reprodução contínua, a troca de orientação e o áudio dos vídeos. Valide a classe de RPG e a métrica da revelação contra o perfil. O botão final permite revisar o texto e incluir os números por opção da pessoa. Deixe o compartilhamento a cargo dela. Entregue:
   - os caminhos dos arquivos solicitados, o ano e as fontes de cada cruzamento usado;
   - a trilha usada, as cenas, o objeto da classe e o detalhe do perfil que inspirou o emblema;
   - as fontes que ficaram de fora;
   - o que a revisão corrigiu.

## Regras

- Os números vêm dos comandos. Não reescreva número à mão nem edite `props.json`.
- Não peça senha, token nem o link iCal no chat. Contas e links ficam com a pessoa.
- Avise a pessoa para conferir modelos, nomes de repositório e eventuais citações antes de compartilhar.
- Não publique nem envie o vídeo sem a pessoa pedir.

## Referências

- `references/storytelling.md` orienta a análise, o plano e a escrita das cenas.
- `references/rubric.md`: o que olhar em cada quadro.
- `references/refs.md`: como montar as referências geek de um ano novo.
- `references/sources.md`: o que cada coletor lê e onde ele erra.
