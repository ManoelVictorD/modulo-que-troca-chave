// chave.ts: comparacao local da chave Pix copiada com a colada.
// O modulo falso vigia a area de transferencia e troca a chave entre
// copiar e colar (CTI LATAM, 29/12/2026). Comparar caractere a
// caractere, com normalizacao declarada, acusa a troca antes do Pix.
export function normalizarChave(v: string): string {
  return v.trim().toLowerCase().replace(/[\s.-]/g, '');
}
export type VereditoChave = 'igual' | 'trocada' | 'incompleta';
export interface ResultadoChave { veredito: VereditoChave; titulo: string; detalhe: string; posicaoDivergencia: number | null; }
export function compararChave(copiada: string, colada: string): ResultadoChave {
  const a = normalizarChave(copiada ?? ''); const b = normalizarChave(colada ?? '');
  if (!a || !b) return { veredito: 'incompleta', titulo: 'Cole as duas chaves para comparar', detalhe: 'Copie a chave do fornecedor, cole no primeiro campo, depois cole o que apareceu na tela de pagamento no segundo campo.', posicaoDivergencia: null };
  if (a === b) return { veredito: 'igual', titulo: 'Chaves iguais: confira tambem o nome do recebedor', detalhe: 'A chave colada e a mesma que voce copiou. Antes de confirmar, confira se o nome de quem recebe e o do fornecedor esperado.', posicaoDivergencia: null };
  let pos = 0; while (pos < Math.min(a.length, b.length) && a[pos] === b[pos]) pos++;
  return { veredito: 'trocada', titulo: 'CHAVE TROCADA: nao pague', detalhe: `A chave colada diverge da copiada a partir da posicao ${pos + 1}. Isso e o sinal do modulo que vigia a area de transferencia: feche o pagamento, desconecte a maquina e avise o banco por canal oficial.`, posicaoDivergencia: pos };
}
export const SINAIS_PAGINA_FALSA = [
  'Pagina pede instalar modulo de seguranca ou chat por link recebido',
  'Conferencia do computador sempre diz que falta o mesmo modulo',
  'Botao de concordar e de ajuda baixam o mesmo arquivo ZIP',
  'Pedido para desativar antivirus ou restaurar arquivo bloqueado',
  'Nome do recebedor do Pix diferente do fornecedor esperado',
] as const;
export const ROTEIRO_RESPOSTA = [
  'Nao instale modulo que chega por link, mensagem ou ligacao; encerre e procure o banco por canal oficial digitado por voce',
  'Se instalou, desconecte da internet sem desligar a maquina e avise o banco',
  'Troque senhas em outro aparelho e revise chaves Pix e limites da conta',
  'Guarde prints, o arquivo baixado sem executar de novo e o horario de cada passo',
] as const;
