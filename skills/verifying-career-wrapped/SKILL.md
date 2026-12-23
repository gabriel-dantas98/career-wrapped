---
name: verifying-career-wrapped
description: Use when checking the career-wrapped demo through script creation and frame review in Claude Code, Codex CLI or Cursor CLI, or when comparing output quality between clients.
---

# Verificar o Career Wrapped em vários harnesses

O verificador pede a cada CLI que execute a skill `career-wrapped` sem interação em uma cópia temporária do repositório. O pedido usa dados fictícios (`wrapped demo`), inclui a prévia HTML e a revisão nas duas orientações e dispensa a coleta pessoal e a exportação final.

## Rodar

```bash
node bin/verify-harness.mjs                       # claude, codex e cursor, um de cada vez
node bin/verify-harness.mjs --harness=codex --timeout=30
```

Cada rodada renderiza um quadro de cada cena nas duas orientações. Reserve alguns minutos e cerca de 2 GB livres.

## O que sai

`.wrapped/verify/report.md` traz uma tabela com uma coluna por cliente. Consulte `.wrapped/verify/<harness>/result.json` para ver o código de saída e se a rodada excedeu o prazo. O arquivo `stdout.txt` reúne a saída e os erros. O verificador também preserva os quadros, os relatórios de revisão, o tema e o `VERIFY.md` quando disponíveis.

| Checagem | O que prova |
|---|---|
| demo data | as métricas coincidem com `examples/demo.json` |
| theme synthwave + geek2026 | seguiu as escolhas do prompt |
| story applied | o plano é válido e o roteiro contém todas as frases do cliente |
| class badge | o cartão usa a insígnia criada pelo cliente |
| review frames (both) | há um quadro de cada cena nas duas orientações |
| zero auto alerts | os quadros passam nas checagens de contraste e de tamanho |
| VERIFY.md written | o arquivo de autoavaliação existe |
| source untouched | a comparação final encontrou conteúdo idêntico em `core/`, `video/`, `collectors/` e `bin/` |

## Avaliar a qualidade

A presença de quadros e de um relatório não comprova a inspeção visual. Compare o `VERIFY.md` com os mesmos quadros de cada cliente nas duas orientações, incluindo a revelação da classe e o cartão final. Use a [rubrica de revisão](../career-wrapped/references/rubric.md) para conferir legibilidade, fidelidade dos dados e detalhes que escapam às verificações automáticas.

## Limites

- **Cobertura.** A rodada deixa de fora os coletores reais e a reprodução dos MP4 finais. Os [evals do roteiro](../../evals/README.md) são testes separados.
- **Login e modelo.** Cada CLI selecionada precisa estar instalada e autenticada. Se o Codex indicar `model is not supported`, use `--codex-model=<slug>` com um modelo disponível na conta.
- **Permissões.** O [verificador](../../bin/verify-harness.mjs) usa `--allowedTools` no Claude Code, grava permissões em `.cursor/cli.json` na cópia temporária do Cursor e usa `workspace-write` no Codex. Uma solicitação interativa pode esgotar o prazo de `--timeout`, em minutos. O padrão é 20 por cliente.
- **Renderização.** Se o ambiente impedir a abertura do Chromium, confira a mensagem em `stdout.txt`. Registre a revisão como incompleta e repita o teste em um ambiente que permita renderizar os quadros.
