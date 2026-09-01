/**
 * Ponte entre os módulos e os atributos `onclick` do HTML.
 *
 * O markup usa handlers inline (`onclick="salvarLancamento()"`), tanto no HTML
 * estático quanto nos trechos que o JavaScript gera. Atributo inline só enxerga
 * o escopo global, e módulo ES tem escopo próprio — sem esta ponte, nenhum botão
 * funcionaria.
 *
 * Fica isolada aqui, e não espalhada pelos módulos, por dois motivos:
 * 1. É a única superfície global do sistema. Dá para ver tudo o que é exposto
 *    numa tela só, e um `grep` acha qualquer handler.
 * 2. É o que precisa sumir se um dia os `onclick` forem trocados por listeners
 *    registrados no código. Quando isso acontecer, apaga-se este arquivo inteiro.
 */
import { tentarLogin, toggleLoginPasswordVisibility, toggleRecoveryForm, verificarRecuperacao, voltarAoLoginComSenha, sairDoSistema } from './login.js';
import { closeConfirmModal } from './ui.js';
import { alterarAnoDashboard, alterarMesFiltroDespesas, alterarMesFiltroFormas } from './painel.js';
import {
  handleFormaPagamentoChange, handlePrazoTipoChange, calcularJurosAutomatico,
  limparFormularioLancamento, salvarLancamento, alternarFiltrosAvancados,
  limparFiltrosLancamentos, renderizarTabelas, fecharEdicaoLancamento,
  salvarEdicaoLancamento, editarLancamento, deletarLancamento, confirmarLimparLancamentos
} from './tela-lancamentos.js';
import {
  adicionarMeta, adicionarAporteMeta, abrirExtratoAportesMeta, fecharExtratoAportesMeta,
  fecharEdicaoMeta, salvarEdicaoMeta, editarMeta, excluirMeta
} from './tela-metas.js';
import {
  adicionarCartao, removerCartao, salvarConfiguracoes, adicionarCategoria, removerCategoria
} from './tela-config.js';
import {
  exportarBackupDados, exportarCSV, importarBackupDados, desfazerImportacao,
  abrirModalExportarPDF, fecharModalExportarPDF, gerarPDFRelatorio
} from './arquivos.js';
import {
  importarExtratoBancario, fecharRevisaoImportacao, alternarCandidato,
  definirCategoriaCandidato, marcarTodosCandidatos, confirmarImportacaoExtrato
} from './importacao.js';

/**
 * `extras` recebe o que não pode ser importado aqui sem criar ciclo — hoje só
 * o switchTab, que vive no app.js porque conhece todas as telas.
 */
export function registrarAcoesGlobais(extras = {}) {
  const acoes = {
    // Login
    tentarLogin, toggleLoginPasswordVisibility, toggleRecoveryForm,
    verificarRecuperacao, voltarAoLoginComSenha, sairDoSistema,

    // Interface comum
    closeConfirmModal,

    // Painel
    alterarAnoDashboard, alterarMesFiltroDespesas, alterarMesFiltroFormas,

    // Lançamentos
    handleFormaPagamentoChange, handlePrazoTipoChange, calcularJurosAutomatico,
    limparFormularioLancamento, salvarLancamento, alternarFiltrosAvancados,
    limparFiltrosLancamentos, renderizarTabelas, fecharEdicaoLancamento,
    salvarEdicaoLancamento, editarLancamento, deletarLancamento, confirmarLimparLancamentos,

    // Metas
    adicionarMeta, adicionarAporteMeta, abrirExtratoAportesMeta, fecharExtratoAportesMeta,
    fecharEdicaoMeta, salvarEdicaoMeta, editarMeta, excluirMeta,

    // Configurações
    adicionarCartao, removerCartao, salvarConfiguracoes, adicionarCategoria, removerCategoria,

    // Arquivos
    exportarBackupDados, exportarCSV, importarBackupDados, desfazerImportacao,
    abrirModalExportarPDF, fecharModalExportarPDF, gerarPDFRelatorio,

    // Importação de extrato
    importarExtratoBancario, fecharRevisaoImportacao, alternarCandidato,
    definirCategoriaCandidato, marcarTodosCandidatos, confirmarImportacaoExtrato,

    ...extras
  };

  Object.assign(window, acoes);
  return Object.keys(acoes);
}
