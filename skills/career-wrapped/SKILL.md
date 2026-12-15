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

1. Inventarie apenas os nomes das capacidades anunciadas pelo ambiente, inclusive MCPs e apps. Para testar com dados fictícios, pule a descoberta de contas e use só o demo. Antes de acessar dados pessoais, leia [Permissões](references/consent.md). Proponha fontes e solicite autorização por conta, período, métrica e canal. Navegador e controle do computador exigem permissões distintas. Nunca extrapole a autorização, nem use uma alternativa para contornar uma negativa. Rode `wrapped doctor` somente com permissão para o diagnóstico local e de login.
2. **Pergunte numa rodada só.** Use a ferramenta de perguntas do harness; sem ela, pergunte no chat e espere:
   - **Cores favoritas**: até 3, em hex ou nome ("rosa, roxo, ciano"), ou um preset de `wrapped theme --list`.
   - Ofereça quadrinhos e cultura geek (`comic`), música (`music`), cinema e séries (`cinema`), ciência e tecnologia (`nerd`), cultura e história (`culture`), destaques do ano (`geek`), texto livre (`free`) ou clássicos (`classic`).
   - Explique e peça autorização para cada fonte, inclusive históricos locais e a possível exibição de texto de prompts. Confirme o ano, as fontes da própria pessoa, os formatos desejados e se prefere ritmo tranquilo (padrão) ou rápido (`--pace=fast`).
   - **Opcional**: página pública de palestras (`--talks=<URL>`). O link iCal do Luma a pessoa coloca em `LUMA_ICS_URL` no terminal dela.

   Se o pedido já traz essas escolhas, use-as sem perguntar. Se não houver ninguém para responder, use `oceano` + `geek` e diga isso no fim.
3. Após a confirmação dos agregados de MCP, navegador ou desktop, importe-os como `activity` conforme [Permissões](references/consent.md). Para dados reais, use `wrapped collect --profile=<apelido> --year=<ano> --sources=<lista>` com os parâmetros de cada fonte de `wrapped help`. Repita perfil, ano e eventual `--out` em **todos** os comandos seguintes. Confirme a titularidade dos arquivos e o login do GitHub. Não misture históricos locais em máquina compartilhada. Se faltar uma fonte, omita-a e avise. Use `wrapped demo` somente em pasta separada e a pedido, sem perfil. Nunca complete lacunas com números do demo.
4. Selecione um relato que só faça sentido para esta pessoa. O catálogo em `core/narratives.mjs` filtra 12 perspectivas pelas fontes disponíveis. Se faltar GitHub, explore, por exemplo, os meses com eventos, as empresas nas novas conexões ou os dias de uso do Claude. Não mencione uma ausência como se fosse uma conquista. Em lotes, evite repetir o mesmo começo ou pergunta final. Compare apenas os textos gerados, sem transportar dados entre perfis. Para variar, use `wrapped theme --variant=<apelido-da-versão>` e revise novamente. A mesma entrada e versão devem produzir a mesma história.

   `wrapped theme --colors="<cores>" --refs=<modo>`, ou `--preset=<nome>`. O script garante o contraste.
5. **Procure uma relação inesperada antes de escrever.** Rode `wrapped insights` e examine as métricas agregadas deste perfil em `wrapped.json`. Procure até três hipóteses diferentes, inclusive um contraste ou uma exceção. Compare, por exemplo, o pico de contribuições com o calendário de eventos, ou a distribuição dos prompts com novos contatos. Se só houver uma fonte, procure uma relação interna, como a fração dos PRs incorporados numa sexta. Não use o total de PRs abertos como denominador dessa fração.
   - Confira a conta, o período, a cobertura e a unidade de cada lado. Um mês sem registro pode ser uma lacuna. Um evento na agenda não comprova presença. Não some tokens a prompts nem atribua produtividade aos horários.
   - Escolha no máximo duas observações que dependam dos números daquela pessoa. Mostre o mês e os dois valores, indique as fontes na entrega e diga “nos registros disponíveis” se a cobertura for parcial. Trate coincidência como coincidência. Nunca invente causa, motivação ou vínculo entre contas.
   - Incorpore a descoberta em uma cena pertinente via `wrapped copy --set`, respeitando os limites. Use a categoria escolhida como metáfora após o dado. Se a relação for fraca ou não couber, prefira uma métrica verificável, sem forçar uma história.
   - **Frases.** `wrapped copy --show` lista chaves, limites e as frases atuais.
   - No modo `free`, escreva todas a partir dos números de `.wrapped/wrapped.json`.
   - Em qualquer modo, `wrapped copy --set chave="texto"` troca uma frase sem mudar o modo escolhido.
   - Consulte as fontes em `refs/themes.json` e `refs/<ano>.json` para referências externas. Se o ano não tiver arquivo, monte um seguindo `references/refs.md`.
6. **Autoavaliação:**
   - `wrapped review --format=both` refaz o roteiro com o tema e as frases atuais, gera um PNG por cena em `review/` e `review-horizontal/` na pasta da execução e o `review.json` com os alertas automáticos.
   - Abra **cada** PNG e avalie contra `references/rubric.md`.
   - Corrija, rode `wrapped review --scene=<n,...>` nas cenas mexidas e repita até passar, no máximo 3 rodadas.
   - Se o harness não lê imagens, fique com o `review.json` e diga que a checagem visual não foi feita.
7. `wrapped export` gera `wrapped.mp4`, `wrapped-horizontal.mp4` e `index.html`. Mantenha os três juntos para o player alternar entre os vídeos. Se a pessoa pedir um HTML independente ou só o HTML, use `wrapped html --standalone` e entregue `wrapped.html`. Esse arquivo inclui os dois vídeos e o roteiro completo. Avise sobre o tamanho e confira os dados antes de compartilhar. Para um vídeo, use `wrapped video --format=vertical|horizontal`. Repita o ritmo escolhido em todas as etapas. Os comandos `html` e `export` reutilizam as renderizações verificadas deste perfil. Reserve `preview.html` de `wrapped html --preview` para revisão. Confira a reprodução contínua, a troca de orientação e o áudio dos vídeos. Valide a classe de RPG e a métrica da revelação contra o perfil. O botão final permite revisar o texto e incluir os números por opção da pessoa. Deixe o compartilhamento a cargo dela. Entregue:
   - os caminhos dos arquivos solicitados, o ano e as fontes de cada cruzamento usado;
   - as cenas;
   - as fontes que ficaram de fora;
   - o que a revisão corrigiu.

## Regras

- Os números vêm dos comandos. Não reescreva número à mão nem edite `props.json`.
- Não peça senha, token nem o link iCal no chat. Contas e links ficam com a pessoa.
- O vídeo e o HTML podem mostrar o prompt mais repetido e os nomes de repositório: avise antes de a pessoa compartilhar.
- Não publique nem envie o vídeo sem a pessoa pedir.

## Referências

- `references/rubric.md`: o que olhar em cada quadro.
- `references/refs.md`: como montar as referências geek de um ano novo.
- `references/sources.md`: o que cada coletor lê e onde ele erra.
