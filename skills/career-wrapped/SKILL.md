---
name: career-wrapped
description: Use when someone wants a Spotify Wrapped-style recap of their year as a developer (GitHub PRs and contributions, Claude Code, Codex and Cursor usage, tokens, prompts, Luma events, talks, LinkedIn) as a 3D video with music or animated stories; also "career wrapped", "retrospectiva do ano", "wrapped de carreira", "meu ano em código".
---

# Career Wrapped

Transforma o ano de quem programa num vídeo vertical 3D com trilha própria (1080×1920, ~70 s) e em stories HTML. A CLI roda na máquina da pessoa e grava tudo em `.wrapped/`; não tem servidor próprio. O que você lê e mostra no chat passa pelo provedor do seu harness, então mostre números, não dados brutos.

## Onde está a CLI

A CLI é `bin/wrapped.mjs` na raiz do repo `career-wrapped`, dois níveis acima desta pasta. Se a skill foi instalada sozinha e essa raiz não existe:

```bash
git clone --depth 1 https://github.com/gabriel-dantas98/career-wrapped ~/.career-wrapped && (cd ~/.career-wrapped && npm install)
```

Daqui pra frente, `wrapped` = `node <raiz>/bin/wrapped.mjs`. Rode da pasta onde os dados devem ficar (`.wrapped/`). `wrapped help` lista tudo.

## Fluxo

1. `wrapped doctor`. Mostre o que dá pra coletar e o que falta.
2. **Pergunte numa rodada só.** Use a ferramenta de perguntas do harness; sem ela, pergunte no chat e espere:
   - **Cores favoritas**: até 3, em hex ou nome ("rosa, roxo, ciano"), ou um preset de `wrapped theme --list`.
   - **Referências**: `geek` (o que foi mega geek no ano, de `refs/<ano>.json`, com fonte), `free` (você escreve as piadas) ou `classic` (analogias atemporais).
   - **Opcional**: página pública de palestras (`--talks=<URL>`). O link iCal do Luma a pessoa coloca em `LUMA_ICS_URL` no terminal dela.

   Se o pedido já traz essas escolhas, use-as sem perguntar. Se não houver ninguém para responder, use `oceano` + `geek` e diga isso no fim.
3. `wrapped collect --year=<ano> [--talks=<URL>]`. Sem `--year`, vale o ano atual; em janeiro, o anterior. Para testar sem dados reais, use `wrapped demo`.
4. `wrapped theme --colors="<cores>" --refs=<modo>`, ou `--preset=<nome>`. O script garante o contraste.
5. **Frases.** `wrapped copy --show` lista chaves, limites e as frases atuais.
   - No modo `free`, escreva todas a partir dos números de `.wrapped/wrapped.json`.
   - Em qualquer modo, `wrapped copy --set chave="texto"` troca uma frase sem mudar o modo escolhido.
   - Fatos externos só de `refs/<ano>.json`. Se o ano não tiver arquivo, monte um seguindo `references/refs.md`.
6. **Autoavaliação:**
   - `wrapped review` refaz o roteiro com o tema e as frases atuais, gera um PNG por cena em `.wrapped/review/` e o `review.json` com os alertas automáticos.
   - Abra **cada** PNG e avalie contra `references/rubric.md`.
   - Corrija, rode `wrapped review --scene=<n,...>` nas cenas mexidas e repita até passar, no máximo 3 rodadas.
   - Se o harness não lê imagens, fique com o `review.json` e diga que a checagem visual não foi feita.
7. `wrapped video` gera `.wrapped/wrapped.mp4`. Para redes sociais, `wrapped video --short` gera também um corte de 30 s em `.wrapped/wrapped-30s.mp4`. Entregue:
   - o caminho do vídeo;
   - as cenas;
   - as fontes que ficaram de fora;
   - se `tokens.claudePartialFrom` existir em `wrapped.json`, que os tokens do Claude só contam a partir dessa data;
   - o que a revisão corrigiu.

## Regras

- Os números vêm dos comandos. Não reescreva número à mão nem edite `props.json`.
- Não peça senha, token nem o link iCal no chat. Contas e links ficam com a pessoa.
- O vídeo mostra o prompt mais repetido e os nomes de repositório: avise antes de a pessoa compartilhar.
- Não publique nem envie o vídeo sem a pessoa pedir.

## Referências

- `references/rubric.md`: o que olhar em cada quadro.
- `references/refs.md`: como montar as referências geek de um ano novo.
- `references/sources.md`: o que cada coletor lê e onde ele erra.
