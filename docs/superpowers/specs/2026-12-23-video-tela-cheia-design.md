# Vídeo com 3D em tela cheia

**Objetivo:** o 3D deixa de ser um bloco entre textos e vira o cenário. O texto entra por cima, legível, e a câmera conta a história do número.

## Peças

- **`stage` na cena** (`video/prepare.mjs`): `{ kind, data }`. Quando existe, `video/src/stage.tsx` desenha o 3D em tela cheia atrás do texto. Sem WebGL, a cena usa o bloco `art` em SVG.
- **`layout`**: `bottom` (texto embaixo), `split` (número em cima, frase embaixo) ou `cover` (o 3D escurece quando chegam os detalhes). No horizontal, o texto vai para uma coluna e `windowOf` desloca a mesma câmera para o outro lado. Um fundo sólido com borda esfumada acompanha a altura do texto.
- **`break` na cena**: `[início, fim]` em batidas. A trilha para nesse trecho e volta com um impacto no fim.
- **`shots`**: batidas extras que o `review` fotografa, para pegar problema no meio do movimento.

## Etapa 1: três cenas

1. **Abertura:** o ano já está na tela no quadro 0; as ferramentas chegam em alta velocidade e param grandes na metade de cima; depois entra a frase.
2. **Cidade:** avenida com um prédio por mês. A câmera voa rente ao chão e sobe até enquadrar o mês de pico, com etiqueta.
3. **Arquétipo:** as ferramentas são sugadas pelo cristal, silêncio, o cristal quebra com clarão e impacto, e a medalha da classe sai de dentro dele.

## Etapa 2, depois da aprovação do visual

As demais cenas ganharam cenário próprio em `video/src/worlds.tsx`. A trilha (`video/score.mjs` e `video/composer.mjs`) segue o `mood` de cada cena e os sons dos números. O ritmo segue `--pace`; `--short` monta o corte de 30 s.

## Limites

Determinismo (só `rng` com semente), contraste do tema, nenhuma dependência nova, nenhum texto sobre objeto 3D sem o degradê por baixo.

## Pronto quando

`npm test` e typecheck passam, os quadros de `shots` passam na rubrica com perfis de 1 e de 6 ferramentas, e o render não fica mais que 2× mais lento.
