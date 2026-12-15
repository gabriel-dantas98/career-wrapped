# Referências geek de um ano

O arquivo `refs/<ano>.json` lista o que foi mega geek no ano: filmes, séries, jogos, animes e marcos de tecnologia e espaço. As frases dos modos `geek<ano>` e `free` usam só fatos que estão nele.

## Formato

```json
{
  "id": "gta6",
  "title": "GTA VI",
  "kind": "game",
  "month": 11,
  "facts": ["Lançado em novembro de 2026, 13 anos depois do GTA V"],
  "anchors": { "waitYears": 13 },
  "sources": ["https://..."]
}
```

- `month`: o mês de estreia ou de pico (1 a 12), ou `null`. É usado para casar com o mês de pico da pessoa.
- `anchors`: números que entram nas contas, como os versos da Odisseia ou a altura do foguete.
- Cada item precisa de pelo menos um fato e uma fonte; o teste confere isso.

## Como montar um ano novo

1. Pesquise os destaques do ano: maiores bilheterias, vencedores do The Game Awards, séries e animes mais vistos, marcos de espaço e de tecnologia.
2. Escolha de 8 a 12 itens que muita gente reconhece. Dê preferência aos que têm um número bom para comparação.
3. Escreva os fatos em pt-BR, curtos e com fonte. Se as fontes não batem, use o número mais conservador ou tire o item.
4. Os títulos aparecem só como texto. As ilustrações do vídeo são originais e não reproduzem personagens nem arte dessas obras.
5. Rode `npm test`.
