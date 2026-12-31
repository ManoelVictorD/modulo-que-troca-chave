import { describe, expect, it } from 'vitest';
import { compararChave, normalizarChave, SINAIS_PAGINA_FALSA, ROTEIRO_RESPOSTA } from '../chave';
describe('compararChave', () => {
  it('igual com normalizacao', () => { expect(compararChave('Fornecedor@Empresa.com.br', ' fornecedor@empresa.com.br ').veredito).toBe('igual'); });
  it('trocada acusa posicao', () => { const r = compararChave('fornecedor@empresa.com.br', 'operador@outra-conta.com'); expect(r.veredito).toBe('trocada'); expect(r.titulo).toContain('CHAVE TROCADA'); expect(r.posicaoDivergencia).not.toBeNull(); });
  it('incompleta', () => { expect(compararChave('', 'x').veredito).toBe('incompleta'); expect(normalizarChave(' 11.222-333 ')).toBe('11222333'); });
  it('sinais e roteiro', () => { expect(SINAIS_PAGINA_FALSA.length).toBe(5); expect(ROTEIRO_RESPOSTA[0]).toContain('Nao instale'); });
});
