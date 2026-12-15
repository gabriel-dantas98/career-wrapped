---
name: verifying-career-wrapped
description: Use when changing the career-wrapped skill, its CLI or its video scenes and needing proof it still works end to end in other agent harnesses (Claude Code, Codex CLI, Cursor CLI), or when comparing output quality between harnesses.
---

# Verificar o Career Wrapped em vários harnesses

Roda a skill `career-wrapped` uma vez, sem interação, dentro de cada CLI de agente. Depois confere o que cada um deixou para trás. Todas as rodadas usam dados fictícios (`wrapped demo`) numa cópia descartável do repo, então nenhum dado pessoal é lido.

## Rodar

```bash
node bin/verify-harness.mjs                       # claude, codex e cursor, um de cada vez
node bin/verify-harness.mjs --harness=codex --timeout=30
```

Cada rodada leva de 5 a 15 minutos, porque renderiza 14 quadros. Rode em segundo plano e precisa de uns 2 GB livres.

## O que sai

`.wrapped/verify/report.md` traz uma tabela com uma coluna por harness. `.wrapped/verify/<harness>/` guarda os quadros, o `VERIFY.md` escrito pelo agente, o stdout e o `result.json`.

| Checagem | O que prova |
|---|---|
| demo data | o agente achou a skill e a CLI |
| theme synthwave + geek2026 | seguiu as escolhas do prompt |
| script prepared / review frames | o pipeline rodou até o fim |
| zero auto alerts | os quadros passam nas checagens de contraste e de tamanho |
| VERIFY.md written | fez a autoavaliação e relatou |
| source untouched | não editou código para "passar" |

## Avaliar a qualidade

A tabela só mostra se rodou. Para comparar a qualidade, abra os `VERIFY.md` e os mesmos quadros (`00`, `06`, `10`) de cada harness lado a lado e avalie com `skills/career-wrapped/references/rubric.md`. Procure três coisas:
- se o agente abriu as imagens de verdade;
- se pegou problemas que o `review.json` não pega;
- se a correção piorou alguma coisa.

## Limites

- **Conectores:** este teste não cobre os conectores. O `collect` real depende de `gh` logado, de `~/.claude` e `~/.codex`, dos dados locais do Cursor, do iCal do Luma e do export do LinkedIn. Cada pessoa tem um conjunto diferente.
- **Permissões:** cada harness roda com uma allowlist mínima (`node`, `ls`, `cat`, leitura e escrita). Se um harness novo pedir permissão interativa, a rodada trava até estourar o `--timeout`. Nesse caso, ajuste a allowlist em `HARNESSES` no script.
- **Login:** os CLIs precisam estar logados na máquina, e quem faz o login é a pessoa.
- **Sandbox do Codex:** o `workspace-write` bloqueia o Chrome headless (porta Mach e `bind()` da porta de depuração). O Codex roda tudo, menos os quadros. Para o render passar, a pessoa precisa liberar o sandbox naquela rodada.
- **Modelo do Codex:** se o modelo padrão do `~/.codex/config.toml` não estiver liberado para a conta (`model is not supported`), passe `--codex-model=<slug>` com um modelo que a conta aceite.
