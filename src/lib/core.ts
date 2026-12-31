// Modulo Que Troca Chave: núcleo de análise puro (sem DOM, sem rede).
// Conferencia local contra o modulo que troca a chave Pix: importa o log, monta
// a linha de base por operador, aponta desvio de volume e de horário,
// separa conferencia com chave igual de chave trocada e gera o
// relatório de prova para o responsavel financeiro. Nada sai da máquina.
//
// Caso fonte: Cyber Threat Intelligence LATAM, relatorio de
// 29/12/2026. Pagina falsa da Caixa faz empresa instalar modulo que
// vigia a area de transferencia e troca a chave Pix copiada; 47
// trocas em maquinas dos operadores, 30.630 arquivos analisados e
// nenhuma vitima confirmada. O registro de conferencias da equipe
// (operador, chaveMascarada, resultado igual/divergente/trocada)
// monta a linha de base e aponta desvio. Chave deve vir mascarada.

export const LIMITES = {
  empresa: 120, operador: 80, chaveMascarada: 80, campo: 600,
  conferencias: 20_000, credenciais: 200, checklist: 40,
  csvLinhas: 20_000, csvBytes: 2_000_000, bp: 10_000,
} as const;

export const CASO_FONTE = {
  comunicadoEm: '2026-12-29',
  inicio: '2026-12-28',
  fim: '2026-12-29',
  pessoas: 0,
  identificadoresMin: 47,
  retornosIntegrais: 30630,
  fonte: 'Cyber Threat Intelligence LATAM, relatorio de 29/12/2026: pagina falsa da Caixa, modulo falso, 47 trocas de chave Pix em maquinas dos operadores, 30.630 arquivos analisados e nenhuma vitima confirmada',
} as const;

export type Retorno = 'integral' | 'parcial' | 'vazio';

export interface Conferencia {
  id: string;
  operador: string;
  /** Instante local no formato AAAA-MM-DDTHH:MM:SS, como veio do log. */
  instante: string;
  /** Chave mascarada mascarado ou com hash, nunca o dado pessoal inteiro. */
  chaveMascarada: string;
  retorno: Retorno;
}

export interface Parametros {
  /** Múltiplo da linha de base que marca desvio, em centésimos (300 = 3,00x). */
  multiploDesvioX100: number;
  tetoDia: number;
  horaInicioExpediente: number;
  horaFimExpediente: number;
  limiarForaHorarioBp: number;
  limiarVaziasBp: number;
  limiarIntegraisDia: number;
  fonte: string;
  atualizadoEm: string;
  validade: string;
}

export interface ItemChecklist {
  id: string; descricao: string; responsavel: string; feito: boolean;
}

export interface Estado {
  versao: 1;
  empresa: string;
  conferencias: Conferencia[];
  parametros: Parametros;
  checklist: ItemChecklist[];
}

function diaDe(instante: string): string {
  return instante.slice(0, 10);
}
function horaDe(instante: string): number {
  return Number(instante.slice(11, 13));
}
export function ehFimDeSemana(dia: string): boolean {
  const semana = new Date(`${dia}T00:00:00Z`).getUTCDay();
  return semana === 0 || semana === 6;
}
export function foraDoExpediente(c: Conferencia, p: Parametros): boolean {
  const hora = horaDe(c.instante);
  return ehFimDeSemana(diaDe(c.instante))
    || hora < p.horaInicioExpediente || hora >= p.horaFimExpediente;
}

export function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 1
    ? ordenados[meio]
    : Math.round((ordenados[meio - 1] + ordenados[meio]) / 2);
}

function fracaoBp(parte: number, total: number): number {
  return total === 0 ? 0 : Math.round((parte / total) * 10_000);
}

interface DiaOperador {
  dia: string; total: number; integrais: number; vazias: number;
}

export type Sinal = 'desvio-volume' | 'teto-dia' | 'fora-horario'
  | 'varredura-vazias' | 'retorno-integral-alto';
export type SituacaoOperador = 'normal' | 'atencao' | 'desvio-grave';

export interface ResultadoOperador {
  operador: string;
  total: number;
  integrais: number;
  parciais: number;
  vazias: number;
  integraisBp: number;
  vaziasBp: number;
  chavesDistintas: number;
  diasAtivos: number;
  primeiroDia: string;
  ultimoDia: string;
  porDia: DiaOperador[];
  linhaBase: number;
  picoDia: string;
  picoTotal: number;
  razaoPicoX100: number;
  foraHorario: number;
  foraHorarioBp: number;
  maiorDiaIntegrais: number;
  sinais: Sinal[];
  pontuacao: number;
  situacao: SituacaoOperador;
}

export interface Resultado {
  credenciais: ResultadoOperador[];
  totalConferencias: number;
  totalIntegrais: number;
  totalParciais: number;
  totalVazias: number;
  chavesDistintas: number;
  primeiroDia: string;
  ultimoDia: string;
  diasNoPeriodo: number;
  credenciaisComDesvio: number;
  porDia: DiaOperador[];
  porHora: number[];
}

export function analisarOperador(
  operador: string, conferencias: Conferencia[], p: Parametros,
): ResultadoOperador {
  const porDiaMap = new Map<string, DiaOperador>();
  let integrais = 0; let parciais = 0; let vazias = 0; let fora = 0;
  const chavesMascaradas = new Set<string>();
  for (const c of conferencias) {
    const dia = diaDe(c.instante);
    let registro = porDiaMap.get(dia);
    if (!registro) {
      registro = { dia, total: 0, integrais: 0, vazias: 0 };
      porDiaMap.set(dia, registro);
    }
    registro.total += 1;
    if (c.retorno === 'integral') { integrais += 1; registro.integrais += 1; }
    else if (c.retorno === 'parcial') parciais += 1;
    else { vazias += 1; registro.vazias += 1; }
    if (foraDoExpediente(c, p)) fora += 1;
    chavesMascaradas.add(c.chaveMascarada);
  }
  const porDia = [...porDiaMap.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  const linhaBase = mediana(porDia.map((d) => d.total));
  const pico = porDia.reduce(
    (maior, d) => (d.total > maior.total ? d : maior),
    { dia: '', total: 0, integrais: 0, vazias: 0 });
  const razaoPicoX100 = linhaBase > 0
    ? Math.round((pico.total / linhaBase) * 100)
    : pico.total * 100;
  const maiorDiaIntegrais = porDia.reduce((m, d) => Math.max(m, d.integrais), 0);
  const total = conferencias.length;
  const foraBp = fracaoBp(fora, total);
  const vaziasBp = fracaoBp(vazias, total);

  const sinais: Sinal[] = [];
  let pontuacao = 0;
  if (razaoPicoX100 >= p.multiploDesvioX100 && pico.total >= 20) {
    sinais.push('desvio-volume'); pontuacao += 35;
  } else if (razaoPicoX100 >= 150 && pico.total >= 20) {
    pontuacao += 15;
  }
  if (pico.total > p.tetoDia) { sinais.push('teto-dia'); pontuacao += 20; }
  if (foraBp >= p.limiarForaHorarioBp && fora >= 10) {
    sinais.push('fora-horario'); pontuacao += 20;
  } else if (foraBp >= 1_000 && fora >= 10) {
    pontuacao += 10;
  }
  if (vaziasBp >= p.limiarVaziasBp && total >= 50) {
    sinais.push('varredura-vazias'); pontuacao += 15;
  }
  if (maiorDiaIntegrais >= p.limiarIntegraisDia) {
    sinais.push('retorno-integral-alto'); pontuacao += 10;
  }
  pontuacao = Math.min(100, pontuacao);
  const situacao: SituacaoOperador = pontuacao >= 60
    ? 'desvio-grave' : pontuacao >= 25 ? 'atencao' : 'normal';

  return {
    operador, total, integrais, parciais, vazias,
    integraisBp: fracaoBp(integrais, total), vaziasBp,
    chavesDistintas: chavesMascaradas.size,
    diasAtivos: porDia.length,
    primeiroDia: porDia[0]?.dia ?? '', ultimoDia: porDia[porDia.length - 1]?.dia ?? '',
    porDia, linhaBase, picoDia: pico.dia, picoTotal: pico.total,
    razaoPicoX100, foraHorario: fora, foraHorarioBp: foraBp,
    maiorDiaIntegrais, sinais, pontuacao, situacao,
  };
}

export function analisar(estado: Estado): Resultado {
  const p = estado.parametros;
  const porOperador = new Map<string, Conferencia[]>();
  const porDiaMap = new Map<string, DiaOperador>();
  const porHora = Array.from({ length: 24 }, () => 0);
  const chavesMascaradas = new Set<string>();
  let integrais = 0; let parciais = 0; let vazias = 0;
  for (const c of estado.conferencias) {
    const lista = porOperador.get(c.operador) ?? [];
    lista.push(c);
    porOperador.set(c.operador, lista);
    const dia = diaDe(c.instante);
    let registro = porDiaMap.get(dia);
    if (!registro) {
      registro = { dia, total: 0, integrais: 0, vazias: 0 };
      porDiaMap.set(dia, registro);
    }
    registro.total += 1;
    if (c.retorno === 'integral') { integrais += 1; registro.integrais += 1; }
    else if (c.retorno === 'parcial') parciais += 1;
    else { vazias += 1; registro.vazias += 1; }
    porHora[horaDe(c.instante)] += 1;
    chavesMascaradas.add(c.chaveMascarada);
  }
  const credenciais = [...porOperador.entries()]
    .map(([nome, lista]) => analisarOperador(nome, lista, p))
    .sort((a, b) => b.pontuacao - a.pontuacao || b.total - a.total);
  const porDia = [...porDiaMap.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  const primeiroDia = porDia[0]?.dia ?? '';
  const ultimoDia = porDia[porDia.length - 1]?.dia ?? '';
  const diasNoPeriodo = primeiroDia && ultimoDia
    ? Math.round((Date.parse(`${ultimoDia}T00:00:00Z`)
      - Date.parse(`${primeiroDia}T00:00:00Z`)) / 86_400_000) + 1
    : 0;
  return {
    credenciais,
    totalConferencias: estado.conferencias.length,
    totalIntegrais: integrais, totalParciais: parciais, totalVazias: vazias,
    chavesDistintas: chavesMascaradas.size,
    primeiroDia, ultimoDia, diasNoPeriodo,
    credenciaisComDesvio: credenciais.filter((c) => c.situacao !== 'normal').length,
    porDia, porHora,
  };
}

export interface Cenario {
  nome: string; descricao: string; credenciaisSinalizadas: number;
}
export function cenarios(estado: Estado): Cenario[] {
  const p = estado.parametros;
  const contar = (parametros: Parametros) => analisar({ ...estado, parametros })
    .credenciais.filter((c) => c.situacao !== 'normal').length;
  return [
    { nome: 'Limiares atuais',
      descricao: `Desvio a partir de ${formatarX100(p.multiploDesvioX100)} a linha de base, teto de ${p.tetoDia} conferencias por dia`,
      credenciaisSinalizadas: contar(p) },
    { nome: 'Triagem sensível',
      descricao: 'Desvio a partir de 2,00x a linha de base: pega mais cedo, com mais falso positivo para revisar',
      credenciaisSinalizadas: contar({ ...p, multiploDesvioX100: 200 }) },
    { nome: 'Triagem conservadora',
      descricao: 'Desvio só a partir de 5,00x a linha de base e teto dobrado: menos ruído, detecção mais tardia',
      credenciaisSinalizadas: contar({
        ...p, multiploDesvioX100: 500, tetoDia: p.tetoDia * 2 }) },
  ];
}

export function parametrosVencidos(p: Parametros, hojeIso: string): boolean {
  return p.validade < hojeIso;
}

export function checklistPadrao(): ItemChecklist[] {
  const itens = [
    'Pagamento interrompido e chave divergente registrada com print e horario, sem confirmar o Pix',
    'Maquina desconectada da internet sem desligar, se o modulo falso foi instalado',
    'Banco avisado por canal oficial digitado pela empresa, com protocolo guardado',
    'Senhas trocadas em outro aparelho e sessoes revisadas',
    'Chaves Pix, limites e recebedores frequentes conferidos na conta da empresa',
    'Arquivo baixado preservado sem executar de novo, para analise',
    'Equipe treinada: modulo nao se instala por link e recebedor se confere antes de confirmar',
    'Relatorio de prova arquivado com periodo, metodo, limiares e responsaveis',
  ];
  return itens.map((descricao, i) => ({ id: `item-${i + 1}`, descricao, responsavel: '', feito: false }));
}

export function parametrosPadrao(): Parametros {
  return {
    multiploDesvioX100: 300,
    tetoDia: 300,
    horaInicioExpediente: 7,
    horaFimExpediente: 19,
    limiarForaHorarioBp: 2_000,
    limiarVaziasBp: 5_000,
    limiarIntegraisDia: 40,
    fonte: `Caso fonte: ${CASO_FONTE.fonte}. Limiares sao padroes de triagem declarados e editaveis, nao norma: calibre pela linha de base real de cado operador`,
    atualizadoEm: '2026-12-31',
    validade: '2027-01-31',
  };
}

function gerador(semente: number): () => number {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function instante(dia: string, hora: number, minuto: number, segundo: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dia}T${pad(hora)}:${pad(minuto)}:${pad(segundo)}`;
}

export function estadoExemplo(): Estado {
  const aleatorio = gerador(20_261_222);
  const conferencias: Conferencia[] = [];
  let sequencia = 0;
  const registrar = (
    operador: string, dia: string, horaMin: number, horaMax: number,
    quantidade: number, pesos: [number, number],
  ) => {
    for (let i = 0; i < quantidade; i += 1) {
      sequencia += 1;
      const hora = horaMin + Math.floor(aleatorio() * (horaMax - horaMin + 1));
      const sorteio = aleatorio();
      const retorno: Retorno = sorteio < pesos[0]
        ? 'integral' : sorteio < pesos[0] + pesos[1] ? 'parcial' : 'vazio';
      conferencias.push({
        id: `ex-${sequencia}`,
        operador,
        instante: instante(dia, hora,
          Math.floor(aleatorio() * 60), Math.floor(aleatorio() * 60)),
        chaveMascarada: `id-sintetico-${String(100_000 + Math.floor(aleatorio() * 899_999))}`,
        retorno,
      });
    }
  };
  // Período sintético de 03 a 28/08/2026, espelhando a janela do caso
  // fonte só como formato: nenhum dado é real.
  for (let diaNumero = 3; diaNumero <= 28; diaNumero += 1) {
    const dia = `2026-08-${String(diaNumero).padStart(2, '0')}`;
    const fimDeSemana = ehFimDeSemana(dia);
    if (!fimDeSemana) {
      registrar('atendimento-balcao', dia, 8, 17,
        18 + Math.floor(aleatorio() * 9), [0.7, 0.2]);
      if (diaNumero % 3 === 0) {
        registrar('auditoria-interna', dia, 9, 16,
          34 + Math.floor(aleatorio() * 12), [0.85, 0.1]);
      }
      if (diaNumero <= 18) {
        registrar('conferencia-lote-noturno', dia, 9, 17,
          10 + Math.floor(aleatorio() * 7), [0.6, 0.25]);
      }
    }
    if (diaNumero >= 19 && diaNumero <= 21) {
      registrar('conferencia-lote-noturno', dia, 0, 5, 150, [0.18, 0.12]);
      registrar('conferencia-lote-noturno', dia, 20, 23, 110, [0.18, 0.12]);
    }
    if (diaNumero === 22 || diaNumero === 23) {
      registrar('conferencia-lote-noturno', dia, 1, 6, 170, [0.15, 0.1]);
    }
  }
  conferencias.sort((a, b) => a.instante.localeCompare(b.instante));
  return {
    versao: 1,
    empresa: 'Empresa exemplo (dados sintéticos rotulados)',
    conferencias,
    parametros: parametrosPadrao(),
    checklist: checklistPadrao(),
  };
}

export function estadoVazio(): Estado {
  return {
    versao: 1, empresa: '', conferencias: [],
    parametros: parametrosPadrao(), checklist: checklistPadrao(),
  };
}

const RETORNOS: Record<string, Retorno> = {
  integral: 'integral', completo: 'integral', completa: 'integral',
  parcial: 'parcial',
  vazio: 'vazio', vazia: 'vazio', 'sem-retorno': 'vazio', nenhum: 'vazio',
};

function instanteValido(texto: string): string | null {
  const normalizado = texto.trim().replace(' ', 'T');
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(normalizado);
  if (!m) return null;
  const [, ano, mes, dia, hora, minuto, segundo] = m;
  const data = new Date(Date.UTC(
    Number(ano), Number(mes) - 1, Number(dia),
    Number(hora), Number(minuto), Number(segundo ?? '0')));
  if (data.getUTCFullYear() !== Number(ano)
    || data.getUTCMonth() !== Number(mes) - 1
    || data.getUTCDate() !== Number(dia)
    || data.getUTCHours() !== Number(hora)
    || data.getUTCMinutes() !== Number(minuto)) return null;
  return `${ano}-${mes}-${dia}T${hora}:${minuto}:${segundo ?? '00'}`;
}

export function importarCsv(
  texto: string,
): { conferencias: Conferencia[]; erros: string[] } {
  const erros: string[] = [];
  if (texto.length > LIMITES.csvBytes) {
    return { conferencias: [], erros: ['CSV acima do limite de tamanho aceito.'] };
  }
  const conferencias: Conferencia[] = [];
  const credenciais = new Set<string>();
  const vistas = new Set<string>();
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let processadas = 0;
  for (const [i, linha] of linhas.entries()) {
    if (i === 0 && /^operador\b/i.test(linha)) continue;
    processadas += 1;
    if (processadas > LIMITES.csvLinhas) {
      erros.push('Limite de linhas do CSV atingido.'); break;
    }
    const partes = linha.split(';').map((parte) => parte.trim());
    if (partes.length !== 4) {
      erros.push(`Linha ${i + 1}: formato esperado operador;data_hora;chaveMascarada;retorno.`);
      continue;
    }
    const [operador, dataHora, chaveMascarada, retornoTexto] = partes;
    const instanteNormalizado = instanteValido(dataHora);
    const retorno = RETORNOS[retornoTexto.toLowerCase()];
    if (!operador || operador.length > LIMITES.operador
      || !chaveMascarada || chaveMascarada.length > LIMITES.chaveMascarada
      || !instanteNormalizado || !retorno) {
      erros.push(`Linha ${i + 1}: operador, data_hora (AAAA-MM-DD HH:MM), chave mascarada ou retorno (integral, parcial, vazio) inválido.`);
      continue;
    }
    if (!credenciais.has(operador)) {
      if (credenciais.size >= LIMITES.credenciais) {
        erros.push(`Linha ${i + 1}: limite de ${LIMITES.credenciais} credenciais atingido.`);
        continue;
      }
      credenciais.add(operador);
    }
    const chave = `${operador}|${instanteNormalizado}|${chaveMascarada}|${retorno}`;
    if (vistas.has(chave)) {
      erros.push(`Linha ${i + 1}: conferencia repetida no log, ignorada para não inflar o volume.`);
      continue;
    }
    vistas.add(chave);
    conferencias.push({
      id: `csv-${conferencias.length + 1}`,
      operador, instante: instanteNormalizado, chaveMascarada, retorno,
    });
  }
  conferencias.sort((a, b) => a.instante.localeCompare(b.instante));
  return { conferencias, erros };
}

// Campo de texto no CSV exportado: separador e quebra de linha viram
// espaço e início com sinal de fórmula (=, +, -, @, tabulação) ganha
// apóstrofo, para a planilha de quem abre o relatório nunca executar
// texto vindo do registro importado (injeção de fórmula, pentest 22/12).
function campoCsvTexto(valor: string): string {
  const limpo = valor.replace(/[;\r\n]+/g, ' ');
  return /^[=+\-@\t]/.test(limpo) ? `'${limpo}` : limpo;
}

export function exportarCsv(estado: Estado): string {
  const r = analisar(estado);
  const linhas = ['operador;total;integrais;parciais;vazias;'
    + 'chavesMascaradas_distintos;linha_base_dia;pico_dia;pico_total;'
    + 'razao_pico;fora_expediente;pontuacao;situacao;sinais'];
  for (const c of r.credenciais) {
    linhas.push([
      campoCsvTexto(c.operador), String(c.total), String(c.integrais),
      String(c.parciais), String(c.vazias), String(c.chavesDistintas),
      String(c.linhaBase), c.picoDia, String(c.picoTotal),
      formatarX100(c.razaoPicoX100), String(c.foraHorario),
      String(c.pontuacao), c.situacao,
      c.sinais.map((s) => rotuloSinal(s)).join(' + '),
    ].join(';'));
  }
  return linhas.join('\n');
}

export function formatarNumero(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
export function formatarBp(bp: number): string {
  return `${(bp / 100).toFixed(2).replace('.', ',')}%`;
}
export function formatarX100(x100: number): string {
  return `${(x100 / 100).toFixed(2).replace('.', ',')}x`;
}
export function formatarDia(dia: string): string {
  if (!dia) return '(sem data)';
  const [ano, mes, diaMes] = dia.split('-');
  return `${diaMes}/${mes}/${ano}`;
}

const ROTULO_SITUACAO: Record<SituacaoOperador, string> = {
  normal: 'dentro do padrão',
  atencao: 'atenção, revisar',
  'desvio-grave': 'desvio grave, apurar já',
};
export function rotuloSituacao(s: SituacaoOperador): string {
  return ROTULO_SITUACAO[s];
}

const ROTULO_SINAL: Record<Sinal, string> = {
  'desvio-volume': 'volume acima da linha de base',
  'teto-dia': 'teto diário estourado',
  'fora-horario': 'conferencias fora do expediente',
  'varredura-vazias': 'maioria vazia, padrão de varredura',
  'retorno-integral-alto': 'muitas trocas registradas num dia',
};
export function rotuloSinal(s: Sinal): string {
  return ROTULO_SINAL[s];
}

export function relatorioTexto(estado: Estado, r: Resultado): string {
  const p = estado.parametros;
  const feitos = estado.checklist.filter((i) => i.feito).length;
  const linhas = [
    'MODULO QUE TROCA CHAVE - relatório de prova de conferencia de chaves Pix (exige conferencia do responsavel financeiro)',
    `Empresa: ${estado.empresa || '(sem nome)'} · período do log ${formatarDia(r.primeiroDia)} a ${formatarDia(r.ultimoDia)} (${r.diasNoPeriodo} dias) · ${formatarNumero(r.totalConferencias)} conferencias · ${r.credenciais.length} operador(is) · ${r.credenciaisComDesvio} com desvio`,
    `Retornos separados: ${formatarNumero(r.totalIntegrais)} integrais (dado cadastral entregue), ${formatarNumero(r.totalParciais)} parciais e ${formatarNumero(r.totalVazias)} vazios (chaveMascarada sem retorno, padrão de varredura). Chaves mascaradas distintas conferenciados: ${formatarNumero(r.chavesDistintas)}.`,
    `Método declarado: linha de base de cado operador é a mediana das contagens diárias dos dias ativos; desvio de volume a partir de ${formatarX100(p.multiploDesvioX100)} a linha de base; teto de ${p.tetoDia} conferencias por dia; expediente das ${p.horaInicioExpediente}h às ${p.horaFimExpediente}h em dia útil; sinal fora do expediente a partir de ${formatarBp(p.limiarForaHorarioBp)} das conferencias; varredura a partir de ${formatarBp(p.limiarVaziasBp)} de vazias; chave igual alto a partir de ${p.limiarIntegraisDia} num dia.`,
    `Parâmetros: ${p.fonte} · atualizados em ${p.atualizadoEm} · validade ${p.validade}`,
  ];
  for (const c of r.credenciais) {
    const sinais = c.sinais.length === 0
      ? 'sem sinal de desvio'
      : c.sinais.map((s) => rotuloSinal(s)).join('; ');
    linhas.push(
      `- ${c.operador}: ${rotuloSituacao(c.situacao)} (pontuação ${c.pontuacao}/100) · ${formatarNumero(c.total)} conferencias em ${c.diasAtivos} dia(s) ativo(s), linha de base de ${c.linhaBase}/dia, pico de ${formatarNumero(c.picoTotal)} em ${formatarDia(c.picoDia)} (${formatarX100(c.razaoPicoX100)} a linha de base) · ${formatarNumero(c.integrais)} integrais, ${formatarNumero(c.vazias)} vazias (${formatarBp(c.vaziasBp)}) · ${formatarNumero(c.foraHorario)} fora do expediente (${formatarBp(c.foraHorarioBp)}) · ${formatarNumero(c.chavesDistintas)} chavesMascaradas distintos · sinais: ${sinais}.`,
    );
  }
  linhas.push(`Checklist de resposta: ${feitos}/${estado.checklist.length} itens marcados.`);
  for (const item of estado.checklist) {
    linhas.push(`  [${item.feito ? 'x' : ' '}] ${item.descricao}${item.responsavel ? ` (responsável: ${item.responsavel})` : ''}`);
  }
  linhas.push('Nada foi transmitido: esta auditoria é local. Desvio é sinal para investigar com a área responsavel pelo operador, não prova de abuso sozinho; preserve o log bruto e registre a decisão do responsavel financeiro.');
  return linhas.join('\n');
}
