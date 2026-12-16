# Evals do roteiro

A suíte segue o [guia de evals da OpenAI](https://developers.openai.com/blog/eval-skills). Cada caso começa em uma pasta temporária com agregados fictícios e um tema definido. Os coletores ficam fora da rodada.

| Caso | Evidência esperada |
|---|---|
| `agenda` | O palco de maio dá sentido à abertura musical. A prévia preserva a trilha de samba-rock solicitada. O emblema de referência é um microfone. |
| `coincidencia` | O roteiro associa março a 34 contribuições e 8 novas conexões, sem inferir causa. O emblema mostra dois picos alinhados sobre uma tira de filme. |
| `parcial` | A virada identifica as 17 tarefas do Linear como um recorte. O emblema é um balão de quadrinhos. |

## Execução

- `npm run eval` roda a CLI real com planos e textos de referência. Confere a sequência de etapas nas instruções da skill, as evidências na prévia HTML, a trilha resolvida no roteiro e na transcrição, a classe, o tom e a variação entre perfis. Confere se o objeto 3D corresponde à classe e se o cartão final usa a arte do cliente, valida cores, badges e desenhos de 7×7 pixels e rejeita emblemas repetidos entre casos. Roda offline e dispensa credenciais.
- `npm run eval:live` usa o Codex CLI autenticado, consome tokens e pede ao modelo que escreva os roteiros e crie avatares, badges e emblemas próprios. O runner confere o JSONL de `codex exec --json`, incluindo comandos bem-sucedidos em ordem e tentativas de acessar coletores ou serviços. Para cada caso aprovado nessas verificações, uma segunda execução em modo de leitura aplica [uma rubrica estruturada](rubric.schema.json) aos dados, ao gancho, à virada, ao engajamento, à naturalidade do texto em português brasileiro e à relação do avatar com a história. Todos os itens precisam passar com evidência. Defina `EVAL_MODEL` para escolher o modelo.
- Use `npm run eval -- --case=agenda` ou `npm run eval:live -- --case=agenda` para investigar um caso. Rode a suíte completa para detectar aberturas e desfechos repetidos.

## Como interpretar

Cada execução imprime sua pasta em `.wrapped/evals/`. O arquivo `report.json` mostra o modo, as verificações e as falhas. Cada caso guarda os dados de entrada e o texto resolvido. No modo ao vivo, confira também `skill.jsonl`, `judge.txt` e os arquivos `.stderr`. Uma falha da CLI, inclusive de autenticação, retorna código diferente de zero.

A rodada offline mede regressões nos exemplos fixos. Ela verifica também se a skill exige a revisão de texto, se as legendas cortadas somem da prévia e se voltaram frases genéricas conhecidas. O critério `naturalidade` da rodada com modelo exige citar um trecho avaliado e procura vícios de escrita que uma lista de frases não detecta. A avaliação do comportamento do modelo e da qualidade editorial depende da rodada ao vivo. A leitura do JSONL identifica padrões de comandos e operações registradas. Mantenha o sandbox ativo e use apenas dados fictícios.
