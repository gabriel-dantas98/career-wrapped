# Rubrica da autoavaliação

Abra cada PNG em `review/` e `review-horizontal/` na pasta da execução. Confira também as mesmas cenas no HTML e a origem dos dados por perfil. Um quadro passa quando a resposta é **sim** para todos os itens. Para cada falha, anote a cena, o item e a correção.

## Leitura
1. Todo o texto cabe no quadro, sem corte na borda.
2. As comparações têm respaldo nos dados e não sugerem causalidade. O título tem no máximo 4 linhas e o número grande cabe numa linha.
3. Nenhum texto fica em cima de objeto 3D, de chip ou de outro texto.
4. Dá pra entender a cena em 3 segundos, olhando no celular.

## 3D
5. A ilustração aparece nítida e não é cortada nas laterais. O esfumado no topo e na base é de propósito, e no túnel de código as linhas que passam pelas bordas também.
6. Nenhum objeto sai preto, invertido ou "do avesso" (normais trocadas).
7. A ilustração combina com o dado da cena: a cidade mostra os meses, a torre a pilha de A4, o anel as horas, os crachás os eventos.

## Conteúdo
8. Os números batem com `.wrapped/wrapped.json` e estão nas cenas certas.
9. A piada combina com o número e a referência é do ano certo. No modo `free`, todo fato citado está em `refs/<ano>.json`.
10. O tom brinca com a pessoa e nunca debocha dela nem de ninguém.

## Cor
11. As cores são as que a pessoa escolheu (ou o preset), e as cenas não ficam todas iguais.
12. O `review.json` não tem nenhum alerta automático.

## Reprodução e encerramento
13. O HTML avança sozinho após o play, com as mesmas cenas, transições e trilha dos vídeos. A troca de orientação mantém a posição. Confira o movimento da ilustração em dois instantes da mesma cena. O player final deve reproduzir os MP4 do perfil mesmo sem WebGL 2. Confira o arquivo independente separado dos vídeos quando solicitado. Na prévia sem WebGL 2, os desenhos em SVG também devem se mover.
14. A classe de RPG do cartão coincide com a revelação e o dado que a justifica está no perfil.
15. A última cena convida a compartilhar. A prévia no HTML só inclui métricas se a pessoa marcar a opção. Confira sem enviar.

## Como corrigir

| Sintoma | Onde mexer |
|---|---|
| Frase longa ou sem graça | `wrapped copy --set chave="..."` (modo free) ou `core/copy.mjs` |
| Cor ilegível ou monótona | `wrapped theme` com outras cores; a regra de contraste está em `core/theme.mjs` |
| 3D cortado, escuro ou mal enquadrado | câmera (`Rig`) e posições em `video/src/three.tsx` |
| Bloco sobrando ou faltando numa cena | `video/prepare.mjs` |
