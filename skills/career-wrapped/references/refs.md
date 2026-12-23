# Referências geek de um ano

Use `--refs=geek` para consultar `refs/<ano>.json` do ano da coleta. O alias `geek2026` também segue o ano da coleta. Se o arquivo faltar, a CLI usa comparações clássicas. Em `free`, as frases manuais têm prioridade sobre as sugestões automáticas. Na skill, o modelo escreve o roteiro em todos os modos e consulta as referências para conferir os fatos externos.

## Formato

O arquivo tem o campo `year` e uma lista `refs`. Veja um exemplo com uma referência histórica.

```json
{
  "year": 1969,
  "refs": [
    {
      "id": "apollo11",
      "title": "Apollo 11",
      "kind": "space",
      "month": 7,
      "facts": ["Em julho de 1969, dois astronautas da Apollo 11 caminharam na Lua."],
      "anchors": { "moonwalkers": 2 },
      "sources": ["https://www.nasa.gov/mission/apollo-11/"]
    }
  ]
}
```

- `month`: o mês de estreia ou de pico (1 a 12), ou `null`. É usado para casar com o mês de pico da pessoa.
- `anchors`: números que entram nas contas, como os versos da Odisseia ou a altura do foguete.
- Cada item precisa de pelo menos um fato e uma fonte. Confira o conteúdo das fontes. O teste em `tests/wrapped.test.ts` verifica apenas se as listas do arquivo de 2026 têm entradas.

## Como montar um ano novo

1. Pesquise os destaques do ano: maiores bilheterias, vencedores do The Game Awards, séries e animes mais vistos, marcos de espaço e de tecnologia.
2. Escolha de 8 a 12 itens que muita gente reconhece. Dê preferência aos que têm um número bom para comparação.
3. Escreva os fatos em pt-BR, curtos e com fonte. Se as fontes não batem, use o número mais conservador ou tire o item.
4. Os títulos aparecem só como texto. As ilustrações do vídeo são originais e não reproduzem personagens nem arte dessas obras.
5. Para usar novos identificadores e valores nas frases automáticas, atualize `geek()` em `core/copy.mjs`. Inclua o novo ano nos testes de referências e rode `npm test`.
