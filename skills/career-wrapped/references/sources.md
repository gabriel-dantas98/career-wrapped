# Fontes do Career Wrapped: o que cada coletor lê e onde erra

## GitHub (`collectors/github.mjs`)
- `contributionsCollection` do ano: calendário, commits, PRs, reviews, issues, repos.
- PRs do ano via busca `author:<login> is:pr created:<ano>`: adições, deleções, merges, merges na sexta. A busca para em 1.000 PRs (`prs.capped`).
- PRs com mais de 50 mil linhas adicionadas ficam fora do total de linhas (`hugePrs`, `additionsWithoutHuge`): costumam ser lockfile, dataset ou código gerado.
- Repos criados: repositórios do próprio usuário, sem forks. "Quase vazio" = menos de 50 KB.
- Reviews e commits em repositórios privados de organizações podem aparecer só como `privateContributions`.

## Claude Code (`collectors/claude.mjs`)
- Tokens: cada resposta da API em `~/.claude/projects/**/*.jsonl` conta uma vez (dedupe por `requestId`). Soma input, cache write, cache read e output.
- O Claude Code apaga transcrições antigas; `tokens.coverage.from` diz desde quando há dados. Tokens anteriores não voltam. Se há prompts mais antigos que a primeira transcrição, o total é parcial: `tokens.claudePartialFrom` guarda a data e o vídeo e os stories avisam.
- Prompts: `~/.claude/history.jsonl` cobre bem mais tempo que as transcrições.
- Conversas no claude.ai não entram: o export do claude.ai não traz contagem de tokens.

## Codex (`collectors/codex.mjs`)
- `threads.tokens_used` no `state_*.sqlite` mais recente, aberto só para leitura. Inclui tokens de cache.
- Os horários dos prompts vêm de `~/.codex/history.jsonl`. A abertura de threads não entra nesse gráfico.

## Como ler os números de IA

- O ranking soma os tokens pelo identificador do modelo nas duas fontes. Claude Code registra o modelo por resposta e Codex por conversa criada no período. Trocas dentro da conversa podem ficar invisíveis. O total inclui cache e registros sem modelo. Empates aparecem sem escolher um vencedor. Coletas antigas sem volumes por modelo precisam de nova coleta autorizada para esse ranking.
- Cada prompt no histórico equivale, só para comparação, a uma consulta média ao ChatGPT. A [estimativa de junho de 2025](https://blog.samaltman.com/the-gentle-singularity) é de 0,000085 galão americano por consulta, cerca de 0,00032 L. A publicação não detalha a metodologia. A relação entre um prompt e as chamadas do agente varia. Não há medição do gasto real de água do perfil. Sem prompts registrados, omita a comparação.
- A ilustração compara esse volume com [latinhas de Monster de 473 mL](https://www.zaffari.com.br/energetico-monster-energy-lata-473ml-1049206/p), [garrafas de Coca-Cola de 2 L](https://www.supernosso.com/refrigerante-coca-cola-original-garrafa-2l/p) a partir de 2 L e [galões de água de 20 L](https://www.supernosso.com/10205-agua-mineral-inga-galao-retornavel-20l/p) a partir de 20 L. A fração é calculada antes de arredondar os litros exibidos.
- Por padrão, só ficam os agregados. `collect --show-prompts` também guarda a frase repetida elegível de cada fonte e permite a exibição do destaque no HTML e nos vídeos.

## Cursor (`collectors/cursor.mjs`)
- `ai_code_hashes`: uma linha por trecho de código escrito por IA (composer, tab, cli).
- `scored_commits`: linhas adicionadas em commits e quantas vieram de IA. O Cursor só guarda isso a partir de quando o rastreio foi ligado (`coverage`).
- Tokens do Cursor não ficam em disco; só pela Admin API de planos de time.

## LinkedIn (`collectors/linkedin.mjs`)
- A API do LinkedIn não libera atividade pessoal. O caminho é o export: LinkedIn › Configurações › Privacidade de dados › Obter uma cópia dos seus dados. O arquivo chega por e-mail (minutos a 24 h).
- Informe `--linkedin-export` explicitamente. Lê `Connections.csv` (conexões novas no ano), `Shares.csv` (posts) e `Recommendations_Received.csv`.
- O export não traz impressões de posts.

## Luma (`collectors/luma.mjs`)
- Com `--profile`, use o arquivo local `--luma-ics=<arquivo>`, a página pública `--talks=<URL>` ou ambos. O perfil ignora as variáveis de ambiente para evitar misturar contas.
- Sem perfil, a CLI também lê o link de assinatura em `LUMA_ICS_URL` e a página de palestras em `TALKS_URL`. O link de assinatura funciona como senha. Mantenha-o fora do chat, da linha de comando e de arquivos versionados.
- O iCal não diz se a pessoa palestrou. Com `--talks=<URL>`, o coletor associa a palestra ao primeiro evento com a mesma data ou com palavras correspondentes no nome. Confira possíveis confusões entre eventos no mesmo dia ou com nomes parecidos. Para marcar eventos pelo nome, use `--luma-hosted="Evento A|Evento B"`.

## Atividade adicional (`collectors/activity.mjs`)
- Após a [confirmação da pessoa](consent.md), importe o resumo local com `--profile`, `--year`, `--sources=activity` e `--activity-file=<arquivo>`. O perfil e o ano do arquivo precisam coincidir com os da coleta.
- O arquivo aceita até três métricas no total. A combinação de serviço e rótulo deve ser única. Cada contagem precisa ser inteira e não negativa. Só valores positivos geram cenas. Preserve a indicação de cobertura parcial quando houver lacunas.
