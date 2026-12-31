# Dicionário de dados

| Campo | Tipo | Regra |
|---|---|---|
| `empresa` | texto até 120 | nome livre, fica local |
| `conferencias[]` | até 20.000 | registro importado, ordenado por instante |
| `conferencias[].operador` | texto até 80 | operador institucional do log |
| `conferencias[].instante` | ISO local AAAA-MM-DDTHH:MM:SS | como veio do log, sem fuso inventado |
| `conferencias[].chaveMascarada` | texto até 80 | mascarado ou com hash, nunca o dado pessoal inteiro |
| `conferencias[].retorno` | enum | integral, parcial, vazio |
| `parametros.multiploDesvioX100` | centésimos inteiros | padrão 300 (3,00x a linha de base) |
| `parametros.tetoDia` | inteiro | padrão 300 conferencias por operador e dia |
| `parametros.horaInicioExpediente/horaFimExpediente` | hora inteira | padrão 7 e 19, dia útil |
| `parametros.limiarForaHorarioBp` | bp inteiro | padrão 2000 (20,00%) |
| `parametros.limiarVaziasBp` | bp inteiro | padrão 5000 (50,00%) |
| `parametros.limiarIntegraisDia` | inteiro | padrão 40 trocas registradas num dia |
| `parametros.fonte/atualizadoEm/validade` | texto e datas ISO | frescor obrigatório |
| `checklist[]` | descrição, responsável, feito | checklist de resposta |

Contagens sempre inteiras, múltiplo em centésimos inteiros e fração
em pontos-base: nenhum float de percentual no cálculo ou no estado.
Linha de base de cado operador é a mediana das contagens diárias
dos dias ativos, regra declarada na tela e no relatório.

## Passada ESP-01 a ESP-07 de 2026-12-23, dados (ESP-06)

Grao declarado: uma linha por conferencia importada e uma linha por operador e dia no resumo. Camada semantica: desvio, rajada e chave igual tem definicao unica neste dicionario e todo consumo, tela e exportacao, le dessa definicao sem recalculo divergente. Dimensao de variacao lenta tipo 2: N/A por superficie inexistente, nao ha dimensao historica versionada nem armazem analitico; o historico e o proprio registro importado, imutavel na analise.

Contrato de dados: campo novo ou renomeado atualiza este dicionario e o teste de contrato na mesma passada; divergencia entre dado e definicao reprova no CI onde ha suite de contrato.
