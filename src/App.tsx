import { useEffect, useMemo, useState } from 'react';
import {
  CASO_FONTE, analisar, cenarios, estadoExemplo, estadoVazio, exportarCsv,
  formatarBp, formatarDia, formatarNumero, formatarX100, importarCsv,
  parametrosVencidos, relatorioTexto, rotuloSinal, rotuloSituacao,
  type Estado,
} from './lib/core';
import { importarJSON, migrarEstado } from './lib/validate';
import { compararChave, SINAIS_PAGINA_FALSA, ROTEIRO_RESPOSTA } from './lib/chave';
import { cifrarTexto, decifrarTexto, ehCifrado } from './lib/cofre';

declare global {
  interface Window {
    conferenciaSemRastro?: {
      carregarEstado: () => Promise<unknown>;
      salvarEstado: (estado: unknown) => Promise<boolean>;
      infoApp: () => Promise<{ version: string; platform: string }>;
    };
  }
}

const CHAVE_LOCAL = 'modulo-que-troca-chave-estado-v1';
const hojeIso = () => new Date().toISOString().slice(0, 10);
function ComparadorChave() {
  const [copiada, setCopiada] = useState('');
  const [colada, setColada] = useState('');
  const r = compararChave(copiada, colada);
  return (
    <section className="cartao" aria-labelledby="titulo-comparador">
      <h2 id="titulo-comparador">Compare a chave antes de pagar</h2>
      <div className="campo"><label htmlFor="chave-copiada">Chave que voce copiou do fornecedor</label>
      <input id="chave-copiada" value={copiada} onChange={(e) => setCopiada(e.target.value)} autoComplete="off" /></div>
      <div className="campo"><label htmlFor="chave-colada">Chave que apareceu na tela de pagamento</label>
      <input id="chave-colada" value={colada} onChange={(e) => setColada(e.target.value)} autoComplete="off" /></div>
      <p role="status"><strong>{r.titulo}</strong> {r.detalhe}</p>
      <h3>Sinais da pagina falsa</h3>
      <ul>{SINAIS_PAGINA_FALSA.map((s) => <li key={s}>{s}</li>)}</ul>
      <h3>Se instalou o modulo</h3>
      <ol>{ROTEIRO_RESPOSTA.map((s) => <li key={s}>{s}</li>)}</ol>
    </section>
  );
}

function CampoInteiro(props: {
  rotulo: string; valor: number; minimo: number; maximo: number;
  aoMudar: (valor: number) => void; id: string; ajuda?: string;
}) {
  const [texto, setTexto] = useState(String(props.valor));
  const [invalido, setInvalido] = useState(false);
  const idAjuda = `${props.id}-ajuda`;
  return (
    <div className="campo">
      <label htmlFor={props.id}>{props.rotulo}</label>
      <input id={props.id} inputMode="numeric" value={texto}
        aria-invalid={invalido}
        aria-describedby={invalido || props.ajuda ? idAjuda : undefined}
        onChange={(e) => { setTexto(e.target.value); setInvalido(false); }}
        onBlur={() => {
          const v = Number(texto);
          if (Number.isInteger(v) && v >= props.minimo && v <= props.maximo) {
            setInvalido(false);
            props.aoMudar(v);
          } else {
            // WCAG 3.3.3: sugestao de correcao conhecida junto do campo,
            // sem reverter o texto em silencio.
            setInvalido(true);
          }
        }} />
      {invalido || props.ajuda ? (
        <small id={idAjuda}>
          {invalido
            ? `Valor inválido: informe um número inteiro de ${props.minimo} a ${props.maximo}, por exemplo ${props.valor}. O valor anterior continua valendo.`
            : props.ajuda}
        </small>
      ) : null}
    </div>
  );
}

function EsqueletoCarregando() {
  return (
    <>
      <div className="esqueleto esqueleto-aviso" aria-hidden="true" />
      <p className="carregando" role="status" aria-label="Carregando a auditoria salva">
        Carregando a auditoria salva…
      </p>
      <div className="grade" aria-hidden="true">
        {[0, 1].map((cartao) => (
          <section key={cartao} className={`cartao esqueleto-cartao esqueleto-cartao-${cartao}`}>
            <div className="esqueleto esqueleto-titulo" />
            {Array.from({ length: 7 }, (_, linha) => (
              <div key={linha} className={`esqueleto esqueleto-linha${linha % 3 === 2 ? ' curta' : ''}`} />
            ))}
          </section>
        ))}
      </div>
    </>
  );
}

export default function App() {
  const [estado, setEstado] = useState<Estado>(() => estadoExemplo());
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [csv, setCsv] = useState(
    'operador;data_hora;chaveMascarada;retorno\n'
    + 'atendimento-balcao;2026-08-03 09:14;id-mascarado-001;integral');
  const [jsonTexto, setJsonTexto] = useState('');
  const [mostrarRelatorio, setMostrarRelatorio] = useState(false);
  const [carregado, setCarregado] = useState(false);
  const [credSelecionada, setCredSelecionada] = useState('');
  const [diaSelecionado, setDiaSelecionado] = useState('');

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        if (window.conferenciaSemRastro) {
          const bruto = await window.conferenciaSemRastro.carregarEstado();
          const migrado = migrarEstado(bruto);
          if (vivo && migrado) setEstado(migrado);
        } else {
          const bruto = window.localStorage.getItem(CHAVE_LOCAL);
          const claro = bruto && ehCifrado(bruto)
            ? await decifrarTexto(bruto, 'cofre-modulo-que-troca-chave') : bruto;
          if (claro) {
            const migrado = migrarEstado(JSON.parse(claro));
            if (vivo && migrado) setEstado(migrado);
          }
        }
      } catch { /* estado ilegível: mantém o exemplo rotulado */ }
      if (vivo) setCarregado(true);
    })();
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!carregado) return;
    const t = setTimeout(() => {
      if (window.conferenciaSemRastro) void window.conferenciaSemRastro.salvarEstado(estado);
      else {
        void cifrarTexto(JSON.stringify(estado), 'cofre-modulo-que-troca-chave').then((cifrado) => {
          try { window.localStorage.setItem(CHAVE_LOCAL, cifrado); } catch { /* sem espaço */ }
        });
      }
    }, 400);
    return () => clearTimeout(t);
  }, [estado, carregado]);

  const resultado = useMemo(() => analisar(estado), [estado]);
  const listaCenarios = useMemo(() => cenarios(estado), [estado]);
  const vencido = parametrosVencidos(estado.parametros, hojeIso());
  const feitos = estado.checklist.filter((i) => i.feito).length;
  const p = estado.parametros;
  const detalhe = resultado.credenciais.find((c) => c.operador === credSelecionada)
    ?? resultado.credenciais[0];
  const maiorDia = Math.max(...resultado.porDia.map((d) => d.total), 1);
  const maiorHora = Math.max(...resultado.porHora, 1);
  const diaDetalhe = resultado.porDia.find((d) => d.dia === diaSelecionado)
    ?? resultado.porDia.reduce(
      (maior, d) => (d.total > (maior?.total ?? 0) ? d : maior),
      resultado.porDia[0]);

  const mudarParam = (campo: keyof Estado['parametros'], valor: number | string) =>
    setEstado((e) => ({ ...e, parametros: { ...e.parametros, [campo]: valor } }));

  const importarCsvAgora = () => {
    const { conferencias, erros } = importarCsv(csv);
    if (conferencias.length === 0) {
      setErro(erros.join(' ') || 'Nenhuma linha válida no CSV.'); setMensagem(''); return;
    }
    setEstado((e) => ({ ...e, conferencias }));
    setCredSelecionada(''); setDiaSelecionado('');
    setErro(erros.join(' '));
    setMensagem(`Log importado: ${formatarNumero(conferencias.length)} conferencias auditadas nesta máquina.`);
  };

  const baixar = (nome: string, conteudo: string, tipo: string) => {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome; a.click();
    URL.revokeObjectURL(url);
  };

  const importarJsonAgora = () => {
    const parsed = importarJSON(jsonTexto);
    if (!parsed) { setErro('JSON inválido ou fora do formato esperado. Nada foi alterado.'); return; }
    setEstado(parsed); setCredSelecionada(''); setErro('');
    setMensagem('Estado importado do JSON.');
  };

  return (
    <main className="pagina" aria-busy={!carregado}>
      <header className="cabecalho">
        <div className="cabecalho-texto">
          <p className="kicker">Conferencia local contra o modulo que troca a chave Pix</p>
          <h1>Modulo Que <span className="destaque">Troca Chave</span></h1>
          <p>
            O modulo falso vigia a area de transferencia e troca a chave Pix
            copiada antes do pagamento. Compare a chave copiada com a colada,
            confira o recebedor e registre as conferencias por operador para
            enxergar desvio de volume e de horario. Tudo local: nenhum dado
            sai desta maquina.
          </p>
        </div>
        <div className="caso" role="note">
          <span className="rotulo">Caso que motivou a ferramenta</span>
          <strong>{CASO_FONTE.identificadoresMin} trocas registradas · {formatarNumero(CASO_FONTE.retornosIntegrais)} arquivos analisados · {CASO_FONTE.pessoas} vitimas confirmadas</strong>
          <span>
            Arquivos copiados em 28 e 29/12/2026 de servidor aberto dos operadores, relatorio de 29/12/2026. Fonte: {CASO_FONTE.fonte}.
          </span>
        </div>
      </header>
      {!carregado ? <EsqueletoCarregando /> : (<>
      <div className={vencido ? 'aviso vencido' : 'aviso'} role="note">
        Triagem com método declarado e limiares editáveis: desvio é sinal
        para investigar com a área responsavel pelo operador, não prova de abuso
        sozinho, e não substitui a avaliação do responsavel financeiro. A chave mascarada deve vir
        mascarada ou com hash. Fonte: {p.fonte} · atualizados em {p.atualizadoEm} ·
        validade {p.validade}
        {vencido ? ' · PARÂMETROS VENCIDOS: atualize antes de auditar.' : '.'}
      </div>
      <ComparadorChave />
      {mensagem ? <p className="sucesso" role="status">{mensagem}</p> : null}
      {erro ? <p className="erro" role="alert">{erro}</p> : null}
      {resultado.totalConferencias === 0 ? (
        <section className="cartao" aria-labelledby="titulo-vazio">
          <h2 id="titulo-vazio">Nenhum registro importado ainda</h2>
          <p className="vazio" role="status">
            A auditoria fica vazia até você importar o CSV do log de
            conferencias ou carregar o exemplo sintético rotulado. Nenhuma
            conferencia é inventada aqui.
          </p>
        </section>
      ) : (
      <section className="trilha" aria-labelledby="titulo-trilha">
        <div className="trilha-cabecalho">
          <h2 id="titulo-trilha">Trilha do período</h2>
          <p>
            {formatarDia(resultado.primeiroDia)} a {formatarDia(resultado.ultimoDia)} ·{' '}
            {formatarNumero(resultado.totalConferencias)} conferencias ·{' '}
            {formatarNumero(resultado.totalIntegrais)} trocas registradas ·{' '}
            {formatarNumero(resultado.totalVazias)} vazios ·{' '}
            {formatarNumero(resultado.chavesDistintas)} chavesMascaradas distintos
          </p>
        </div>
        <div className="trilha-dias" role="group" aria-label="Escolher o dia para detalhar">
          {resultado.porDia.map((d) => (
            <button key={d.dia} type="button"
              className={`dia-barra${diaDetalhe?.dia === d.dia ? ' selecionado' : ''}`}
              aria-pressed={diaDetalhe?.dia === d.dia}
              aria-label={`${formatarDia(d.dia)}: ${formatarNumero(d.total)} conferencias, ${formatarNumero(d.integrais)} integrais, ${formatarNumero(d.vazias)} vazias`}
              onClick={() => setDiaSelecionado(d.dia)}>
              <span className="dia-coluna" aria-hidden="true">
                <span className="dia-preenchimento"
                  style={{ height: `${Math.max(4, (d.total / maiorDia) * 100)}%` }} />
              </span>
              <span className="dia-rotulo">{d.dia.slice(8, 10)}/{d.dia.slice(5, 7)}</span>
            </button>
          ))}
        </div>
        {diaDetalhe ? (
          <p className="trilha-legenda">
            Dia em foco: <strong>{formatarDia(diaDetalhe.dia)}</strong> com{' '}
            {formatarNumero(diaDetalhe.total)} conferencias,{' '}
            {formatarNumero(diaDetalhe.integrais)} trocas registradas e{' '}
            {formatarNumero(diaDetalhe.vazias)} vazios. Toque em outra barra
            para trocar o dia.
          </p>
        ) : null}
        <div className="horas" aria-label="Conferencias por hora do dia">
          {resultado.porHora.map((quantidade, hora) => (
            <div className="hora" key={hora}
              title={`${hora}h: ${formatarNumero(quantidade)} conferencias`}>
              <span className="hora-coluna" aria-hidden="true">
                <span className={`hora-preenchimento${hora < p.horaInicioExpediente || hora >= p.horaFimExpediente ? ' fora' : ''}`}
                  style={{ height: `${Math.max(3, (quantidade / maiorHora) * 100)}%` }} />
              </span>
              <span className="hora-rotulo">{hora}h</span>
            </div>
          ))}
        </div>
        <p className="trilha-legenda">
          Barras em coral são horas fora do expediente declarado
          ({p.horaInicioExpediente}h às {p.horaFimExpediente}h em dia útil):
          madrugada e fim de semana são onde a varredura se esconde.
        </p>
      </section>
      )}
      <div className="grade">
        <section className="cartao" aria-labelledby="titulo-credenciais">
          <h2 id="titulo-credenciais">Operadores sob conferencia</h2>
          <div className={`veredito ${resultado.credenciaisComDesvio === 0 ? 'positivo' : 'negativo'}`}>
            <span className="rotulo">Veredito do log</span>
            <p className="grande">
              {resultado.totalConferencias === 0
                ? 'Sem log para auditar'
                : resultado.credenciaisComDesvio === 0
                  ? 'Nenhuma operador fora do padrão'
                  : `${resultado.credenciaisComDesvio} operador(is) com desvio`}
            </p>
            <p>
              Linha de base pela mediana diária de cado operador, desvio a
              partir de {formatarX100(p.multiploDesvioX100)} e teto de {p.tetoDia}{' '}
              conferencias por dia.
            </p>
          </div>
          <div className="campo">
            <label htmlFor="empresa">Empresa</label>
            <input id="empresa" value={estado.empresa} maxLength={120}
              onChange={(e) => setEstado((s) => ({ ...s, empresa: e.target.value }))} />
          </div>
          {resultado.credenciais.map((c) => (
            <article key={c.operador} className={`operador ${c.situacao}`}>
              <h3>{c.operador} · {rotuloSituacao(c.situacao)}</h3>
              <p className="resumo-operador">
                {formatarNumero(c.total)} conferencias em {c.diasAtivos} dia(s) ativo(s),
                linha de base de {c.linhaBase}/dia, pico de {formatarNumero(c.picoTotal)} em{' '}
                {formatarDia(c.picoDia)} ({formatarX100(c.razaoPicoX100)} a linha de base).
                Retorno integral {formatarNumero(c.integrais)}, vazio {formatarNumero(c.vazias)}{' '}
                ({formatarBp(c.vaziasBp)}), fora do expediente {formatarNumero(c.foraHorario)}{' '}
                ({formatarBp(c.foraHorarioBp)}). Pontuação {c.pontuacao}/100.
              </p>
              {c.sinais.length > 0 ? (
                <ul className="sinais">
                  {c.sinais.map((s) => <li key={s}>{rotuloSinal(s)}</li>)}
                </ul>
              ) : <p className="sem-sinal">Sem sinal de desvio nos limiares atuais.</p>}
              <button type="button" className="secundario"
                aria-pressed={detalhe?.operador === c.operador}
                onClick={() => setCredSelecionada(c.operador)}>
                Detalhar {c.operador}
              </button>
            </article>
          ))}
          <h3>Cenários de triagem</h3>
          <table>
            <thead><tr><th>Cenário</th><th className="numero">Sinalizadas</th></tr></thead>
            <tbody>
              {listaCenarios.map((c) => (
                <tr key={c.nome}>
                  <td><strong>{c.nome}</strong><br /><small>{c.descricao}</small></td>
                  <td className="numero">{c.credenciaisSinalizadas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="cartao" aria-labelledby="titulo-detalhe">
          <h2 id="titulo-detalhe">Detalhe do operador</h2>
          {detalhe ? (<>
            <h3>{detalhe.operador}: {rotuloSituacao(detalhe.situacao)}</h3>
            <div className="kpis">
              <div className="kpi"><span className="rotulo">Linha de base/dia</span><div className="valor">{detalhe.linhaBase}</div></div>
              <div className="kpi"><span className="rotulo">Pico ({formatarDia(detalhe.picoDia)})</span><div className="valor">{formatarNumero(detalhe.picoTotal)} · {formatarX100(detalhe.razaoPicoX100)}</div></div>
              <div className="kpi"><span className="rotulo">Retorno integral</span><div className="valor">{formatarNumero(detalhe.integrais)} ({formatarBp(detalhe.integraisBp)})</div></div>
              <div className="kpi"><span className="rotulo">Conferencia vazia</span><div className="valor">{formatarNumero(detalhe.vazias)} ({formatarBp(detalhe.vaziasBp)})</div></div>
              <div className="kpi"><span className="rotulo">Fora do expediente</span><div className="valor">{formatarNumero(detalhe.foraHorario)} ({formatarBp(detalhe.foraHorarioBp)})</div></div>
              <div className="kpi"><span className="rotulo">Chaves mascaradas distintas</span><div className="valor">{formatarNumero(detalhe.chavesDistintas)}</div></div>
            </div>
            <h3>Retorno separado: integral, parcial e vazio</h3>
            <div className="retorno-barra" role="img"
              aria-label={`Retorno de ${detalhe.operador}: ${formatarNumero(detalhe.integrais)} integrais, ${formatarNumero(detalhe.parciais)} parciais, ${formatarNumero(detalhe.vazias)} vazios`}>
              <span className="chave igual" style={{ width: `${detalhe.total ? (detalhe.integrais / detalhe.total) * 100 : 0}%` }} />
              <span className="recebedor divergente" style={{ width: `${detalhe.total ? (detalhe.parciais / detalhe.total) * 100 : 0}%` }} />
              <span className="retorno vazio" style={{ width: `${detalhe.total ? (detalhe.vazias / detalhe.total) * 100 : 0}%` }} />
            </div>
            <p className="legenda-retorno">
              <span className="selo integral">integral {formatarNumero(detalhe.integrais)}</span>{' '}
              <span className="selo parcial">parcial {formatarNumero(detalhe.parciais)}</span>{' '}
              <span className="selo vazio">vazio {formatarNumero(detalhe.vazias)}</span>{' '}
              Integral é dado entregue; vazio em massa é varredura de
              chaveMascarada. Os dois contam histórias diferentes.
            </p>
            <h3>Dia a dia do operador</h3>
            <table>
              <thead><tr><th>Dia</th><th className="numero">Conferencias</th><th className="numero">Integrais</th><th className="numero">Vazias</th></tr></thead>
              <tbody>
                {detalhe.porDia.map((d) => (
                  <tr key={d.dia} className={d.total > detalhe.linhaBase * (p.multiploDesvioX100 / 100) ? 'dia-desvio' : ''}>
                    <td>{formatarDia(d.dia)}</td>
                    <td className="numero">{formatarNumero(d.total)}</td>
                    <td className="numero">{formatarNumero(d.integrais)}</td>
                    <td className="numero">{formatarNumero(d.vazias)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>) : (
            <p className="vazio" role="status">
              Nenhuma operador para detalhar: importe o log ou carregue o
              exemplo sintético.
            </p>
          )}
          <h3>Importar log (CSV)</h3>
          <div className="campo">
            <label htmlFor="csv">CSV (operador;data_hora;chaveMascarada;retorno)</label>
            <textarea id="csv" rows={4} value={csv} onChange={(e) => setCsv(e.target.value)} />
          </div>
          <div className="acoes nao-imprimir">
            <button type="button" onClick={importarCsvAgora} disabled={!csv.trim()}>
              Importar CSV
            </button>
            <button type="button" className="secundario"
              onClick={() => { baixar('modulo-que-troca-chave-resumo.csv', exportarCsv(estado), 'text/csv'); setMensagem('Resumo por operador exportado em CSV.'); }}>
              Exportar resumo CSV
            </button>
            <button type="button" className="secundario"
              onClick={() => { setEstado(estadoExemplo()); setCredSelecionada(''); setMensagem('Exemplo sintético rotulado carregado.'); }}>
              Exemplo sintético
            </button>
            <button type="button" className="secundario"
              onClick={() => { setEstado(estadoVazio()); setCredSelecionada(''); setMensagem('Auditoria em branco: importe o log real.'); }}>
              Começar do zero
            </button>
          </div>
          <div className="acoes nao-imprimir">
            <button type="button" onClick={() => setMostrarRelatorio((v) => !v)}>
              {mostrarRelatorio ? 'Ocultar relatório' : 'Relatório de prova'}
            </button>
            <button type="button" className="secundario" onClick={() => window.print()}>Imprimir</button>
          </div>
          {mostrarRelatorio
            ? <pre className="relatorio">{relatorioTexto(estado, resultado)}</pre>
            : null}
        </section>
        <section className="cartao" aria-labelledby="titulo-parametros">
          <h2 id="titulo-parametros">Limiares com fonte e data</h2>
          <div className="dupla">
            <CampoInteiro key={`mult-${p.multiploDesvioX100}`} id="multiplo"
              rotulo="Múltiplo de desvio (centésimos)"
              valor={p.multiploDesvioX100} minimo={100} maximo={5000}
              aoMudar={(v) => mudarParam('multiploDesvioX100', v)}
              ajuda={`300 centésimos são ${formatarX100(300)} a linha de base.`} />
            <CampoInteiro key={`teto-${p.tetoDia}`} id="teto-dia"
              rotulo="Teto de conferencias por dia"
              valor={p.tetoDia} minimo={1} maximo={100000}
              aoMudar={(v) => mudarParam('tetoDia', v)} />
          </div>
          <div className="dupla">
            <CampoInteiro key={`inicio-${p.horaInicioExpediente}`} id="hora-inicio"
              rotulo="Expediente começa (hora)"
              valor={p.horaInicioExpediente} minimo={0} maximo={23}
              aoMudar={(v) => mudarParam('horaInicioExpediente', v)} />
            <CampoInteiro key={`fim-${p.horaFimExpediente}`} id="hora-fim"
              rotulo="Expediente termina (hora)"
              valor={p.horaFimExpediente} minimo={1} maximo={24}
              aoMudar={(v) => mudarParam('horaFimExpediente', v)}
              ajuda="Fim de semana inteiro conta como fora do expediente." />
          </div>
          <div className="dupla">
            <CampoInteiro key={`fora-${p.limiarForaHorarioBp}`} id="limiar-fora"
              rotulo="Sinal fora do expediente (pontos-base)"
              valor={p.limiarForaHorarioBp} minimo={0} maximo={10000}
              aoMudar={(v) => mudarParam('limiarForaHorarioBp', v)}
              ajuda={`2000 pontos-base são ${formatarBp(2000)} das conferencias.`} />
            <CampoInteiro key={`vazias-${p.limiarVaziasBp}`} id="limiar-vazias"
              rotulo="Sinal de varredura (pontos-base de vazias)"
              valor={p.limiarVaziasBp} minimo={0} maximo={10000}
              aoMudar={(v) => mudarParam('limiarVaziasBp', v)}
              ajuda={`5000 pontos-base são ${formatarBp(5000)} de chaves trocadas.`} />
          </div>
          <CampoInteiro key={`integrais-${p.limiarIntegraisDia}`} id="limiar-integrais"
            rotulo="Retornos integrais num dia que viram sinal"
            valor={p.limiarIntegraisDia} minimo={1} maximo={100000}
            aoMudar={(v) => mudarParam('limiarIntegraisDia', v)} />
          <div className="campo">
            <label htmlFor="fonte">Fonte dos parâmetros</label>
            <textarea id="fonte" rows={4} value={p.fonte} maxLength={600}
              onChange={(e) => mudarParam('fonte', e.target.value)} />
          </div>
          <div className="dupla">
            <div className="campo">
              <label htmlFor="atualizado">Atualizados em</label>
              <input id="atualizado" type="date" value={p.atualizadoEm}
                onChange={(e) => mudarParam('atualizadoEm', e.target.value)} />
            </div>
            <div className="campo">
              <label htmlFor="validade">Validade</label>
              <input id="validade" type="date" value={p.validade}
                onChange={(e) => mudarParam('validade', e.target.value)} />
            </div>
          </div>
          <h3>Checklist de resposta ({feitos}/{estado.checklist.length})</h3>
          <ul className="checklist">
            {estado.checklist.map((item, i) => (
              <li key={item.id}>
                <input type="checkbox" checked={item.feito} aria-label={`Marcar: ${item.descricao}`}
                  onChange={(e) => setEstado((s) => ({
                    ...s, checklist: s.checklist.map((x, j) => (j === i ? { ...x, feito: e.target.checked } : x)),
                  }))} />
                <div>
                  <span className={item.feito ? 'feito' : ''}>{item.descricao}</span>
                  <input type="text" placeholder="Responsável" aria-label={`Responsável: ${item.descricao}`}
                    value={item.responsavel} maxLength={80}
                    onChange={(e) => setEstado((s) => ({
                      ...s, checklist: s.checklist.map((x, j) => (j === i ? { ...x, responsavel: e.target.value } : x)),
                    }))} />
                </div>
              </li>
            ))}
          </ul>
          <h3>Exportar e importar (JSON)</h3>
          <div className="campo">
            <label htmlFor="json">Estado em JSON</label>
            <textarea id="json" rows={4} value={jsonTexto} onChange={(e) => setJsonTexto(e.target.value)}
              placeholder="Cole aqui um estado exportado para importar" />
          </div>
          <div className="acoes nao-imprimir">
            <button type="button"
              onClick={() => {
                baixar('modulo-que-troca-chave-estado.json', JSON.stringify(estado, null, 2), 'application/json');
                setMensagem('Estado exportado em JSON (nada saiu da máquina além do arquivo que você salvou).');
              }}>
              Exportar JSON
            </button>
            <button type="button" className="secundario" onClick={importarJsonAgora}
              disabled={!jsonTexto.trim()}>
              Importar JSON
            </button>
          </div>
        </section>
      </div>
      </>)}
      <footer className="rodape">
        <p>
          Modulo Que Troca Chave: aplicativo desktop local e gratuito, com demo
          web do mesmo núcleo. Não acessa pagamentos Pix nenhuma, não
          transmite nada e não envia dado: a auditoria é sua, com o responsavel financeiro.
          Código aberto (MIT).
        </p>
      </footer>
    </main>
  );
}