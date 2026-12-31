import { describe, expect, it } from 'vitest';
import {
  CASO_FONTE, analisar, analisarOperador, cenarios, checklistPadrao,
  ehFimDeSemana, estadoExemplo, estadoVazio, exportarCsv, foraDoExpediente,
  formatarBp, formatarDia, formatarNumero, formatarX100, importarCsv,
  mediana, parametrosPadrao, parametrosVencidos, relatorioTexto,
  rotuloSinal, rotuloSituacao, type Conferencia,
} from '../core';
import { estadoSchema, importarJSON } from '../validate';

function conferencia(
  operador: string, dia: string, hora: number,
  retorno: Conferencia['retorno'], indice: number,
): Conferencia {
  return {
    id: `t-${operador}-${indice}`,
    operador,
    instante: `${dia}T${String(hora).padStart(2, '0')}:00:00`,
    chaveMascarada: `id-${indice}`,
    retorno,
  };
}

describe('caso fonte e método declarado', () => {
  it('números do caso fonte com fonte e data, sem invenção', () => {
    expect(CASO_FONTE.pessoas).toBe(0);
    expect(CASO_FONTE.identificadoresMin).toBe(47);
    expect(CASO_FONTE.retornosIntegrais).toBe(30630);
    expect(CASO_FONTE.inicio).toBe('2026-12-28');
    expect(CASO_FONTE.fim).toBe('2026-12-29');
    expect(CASO_FONTE.comunicadoEm).toBe('2026-12-29');
    expect(CASO_FONTE.fonte).toContain('Cyber Threat Intelligence LATAM');
    expect(CASO_FONTE.fonte).toContain('29/12/2026');
  });
  it('mediana é a linha de base, ímpar e par', () => {
    expect(mediana([])).toBe(0);
    expect(mediana([10, 12, 260])).toBe(12);
    expect(mediana([10, 20, 30, 40])).toBe(25);
  });
  it('fim de semana e fora do expediente', () => {
    const p = parametrosPadrao();
    expect(ehFimDeSemana('2026-08-22')).toBe(true); // sábado
    expect(ehFimDeSemana('2026-08-24')).toBe(false); // segunda
    expect(foraDoExpediente(conferencia('a', '2026-08-24', 10, 'integral', 1), p)).toBe(false);
    expect(foraDoExpediente(conferencia('a', '2026-08-24', 3, 'integral', 2), p)).toBe(true);
    expect(foraDoExpediente(conferencia('a', '2026-08-22', 10, 'integral', 3), p)).toBe(true);
    expect(foraDoExpediente(conferencia('a', '2026-08-24', 19, 'integral', 4), p)).toBe(true);
  });
});

describe('exemplo sintético rotulado', () => {
  it('operador da rajada é desvio grave, as outras ficam no padrão', () => {
    const estado = estadoExemplo();
    expect(estado.empresa).toContain('sintéticos');
    const r = analisar(estado);
    expect(r.credenciais).toHaveLength(3);
    const rajada = r.credenciais[0];
    expect(rajada.operador).toBe('conferencia-lote-noturno');
    expect(rajada.situacao).toBe('desvio-grave');
    expect(rajada.sinais).toContain('desvio-volume');
    expect(rajada.sinais).toContain('fora-horario');
    expect(rajada.sinais).toContain('varredura-vazias');
    expect(rajada.razaoPicoX100).toBeGreaterThanOrEqual(300);
    expect(rajada.vazias).toBeGreaterThan(rajada.integrais);
    const balcao = r.credenciais.find((c) => c.operador === 'atendimento-balcao');
    expect(balcao?.situacao).toBe('normal');
    expect(balcao?.foraHorario).toBe(0);
    expect(r.credenciaisComDesvio).toBe(1);
    expect(r.totalIntegrais + r.totalParciais + r.totalVazias).toBe(r.totalConferencias);
    expect(r.primeiroDia).toBe('2026-08-03');
    expect(r.ultimoDia).toBe('2026-08-28');
    expect(r.diasNoPeriodo).toBe(26);
    expect(r.porHora).toHaveLength(24);
    expect(r.porHora.reduce((s, n) => s + n, 0)).toBe(r.totalConferencias);
  });
  it('exemplo é determinístico: mesma semente, mesmo log', () => {
    expect(estadoExemplo().conferencias).toEqual(estadoExemplo().conferencias);
  });
  it('cenários de triagem contam sinalizadas por limiar', () => {
    const lista = cenarios(estadoExemplo());
    expect(lista).toHaveLength(3);
    expect(lista[0].credenciaisSinalizadas).toBe(1);
    expect(lista[1].credenciaisSinalizadas).toBeGreaterThanOrEqual(1);
    expect(lista[2].credenciaisSinalizadas).toBeGreaterThanOrEqual(1);
  });
  it('estado vazio analisa sem quebrar', () => {
    const r = analisar(estadoVazio());
    expect(r.totalConferencias).toBe(0);
    expect(r.credenciais).toEqual([]);
    expect(r.diasNoPeriodo).toBe(0);
    expect(relatorioTexto(estadoVazio(), r)).toContain('MODULO QUE TROCA CHAVE');
  });
});

describe('sinais isolados', () => {
  it('teto diário e chave igual alto sem desvio de volume', () => {
    const p = { ...parametrosPadrao(), tetoDia: 50, limiarIntegraisDia: 40 };
    const conferencias = Array.from({ length: 60 }, (_, i) =>
      conferencia('lote', '2026-08-24', 10, 'integral', i));
    const r = analisarOperador('lote', conferencias, p);
    expect(r.sinais).toContain('teto-dia');
    expect(r.sinais).toContain('retorno-integral-alto');
    expect(r.maiorDiaIntegrais).toBe(60);
    expect(r.chavesDistintas).toBe(60);
  });
  it('operador estável não pontua', () => {
    const p = parametrosPadrao();
    const conferencias: Conferencia[] = [];
    for (const dia of ['2026-08-24', '2026-08-25', '2026-08-26']) {
      for (let i = 0; i < 20; i += 1) {
        conferencias.push(conferencia('balcao', dia, 10, i < 15 ? 'integral' : 'parcial', conferencias.length));
      }
    }
    const r = analisarOperador('balcao', conferencias, p);
    expect(r.linhaBase).toBe(20);
    expect(r.razaoPicoX100).toBe(100);
    expect(r.pontuacao).toBe(0);
    expect(r.situacao).toBe('normal');
    expect(rotuloSituacao(r.situacao)).toBe('dentro do padrão');
  });
  it('rótulos de sinal em pt-BR', () => {
    expect(rotuloSinal('desvio-volume')).toContain('linha de base');
    expect(rotuloSinal('varredura-vazias')).toContain('varredura');
  });
});

describe('CSV defensivo', () => {
  it('importa formato válido com aliases de retorno', () => {
    const { conferencias, erros } = importarCsv([
      'operador;data_hora;chaveMascarada;retorno',
      'balcao;2026-08-03 09:14;id-1;integral',
      'balcao;2026-08-03T09:15:30;id-2;sem-retorno',
      'balcao;2026-08-03 09:16;id-3;parcial',
    ].join('\n'));
    expect(erros).toEqual([]);
    expect(conferencias).toHaveLength(3);
    expect(conferencias[1].retorno).toBe('vazio');
    expect(conferencias[1].instante).toBe('2026-08-03T09:15:30');
  });
  it('recusa data fora do calendário, retorno desconhecido e formato errado', () => {
    const { conferencias, erros } = importarCsv([
      'balcao;2026-02-30 09:14;id-1;integral',
      'balcao;2026-08-03 09:14;id-2;desconhecido',
      'linha;quebrada',
      ';2026-08-03 09:14;id-4;integral',
    ].join('\n'));
    expect(conferencias).toEqual([]);
    expect(erros).toHaveLength(4);
  });
  it('conferencia repetida é ignorada para não inflar o volume', () => {
    const linha = 'balcao;2026-08-03 09:14;id-1;integral';
    const { conferencias, erros } = importarCsv(`${linha}\n${linha}`);
    expect(conferencias).toHaveLength(1);
    expect(erros[0]).toContain('repetida');
  });
  it('teto de tamanho do CSV', () => {
    const { conferencias, erros } = importarCsv('x'.repeat(2_000_001));
    expect(conferencias).toEqual([]);
    expect(erros[0]).toContain('limite de tamanho');
  });
  it('exporta resumo por operador', () => {
    const csv = exportarCsv(estadoExemplo());
    expect(csv.split('\n')[0]).toContain('operador;total;integrais');
    expect(csv).toContain('conferencia-lote-noturno');
    expect(csv).toContain('desvio-grave');
  });
});

describe('parâmetros, checklist, relatório e formato', () => {
  it('frescor: validade futura passa, passada vence', () => {
    const p = parametrosPadrao();
    expect(parametrosVencidos(p, '2026-12-22')).toBe(false);
    expect(parametrosVencidos(p, '2027-03-01')).toBe(true);
    expect(p.fonte).toContain('nenhuma vitima confirmada');
    expect(p.fonte).toContain('47 trocas de chave Pix');
  });
  it('checklist de resposta com 8 itens', () => {
    const lista = checklistPadrao();
    expect(lista).toHaveLength(8);
    expect(lista[0].descricao).toContain('Pagamento interrompido');
    expect(lista.every((i) => !i.feito)).toBe(true);
  });
  it('relatório de prova separa integral de vazio e nomeia o método', () => {
    const estado = estadoExemplo();
    const texto = relatorioTexto(estado, analisar(estado));
    expect(texto).toContain('relatório de prova');
    expect(texto).toContain('Retornos separados');
    expect(texto).toContain('conferencia-lote-noturno');
    expect(texto).toContain('Nada foi transmitido');
    expect(texto).not.toContain('\u2014');
  });
  it('formatos pt-BR', () => {
    expect(formatarNumero(12_000)).toBe('12.000');
    expect(formatarBp(2_000)).toBe('20,00%');
    expect(formatarX100(325)).toBe('3,25x');
    expect(formatarDia('2026-08-03')).toBe('03/08/2026');
    expect(formatarDia('')).toBe('(sem data)');
  });
  it('schema Zod aceita o exemplo e recusa estado hostil', () => {
    expect(estadoSchema.safeParse(estadoExemplo()).success).toBe(true);
    expect(importarJSON(JSON.stringify(estadoExemplo()))).not.toBeNull();
    expect(importarJSON('{"versao":9}')).toBeNull();
    expect(importarJSON('lixo')).toBeNull();
    const hostil = estadoExemplo();
    hostil.conferencias[0].retorno = 'total' as never;
    expect(estadoSchema.safeParse(hostil).success).toBe(false);
  });
});
