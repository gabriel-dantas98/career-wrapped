# career-wrapped

Retrospectiva do ano de quem programa, em vídeos vertical e horizontal com trilha própria e em HTML navegável. Funciona com qualquer harness de agente (Claude Code, Codex, Cursor, Gemini CLI, etc.) com a CLI em Node para as métricas e a renderização. O modelo do cliente analisa os dados autorizados, escreve o roteiro, cria o avatar e o emblema e revisa o resultado.

## Se pedirem um wrapped

Siga `skills/career-wrapped/SKILL.md`. A skill também é exposta em `.claude/skills`, `.agents/skills` e `.cursor/skills`, que são links para `skills/`.

## Mapa

| Pasta | O que tem |
|---|---|
| `bin/wrapped.mjs` | CLI única: `doctor`, `demo`, `collect`, `theme`, `story`, `copy`, `insights`, `html`, `prepare`, `video`, `export`, `review` |
| `collectors/` | um arquivo por fonte (GitHub, Claude, Codex, Cursor, LinkedIn, Luma e agregados de atividade autorizados); cada um grava `.wrapped/data/<fonte>.json` |
| `core/` | relatos por perfil, cruzamentos mensais, HTML, métricas e analogias (`build`, `analogies`), tema e contraste (`theme`), frases (`copy`) |
| `refs/<ano>.json` | referências anuais e temáticas com fontes |
| `video/` | roteiro (`prepare`), trilhas (`score` marca a cena, `composer` toca, `grooves` traz os arranjos, `music` e `soundtrack` gravam), render (`render`), autoavaliação (`review`), cenas Remotion + three.js (`src/`: `stage` e `worlds` são os mundos em tela cheia, `VectorArt` a versão sem WebGL) |
| `skills/` | `career-wrapped` (gera) e `verifying-career-wrapped` (testa a skill em outros harnesses) |
| `examples/demo.json` | números fictícios para testar sem conectar nada |
| `evals/` | cenários sintéticos, verificações do fluxo e rubrica editorial |
| `site/` | landing page publicada no GitHub Pages |

## Regras do repo

- Determinismo: nada de `Math.random` nem `Date.now` no roteiro e no 3D; use o `rng` com semente de `video/src/three.tsx`.
- Mantenha contraste mínimo de 7:1 para texto e rótulos, 4,5:1 para números grandes e títulos em destaque e 3:1 para elementos gráficos. Verifique também o fundo dos cartões e a decoração em movimento. `core/theme.mjs` garante, e `npm test` confere.
- Frase nova tem que caber em `LIMITS` (`core/copy.mjs`). Referência nova precisa de fonte em `refs/<ano>.json`.
- Ilustrações são originais. Títulos de filmes e jogos entram só como texto.
- `.wrapped/` guarda dados pessoais e nunca vai para o git.

## Verificação obrigatória do projeto

- Antes de entregar qualquer alteração do repositório, execute **`npm run eval`**, `npm test` e `npm run typecheck`. O CI também executa os três. Investigue as falhas, corrija e rode de novo. Registre o resultado e a localização do relatório de evals.
- Para mudanças na skill, no roteiro ou nos evals, execute também **`npm run eval:live`** em ambiente com Codex CLI autenticado. Use só os cenários fictícios. Se a autenticação ou o ambiente impedir a execução, informe o bloqueio e separe os resultados locais da avaliação com modelo. Consulte [evals/README.md](evals/README.md).
- Para mudanças visuais, rode `wrapped review --format=both --scene=<n>` e abra cada PNG das duas orientações. Se afetar a gravação pública, atualize as mídias com `npm run demo:render` e valide com `npm run demo:site`, `npm run test:player` e `npm run test:exports`.
- Para mudanças na música, confira a trilha dos vídeos e do player offline. `npm run demo:render` também atualiza as amostras e as formas de onda em `assets/trilhas/`. Para regenerar só as amostras, rode `npm run demo:tracks`.
- Se mudar a identidade visual, use `npm run brand` com Inkscape para gerar o logo, o banner e a imagem social em PNG.
- Se o modelo 3D da insígnia mudar, rode `npm run badges` e confira a galeria na landing em tela pequena e grande.
- Para uma retrospectiva pessoal, siga a skill. Faça a análise, aplique o plano e crie o avatar e o badge em cada cliente antes de exportar. Mantenha dados pessoais fora dos evals.
