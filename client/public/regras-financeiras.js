/**
 * Regras financeiras — funções puras, sem DOM e sem estado global.
 *
 * Ficam separadas do sistema-original.html por dois motivos:
 *
 * 1. São as contas que decidem o número que o usuário vê. Erradas aqui, o app
 *    inteiro mente. Isoladas, dá para testá-las com `node --test`, o que não é
 *    possível enquanto estiverem dentro de um <script> no meio do HTML.
 * 2. O arquivo principal tem mais de 3.000 linhas. Tirar daqui as regras é o
 *    primeiro passo para ele parar de crescer.
 *
 * Cada função recebe tudo de que precisa por parâmetro — nada de ler
 * `configuracoes` ou `lancamentos` de fora.
 *
 * Carrega tanto no navegador (window.RegrasFinanceiras) quanto no Node
 * (module.exports), para o mesmo código servir ao app e aos testes.
 */
(function (raiz) {
  'use strict';

  /**
   * Divide um total em N parcelas sem perder nem inventar centavo.
   *
   * O código anterior fazia parseFloat((valor / n).toFixed(2)) e repetia esse
   * mesmo valor N vezes, então R$ 100 em 6x somava R$ 100,02 e em 3x somava
   * R$ 99,99. Aqui a conta é feita em centavos inteiros e o resto é distribuído
   * de um em um nas primeiras parcelas, como as operadoras fazem.
   */
  /**
   * Converte "AAAA-MM-DD" em Date à meia-noite LOCAL.
   *
   * new Date("2026-06-12") é interpretado como meia-noite UTC pela spec. No
   * Brasil (UTC-3) isso vira 11/06 às 21h local, ou seja, o dia anterior — e
   * comparações de vencimento erram por um dia. Este é o mesmo erro de fuso
   * que aparecia na data padrão do formulário de lançamento.
   */
  function dataLocal(valor) {
    if (valor instanceof Date) return new Date(valor.getFullYear(), valor.getMonth(), valor.getDate());
    const texto = String(valor || '');
    const m = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(texto);
    return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function dividirEmParcelas(valorTotal, quantidade) {
    const total = Math.round((Number(valorTotal) || 0) * 100);
    const n = Math.max(1, Math.floor(Number(quantidade) || 1));
    const base = Math.floor(total / n);
    const resto = total - base * n;
    return Array.from({ length: n }, (_, i) => (base + (i < resto ? 1 : 0)) / 100);
  }

  /**
   * Mês em que ABRE o ciclo de fatura que recebe esta compra, no formato
   * "AAAA-MM". Um ciclo que abre em junho fecha no dia `fim` de julho.
   *
   * `parcelaNum` é o índice da parcela (0 = primeira), que empurra o ciclo
   * para a frente um mês por parcela.
   *
   * O fechamento é a fonte de verdade: o ciclo abre no dia seguinte a ele.
   * Antes existia um campo "início" separado, que podia contradizer o
   * fechamento sem que nada avisasse.
   */
  function mesCicloCartao(dataCompra, parcelaNum, configCartao) {
    const dt = dataLocal(dataCompra);
    if (!dt || Number.isNaN(dt.getTime())) return null;

    const fechamento = Number(configCartao && configCartao.fim) || 1;
    let mes = dt.getMonth();

    // Comprou até o dia do fechamento: cai no ciclo que abriu no mês anterior.
    if (dt.getDate() <= fechamento) mes -= 1;
    mes += Math.max(0, Math.floor(Number(parcelaNum) || 0));

    const ajustada = new Date(dt.getFullYear(), mes, 1);
    return ajustada.getFullYear() + '-' + String(ajustada.getMonth() + 1).padStart(2, '0');
  }

  /**
   * Data em que a fatura do ciclo "AAAA-MM" sai da conta. O ciclo abre no mês
   * MM e vence no mês seguinte, no dia configurado.
   *
   * Mês curto é tratado: vencimento dia 31 em fevereiro vira o último dia do mês.
   */
  function vencimentoFatura(anoMesCiclo, configCartao) {
    const partes = String(anoMesCiclo).split('-').map(Number);
    const ano = partes[0];
    const mes = partes[1];
    if (!ano || !mes) return null;

    const dia = Number(configCartao && configCartao.vencimento) || 1;
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    const d = new Date(ano, mes, Math.min(dia, ultimoDia));
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** Mês "AAAA-MM" em que a fatura desse ciclo debita o caixa. */
  function mesVencimentoFatura(anoMesCiclo, configCartao) {
    const d = vencimentoFatura(anoMesCiclo, configCartao);
    if (!d) return null;
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  /**
   * Situação de uma dívida de cartão: quitada quando a fatura da última parcela
   * já venceu.
   *
   * Antes isso era um campo gravado como "Em Aberto" e nunca atualizado, o que
   * fazia o filtro "Quitada" devolver zero resultados para sempre.
   */
  function situacaoDeCartao(item, configCartao, hojeRef) {
    const parcelas = Number(item.cred_parcelas) || Number(item.parcelas) || 1;
    const ciclo = mesCicloCartao(item.data, parcelas - 1, configCartao);
    const venc = vencimentoFatura(ciclo, configCartao);
    if (!venc) return 'Em Aberto';

    const hoje = hojeRef ? dataLocal(hojeRef) : dataLocal(new Date());
    if (!hoje) return 'Em Aberto';
    return venc <= hoje ? 'Quitada' : 'Em Aberto';
  }

  /**
   * Percentual de variação entre dois valores.
   *
   * Devolve null quando a base é zero: sair de R$ 0 para R$ 500 não é "aumento
   * de 100%", é aumento a partir do nada, e qualquer número ali seria invenção.
   * A tela mostra um traço nesse caso.
   *
   * A base é o valor ABSOLUTO porque a métrica "saldo" pode ser negativa: sem
   * isso, ir de −1.000 para −500 (uma melhora) apareceria como queda de 50%.
   */
  function variacaoPercentual(anterior, atual) {
    const base = Math.abs(Number(anterior) || 0);
    if (base < 0.005) return null;
    return ((Number(atual) || 0) - anterior) / base * 100;
  }

  /**
   * Índice do último mês (0–11) que pode entrar num comparativo entre dois anos.
   *
   * O ano corrente está pela metade. Somar os 12 meses do ano passado contra os
   * meses já vividos deste ano e chamar a diferença de "queda" é falso: os meses
   * que faltam não são economia, são futuro. Quando o ano analisado é o de hoje,
   * o comparativo fecha no mês atual dos DOIS lados. Em qualquer outro ano,
   * compara os 12 meses cheios.
   */
  function ultimoMesComparavel(anoAnalisado, hojeRef) {
    const hoje = hojeRef ? dataLocal(hojeRef) : dataLocal(new Date());
    if (!hoje) return 11;
    return Number(anoAnalisado) === hoje.getFullYear() ? hoje.getMonth() : 11;
  }

  const api = {
    dataLocal: dataLocal,
    variacaoPercentual: variacaoPercentual,
    ultimoMesComparavel: ultimoMesComparavel,
    dividirEmParcelas: dividirEmParcelas,
    mesCicloCartao: mesCicloCartao,
    vencimentoFatura: vencimentoFatura,
    mesVencimentoFatura: mesVencimentoFatura,
    situacaoDeCartao: situacaoDeCartao
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.RegrasFinanceiras = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
