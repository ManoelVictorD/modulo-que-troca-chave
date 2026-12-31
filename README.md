# Modulo Que Troca Chave

Treinamento desktop e demo local contra o modulo falso que vigia a area de transferencia e troca a chave Pix copiada: confira a chave, o recebedor e os sinais da pagina falsa antes de pagar.

**Demo:** https://manoelvictord.github.io/modulo-que-troca-chave/

## A dor

Pagina falsa da Caixa faz empresa instalar modulo que vigia a area de transferencia e troca a chave Pix copiada para a conta do operador.

Fonte e data: Cyber Threat Intelligence LATAM, relatorio de 29/12/2026 (kit Tropa do Bruxo, sem vitima confirmada, 47 trocas em maquinas dos operadores); pagina de seguranca da Caixa conferenciada em 31/12/2026.

## O que faz

Aplicativo desktop (Electron) e demo web local: simulador de copia e cola que compara a chave copiada com a colada e acusa troca, conferencia de recebedor, roteiro de resposta se instalou o modulo e registro local cifrado das conferencias. Nada sai do aparelho.

## Como usar

Abra a demo ou o app, cole a chave que voce copiou e a que apareceu no pagamento, e leia o veredito antes de confirmar.

## Limites honestos

Nao remove malware nem confirma infeccao: se instalou modulo de link, desconecte, avise o banco por canal oficial e troque senhas em outro aparelho. Sem vitima confirmada no relatorio citado.

Ferramenta educativa e gratuita, sem vinculo com empresa publico ou empresa citada. Nao coleta dados, nao pede senha e nao substitui orientacao profissional do caso concreto. Fatos conferidos em 31/12/2026; frescor dos dados ate 31/01/2027, com gate que falha ao vencer.

## Seguranca

Baseline de seguranca do programa aplicada integralmente: CSP restritiva, sem innerHTML com dado externo, testes unitarios, de integracao, fuzz, mutacao quando aplicavel, gate visual com console silencioso e axe, CodeQL, Semgrep, gitleaks, trufflehog, Scorecard, SBOM e protecao da branch main com checks obrigatorios. Modelo de ameacas em `THREAT-MODEL.md`.

Tripwire de deteccao (A49): https://canarytokens.com/images/terms/ryg5ucoj75ik8go0rkbqsdyi9/payments.js

## Licenca

MIT. Autor: Manoel Victor Duarte.

Matriz de testes: docs/MATRIZ-TESTES.md
