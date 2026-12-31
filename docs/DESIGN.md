# Design: Modulo Que Troca Chave

Identidade de mesa de tesouraria: grafite azulado, papel de extrato, selo vermelho de divergencia e tipografia mono nos valores. Diferente do modelo em paleta e composicao.

Dor: Pagina falsa da Caixa faz empresa instalar modulo que vigia a area de transferencia e troca a chave Pix copiada para a conta do operador.

Fonte e data: Cyber Threat Intelligence LATAM, relatorio de 29/12/2026 (kit Tropa do Bruxo, sem vitima confirmada, 47 trocas em maquinas dos operadores); pagina de seguranca da Caixa conferenciada em 31/12/2026.

Limites: Nao remove malware nem confirma infeccao: se instalou modulo de link, desconecte, avise o banco por canal oficial e troque senhas em outro aparelho. Sem vitima confirmada no relatorio citado.

## Jornada da tarefa principal
Blueprint de serviço, Percurso cognitivo, Divulgação progressiva e tree testing como praticas de UX da jornada. Estados vazio, erro, carregando e sucesso, foco visivel e movimento reduzido.


## Arsenal aplicado (referencia, decisao, evidencia)

- Referencia estudada: ActivityWatch/activitywatch (A103/A109). Decisao sustentada: desktop local que registra atividade sem enviar dado. Evidencia no produto: auditoria local de conferencias e relatorio de prova.
- Referencia estudada: heroui-inc/heroui-native (A92/A101). Decisao sustentada: interface desktop acessivel. Evidencia no produto: secao de comparacao de chave com veredito textual.
