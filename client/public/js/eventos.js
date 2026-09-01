/**
 * Ligação entre o HTML e as funções, por delegação de eventos.
 *
 * Antes o markup chamava as funções pelo nome (`onclick="salvarLancamento()"`).
 * Atributo inline só enxerga o escopo global, então era preciso pendurar 51
 * funções no `window` — o sistema inteiro ficava exposto e qualquer script da
 * página podia sobrescrever qualquer coisa.
 *
 * Agora o markup declara a INTENÇÃO e este arquivo decide o que ela significa:
 *
 *     <button data-acao="salvarLancamento">
 *     <button data-acao="removerCartao" data-arg="2">
 *     <select data-acao-change="alterarAnoDashboard">
 *     <div    data-acao="fecharEdicaoMeta" data-fundo="1">   (só ao clicar no fundo)
 *
 * Três listeners no documento cobrem a aplicação inteira — inclusive o HTML que
 * o JavaScript gera depois, que é justamente onde `addEventListener` individual
 * daria trabalho. Nada vai para o `window`.
 */
import { tentarLogin, toggleLoginPasswordVisibility, toggleRecoveryForm, verificarRecuperacao, voltarAoLoginComSenha, sairDoSistema } from './login.js';
import { closeConfirmModal } from './ui.js';
import { alterarAnoDashboard, alterarMesFiltroDespesas, alterarMesFiltroFormas, alterarMetricaComparativo } from './painel.js';
import { adicionarConta, removerConta } from './tela-config-contas.js';
import { handleFormaPagamentoChange, handlePrazoTipoChange, calcularJurosAutomatico, limparFormularioLancamento, salvarLancamento, alternarFiltrosAvancados, limparFiltrosLancamentos, renderizarTabelas, fecharEdicaoLancamento, salvarEdicaoLancamento, editarLancamento, deletarLancamento, confirmarLimparLancamentos, alternarModoTransferencia } from './tela-lancamentos.js';
import { adicionarMeta, adicionarAporteMeta, abrirExtratoAportesMeta, fecharExtratoAportesMeta, fecharEdicaoMeta, salvarEdicaoMeta, editarMeta, excluirMeta } from './tela-metas.js';
import { adicionarCartao, removerCartao, salvarConfiguracoes, adicionarCategoria, removerCategoria, atualizarResumoCiclos } from './tela-config.js';
import { exportarBackupDados, exportarCSV, importarBackupDados, desfazerImportacao, abrirModalExportarPDF, fecharModalExportarPDF, gerarPDFRelatorio } from './arquivos.js';
import { importarExtratoBancario, fecharRevisaoImportacao, alternarCandidato, definirCategoriaCandidato, marcarTodosCandidatos, confirmarImportacaoExtrato } from './importacao.js';

/** Dispara o seletor de arquivo escondido cujo id está em `data-arg`. */
function abrirSeletorArquivo(el) {
  document.getElementById(el.dataset.arg)?.click();
}

/**
 * Cada ação recebe `(elemento, evento)` e adapta para a assinatura da função.
 *
 * Deixar a adaptação aqui, e não no despachante, mantém as funções com a
 * assinatura que faz sentido para elas — `removerCartao(indice)` continua
 * recebendo um número, não um elemento de DOM.
 */
const ACOES = {
  // --- sem argumento -------------------------------------------------------
  tentarLogin, toggleLoginPasswordVisibility, verificarRecuperacao, voltarAoLoginComSenha,
  sairDoSistema, abrirModalExportarPDF, fecharModalExportarPDF, gerarPDFRelatorio,
  exportarBackupDados, exportarCSV, desfazerImportacao, adicionarCartao, adicionarConta, adicionarCategoria,
  salvarConfiguracoes, atualizarResumoCiclos, adicionarMeta, alternarFiltrosAvancados,
  limparFiltrosLancamentos, limparFormularioLancamento, salvarLancamento,
  confirmarLimparLancamentos, renderizarTabelas, handleFormaPagamentoChange,
  handlePrazoTipoChange, calcularJurosAutomatico, confirmarImportacaoExtrato, alternarModoTransferencia,
  fecharRevisaoImportacao, fecharEdicaoLancamento, fecharEdicaoMeta, fecharExtratoAportesMeta,
  abrirSeletorArquivo,

  // --- identificador em data-arg ------------------------------------------
  deletarLancamento: (el) => deletarLancamento(el.dataset.arg),
  editarLancamento: (el) => editarLancamento(el.dataset.arg),
  salvarEdicaoLancamento: (el) => salvarEdicaoLancamento(el.dataset.arg),
  adicionarAporteMeta: (el) => adicionarAporteMeta(el.dataset.arg),
  abrirExtratoAportesMeta: (el) => abrirExtratoAportesMeta(el.dataset.arg),
  editarMeta: (el) => editarMeta(el.dataset.arg),
  excluirMeta: (el) => excluirMeta(el.dataset.arg),
  salvarEdicaoMeta: (el) => salvarEdicaoMeta(el.dataset.arg),

  // --- índice numérico -----------------------------------------------------
  removerCartao: (el) => removerCartao(Number(el.dataset.arg)),
  removerConta: (el) => removerConta(Number(el.dataset.arg)),
  removerCategoria: (el) => removerCategoria(Number(el.dataset.arg)),

  // --- texto fixo em data-arg ----------------------------------------------
  alterarMetricaComparativo: (el) => alterarMetricaComparativo(el.dataset.arg),

  // --- true/false ----------------------------------------------------------
  toggleRecoveryForm: (el) => toggleRecoveryForm(el.dataset.arg === 'true'),
  closeConfirmModal: (el) => closeConfirmModal(el.dataset.arg === 'true'),
  marcarTodosCandidatos: (el) => marcarTodosCandidatos(el.dataset.arg === 'true'),

  // --- o valor do próprio campo -------------------------------------------
  alterarAnoDashboard: (el) => alterarAnoDashboard(el.value),
  alterarMesFiltroDespesas: (el) => alterarMesFiltroDespesas(el.value),
  alterarMesFiltroFormas: (el) => alterarMesFiltroFormas(el.value),

  // --- o próprio elemento (campos de arquivo) ------------------------------
  importarBackupDados: (el) => importarBackupDados(el),
  importarExtratoBancario: (el) => importarExtratoBancario(el),

  // --- índice em data-arg + estado do campo --------------------------------
  alternarCandidato: (el) => alternarCandidato(Number(el.dataset.arg), el.checked),
  definirCategoriaCandidato: (el) => definirCategoriaCandidato(Number(el.dataset.arg), el.value),

  // --- só a tecla Enter troca de aba, além do clique ----------------------
  switchTab: (el) => trocarAba(el.dataset.arg)
};

// switchTab vive no app.js porque conhece todas as telas; é injetado no boot
// para não criar dependência circular entre os dois arquivos.
let trocarAba = () => {};
export function definirTrocaDeAba(fn) { trocarAba = fn; }

function despachar(evento, atributo) {
  const el = evento.target.closest(`[${atributo}]`);
  if (!el) return;

  // `data-fundo` marca o overlay do modal: só fecha se o clique foi nele mesmo,
  // não em algo dentro da janela.
  if (el.dataset.fundo && evento.target !== el) return;

  const acao = ACOES[el.getAttribute(atributo)];
  if (typeof acao === 'function') acao(el, evento);
  else console.warn('Ação sem tratamento:', el.getAttribute(atributo));
}

export function ligarEventos() {
  document.addEventListener('click', (e) => despachar(e, 'data-acao'));
  document.addEventListener('change', (e) => despachar(e, 'data-acao-change'));
  document.addEventListener('input', (e) => despachar(e, 'data-acao-input'));
}
