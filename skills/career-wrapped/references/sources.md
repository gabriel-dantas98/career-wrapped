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
- Prompts de `~/.codex/history.jsonl`.

## Cursor (`collectors/cursor.mjs`)
- `ai_code_hashes`: uma linha por trecho de código escrito por IA (composer, tab, cli).
- `scored_commits`: linhas adicionadas em commits e quantas vieram de IA. O Cursor só guarda isso a partir de quando o rastreio foi ligado (`coverage`).
- Tokens do Cursor não ficam em disco; só pela Admin API de planos de time.

## LinkedIn (`collectors/linkedin.mjs`)
- A API do LinkedIn não libera atividade pessoal. O caminho é o export: LinkedIn › Configurações › Privacidade de dados › Obter uma cópia dos seus dados. O arquivo chega por e-mail (minutos a 24 h).
- Lê `Connections.csv` (conexões novas no ano), `Shares.csv` (posts) e `Recommendations_Received.csv`.
- O export não traz impressões de posts.

## Luma (`collectors/luma.mjs`)
- Lê o iCal do Luma: arquivo (`--luma-ics=<arquivo>`) ou o link de assinatura em `LUMA_ICS_URL`. O link funciona como senha: fica só na variável de ambiente, nunca no chat nem em arquivo versionado.
- O iCal não diz se a pessoa palestrou. Use `--talks=<URL>` com uma página pública de palestras (cruza por nome e data) ou `--luma-hosted="Evento A|Evento B"`.
