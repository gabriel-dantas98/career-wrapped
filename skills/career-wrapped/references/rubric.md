# Rubrica da autoavaliação

Localize a pasta da execução. Com perfil, ela fica em `.wrapped/profiles/<perfil>/<ano>/`. Sem perfil, use `.wrapped/`. Se houver `--out`, substitua `.wrapped/` pela pasta base indicada.

Abra cada PNG em `review/` e `review-horizontal/` dessa execução. Confira também as mesmas cenas no HTML e a origem dos dados por perfil. Cenas com 3D em tela cheia têm também quadros no meio do movimento (`NN-<cena>--<batida>.png`): neles, texto entrando é normal; o que reprova é número cortado, 3D em cima de texto ou quadro vazio. Um quadro passa quando a resposta é **sim** para todos os itens. Para cada falha, anote a cena, o item e a correção.

## Leitura
1. Todo o texto cabe no quadro, sem corte na borda.
2. As comparações têm respaldo nos dados e não sugerem causalidade. O título tem no máximo 4 linhas e o número grande cabe numa linha.
3. Nenhum texto fica em cima de objeto 3D, de chip ou de outro texto.
4. Dá pra entender a cena em 3 segundos, olhando no celular.

## 3D
5. A ilustração aparece nítida e não é cortada nas laterais. O esfumado em volta do texto é de propósito, e no túnel de código as linhas que passam pelas bordas também.
6. Nenhum objeto sai preto, invertido ou "do avesso" (normais trocadas).
7. A ilustração combina com o dado da cena: a cidade mostra os meses, a torre a pilha de A4, o anel as horas, os crachás os eventos, o pódio os repos, as caixas os repos novos (as vazadas são os quase vazios), as fichas os tokens. A medalha que sai do cristal é a mesma do cartão final.

## Conteúdo
8. Os números batem com o `wrapped.json` da mesma execução e estão nas cenas certas.
9. O humor combina com o dado. As referências externas têm respaldo em `refs/themes.json` ou `refs/<ano>.json` e respeitam o período. Uma referência a meme tem contexto brasileiro e evidência no ano retratado, salvo pedido de nostalgia. A graça funciona sem explicar o meme.
10. O tom brinca com a pessoa e nunca debocha dela nem de ninguém.

## Cor
11. As cores são as que a pessoa escolheu (ou o preset), e as cenas não ficam todas iguais.
12. Os relatórios `review/review.json` e `review-horizontal/review.json` estão sem alertas. Verifique texto e rótulos (7:1), contadores e títulos grandes em destaque (4,5:1) e elementos gráficos (3:1). Confira a leitura no celular, inclusive nos cartões e no resumo final. Com `--scene`, cada relatório cobre só as cenas selecionadas.

## Reprodução e encerramento
13. O HTML avança sozinho após o play, com as mesmas cenas, transições e trilha dos vídeos. Confira a trilha na transcrição e ouça uma troca de cena nos dois formatos. A troca de orientação mantém a posição. Confira o movimento da ilustração em dois instantes da mesma cena. O player final deve reproduzir os MP4 do perfil mesmo sem WebGL 2. Confira o arquivo independente separado dos vídeos quando solicitado. Na prévia sem WebGL 2, os desenhos em SVG também devem se mover.
14. A classe de RPG do cartão coincide com a revelação e o dado que a justifica está no perfil.
15. A última cena convida a compartilhar. A prévia no HTML só inclui métricas se a pessoa marcar a opção. Confira sem enviar.

## Storytelling e engajamento
16. A abertura traz uma pista do perfil e a virada responde a ela com evidência verificável.
17. Cada cena acrescenta uma pista. A história respeita lacunas, amostras e limites das fontes.
18. O desfecho retoma a abertura e combina com o CTA. Há no máximo uma pergunta no roteiro inteiro. A comparação com água, quando presente, é hipotética.
19. O nome da classe basta para a piada de RPG. O resto soa como uma conversa entre colegas. O convite para compartilhar faz sentido para aquela pessoa, mesmo se ela trabalhar sozinha.

## Avatar e badge
20. O próprio cliente criou o avatar e o badge para este perfil. O emblema em pixel art remete a uma evidência da história e respeita as preferências da pessoa.
21. O objeto 3D corresponde à classe. Ele e o emblema são legíveis no cartão final, inclusive em tela pequena. Confira se o desenho, a forma e a cor coincidem nos dois vídeos e no HTML.

## Como corrigir

| Sintoma | Onde mexer |
|---|---|
| Frase longa ou sem graça | Revise o texto e repita `wrapped story --apply=<arquivo>` |
| Emblema ilegível ou genérico | Redesenhe a grade de `avatar.emblem` ou ajuste `avatar.color`, reaplique o texto completo e revise o cartão nos dois formatos. |
| Cor ilegível ou monótona | `wrapped theme` com outras cores; a regra de contraste está em `core/theme.mjs` |
| 3D cortado, escuro ou mal enquadrado | câmera (`Rig`) e posições em `video/src/worlds.tsx` e `video/src/stage.tsx`; no horizontal, `windowOf` em `stage.tsx` |
| Bloco sobrando ou faltando numa cena | `video/prepare.mjs` |
