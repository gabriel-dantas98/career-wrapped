# Rubrica da autoavaliação

Abra cada `.wrapped/review/NN-<cena>.png`. Cenas com 3D em tela cheia têm também quadros no meio do movimento (`NN-<cena>--<batida>.png`): neles, texto entrando ou saindo é normal; o que reprova é número cortado, 3D em cima de texto parado ou quadro vazio. Um quadro passa quando a resposta é **sim** para todos os itens. Para cada falha, anote a cena, o item e a correção.

## Leitura
1. Todo o texto cabe no quadro, sem corte na borda.
2. O título tem no máximo 4 linhas e o número grande cabe numa linha.
3. Nenhum texto fica em cima de objeto 3D, de chip ou de outro texto.
4. Dá pra entender a cena em 3 segundos, olhando no celular.

## 3D
5. A ilustração aparece nítida e não é cortada nas laterais. O esfumado no topo e na base é de propósito, e no túnel de código as linhas que passam pelas bordas também.
6. Nenhum objeto sai preto, invertido ou "do avesso" (normais trocadas).
7. A ilustração combina com o dado da cena: a cidade mostra os meses, a torre a pilha de A4, o anel as horas, os crachás os eventos, o pódio os repos, as caixas os repos novos (as vazadas são os quase vazios), as fichas os tokens.

## Conteúdo
8. Os números batem com `.wrapped/wrapped.json` e estão nas cenas certas.
9. A piada combina com o número e a referência é do ano certo. No modo `free`, todo fato citado está em `refs/<ano>.json`.
10. O tom brinca com a pessoa e nunca debocha dela nem de ninguém.

## Cor
11. As cores são as que a pessoa escolheu (ou o preset), e as cenas não ficam todas iguais.
12. O `review.json` não tem nenhum alerta automático.

## Como corrigir

| Sintoma | Onde mexer |
|---|---|
| Frase longa ou sem graça | `wrapped copy --set chave="..."` (modo free) ou `core/copy.mjs` |
| Cor ilegível ou monótona | `wrapped theme` com outras cores; a regra de contraste está em `core/theme.mjs` |
| 3D cortado, escuro ou mal enquadrado | câmera (`Rig`) e posições em `video/src/worlds.tsx` e `video/src/stage.tsx` |
| Bloco sobrando ou faltando numa cena | `video/prepare.mjs` |
