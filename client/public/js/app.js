/**
 * Ponto de entrada. Amarra os módulos, faz a inicialização e registra os
 * atalhos de teclado.
 *
 * Carregado como `<script type="module">`, então roda depois do HTML estar
 * pronto e tem escopo próprio — nada aqui vaza para o escopo global por acidente.
 */
import { configurarTelaLogin, tentarLogin, verificarRecuperacao } from './login.js';
import { definirAnoSelecionadoDashboard, definirCartaoSelecionadoFiltro, cartaoSelecionadoFiltro, listaCartoes } from './estado.js';
import { hojeISOLocal } from './formato.js';
import { aplicarProprietarioNoRodape, atualizarAvisoPersistencia, atualizarLembreteBackup } from './ui.js';
import { carregarConfiguracoesEmTela, popularFormasDePagamento, popularSelectCartoes, atualizarCategoriasSelect } from './tela-config.js';
import { popularSelectsDeConta } from './tela-config-contas.js';
import { renderizarTabelas, fecharEdicaoLancamento } from './tela-lancamentos.js';
import { renderizarMetas, fecharEdicaoMeta, fecharExtratoAportesMeta } from './tela-metas.js';
import { atualizarControlesCaixa, reconstruirGraficos } from './painel.js';
import { atualizarBotaoDesfazerImportacao, fecharModalExportarPDF } from './arquivos.js';
import { fecharRevisaoImportacao } from './importacao.js';
import { closeConfirmModal } from './ui.js';
import { ligarEventos, definirTrocaDeAba } from './eventos.js';

/**
 * Troca a aba visível.
 *
 * Mora aqui, e não numa tela específica, porque conhece todas elas — é o único
 * lugar que precisa dessa visão de conjunto.
 */
export function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  const tabPane = document.getElementById(`pane-${tabId}`);
  if (tabPane) tabPane.classList.remove('hidden');

  const buttons = document.querySelectorAll('header nav button');
  buttons.forEach(btn => {
    if (btn.id === `tab-${tabId}`) {
      // Cor não é o único sinal do estado ativo: o peso da fonte e o aria-current
      // acompanham, para quem não distingue a cor.
      btn.classList.add('bg-copper', 'text-white', 'font-semibold');
      btn.classList.remove('text-white/70');
      btn.setAttribute('aria-current', 'page');
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } else {
      btn.classList.remove('bg-copper', 'text-white', 'font-semibold');
      btn.classList.add('text-white/70');
      btn.removeAttribute('aria-current');
    }
  });

  if (tabId === 'dashboard') reconstruirGraficos();
  if (tabId === 'metas') renderizarMetas();
}

// ---------------------------------------------------------------- atalhos

// Enter na tela de login.
document.addEventListener('keydown', function (event) {
  const loginScreen = document.getElementById('login-screen');
  if (!loginScreen || loginScreen.classList.contains('hidden')) return;
  if (event.key !== 'Enter') return;

  const recoveryForm = document.getElementById('recovery-form-container');
  if (recoveryForm && !recoveryForm.classList.contains('hidden')) verificarRecuperacao();
  else tentarLogin();
});

// Esc fecha o modal aberto. Nenhum dos cinco fechava pelo teclado antes.
document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape') return;

  if (document.getElementById('modal-importar-extrato')) { fecharRevisaoImportacao(); return; }
  if (document.getElementById('modal-editar-lancamento')) { fecharEdicaoLancamento(); return; }
  if (document.getElementById('modal-editar-meta')) { fecharEdicaoMeta(); return; }
  if (document.getElementById('modal-extrato-aportes')) { fecharExtratoAportesMeta(); return; }

  const exportar = document.getElementById('export-pdf-modal');
  if (exportar && !exportar.classList.contains('hidden')) { fecharModalExportarPDF(); return; }

  const confirmar = document.getElementById('custom-confirm-modal');
  if (confirmar && !confirmar.classList.contains('hidden')) closeConfirmModal(false);
});

// ------------------------------------------------------------ inicialização

function iniciar() {
  if (typeof lucide !== 'undefined') lucide.createIcons();

  configurarTelaLogin();

  const lanData = document.getElementById('lan-data');
  if (lanData) lanData.value = hojeISOLocal();

  definirAnoSelecionadoDashboard(String(new Date().getFullYear()));

  carregarConfiguracoesEmTela();
  aplicarProprietarioNoRodape();
  popularFormasDePagamento();
  popularSelectCartoes();
  popularSelectsDeConta();
  if (!cartaoSelecionadoFiltro) definirCartaoSelecionadoFiltro(listaCartoes()[0]?.nome || '');
  atualizarCategoriasSelect();
  renderizarTabelas();
  atualizarControlesCaixa();
  atualizarAvisoPersistencia();
  atualizarLembreteBackup();
  atualizarBotaoDesfazerImportacao();
  switchTab('dashboard');
}

// O markup declara a intenção em data-acao; eventos.js traduz para as funções.
definirTrocaDeAba(switchTab);
ligarEventos();

// Módulo roda depois do HTML pronto, mas as bibliotecas de CDN (Chart.js,
// Lucide) são scripts clássicos e já executaram. Se a página ainda estiver
// carregando recursos, espera o load para não desenhar gráfico em canvas
// de tamanho zero.
if (document.readyState === 'complete') iniciar();
else window.addEventListener('load', iniciar);
