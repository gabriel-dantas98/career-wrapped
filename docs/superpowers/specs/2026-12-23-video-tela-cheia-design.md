# Vídeo com 3D em tela cheia

**Objetivo:** o 3D deixa de ser um bloco entre textos e vira o cenário. O texto entra por cima, legível, e a câmera conta a história do número.

## Peças

- **`stage` na cena** (`video/prepare.mjs`): `{ kind, data }`. Quando existe, `video/src/stage.tsx` desenha o 3D em 1080×1920 atrás do texto. Toda cena tem um.
- **`layout`**: `bottom` (texto embaixo) ou `split` (número em cima, frase embaixo). Um degradê na cor do fundo protege a leitura.
- **`out` no bloco**: batida em que o texto sai, para um texto dar lugar a outro sem empurrar o layout.
- **`enter`**: transição de entrada (`iris`, `zoom`, `cut`).
- **`break` na cena**: `[início, fim]` em batidas. A trilha para nesse trecho e volta com um impacto no fim.
- **`shots`**: batidas extras que o `review` fotografa, para pegar problema no meio do movimento.

## Etapa 1: três cenas

1. **Abertura:** o maior número do ano já está na tela no quadro 0; as ferramentas chegam em alta velocidade e param grandes na metade de cima; depois entram o ano e a frase.
2. **Cidade:** avenida com um prédio por mês. A câmera voa rente ao chão e sobe até enquadrar o mês de pico, com etiqueta.
3. **Arquétipo:** as ferramentas são sugadas pelo cristal, silêncio, o cristal quebra com clarão e impacto, e o título aparece.

## Etapa 2, depois da aprovação do visual

As demais cenas ganharam cenário próprio em `video/src/worlds.tsx`. A trilha (`video/music.mjs`) segue o `mood` de cada cena e os sons dos números. O vídeo completo fica em cerca de 70 s, porque abaixo disso não dá tempo de ler as frases; `--short` monta o corte de 30 s.

## Limites

Determinismo (só `rng` com semente), contraste do tema, nenhuma dependência nova, nenhum texto sobre objeto 3D sem o degradê por baixo.

## Pronto quando

`npm test` e typecheck passam, os quadros de `shots` passam na rubrica com perfis de 1 e de 6 ferramentas, e o render não fica mais que 2× mais lento.
