/**
 * Orquestra o painel.
 *
 * Redesenhar o painel é uma sequência com ordem obrigatória: atualizar o seletor
 * de anos, recalcular a projeção, ajustar os meses selecionados, e só então
 * preencher cards, faturas e gráficos. Manter essa sequência num lugar só evita
 * que cada tela invente a sua.
 *
 * As partes estão em painel-cards.js, painel-faturas.js e painel-graficos.js.
 */
import { calcularProjecaoMensalTotal } from './calculo.js';
import { mesFiltroDespesas, mesFiltroFormas, definirAnoSelecionadoDashboard, definirMesSelecionadoGeral, definirMesSelecionadoCartao, definirMesFiltroDespesas, definirMesFiltroFormas } from './estado.js';
import { atualizarControlesCaixa, renderizarOrcamento, atualizarAlertaFatura } from './painel-cards.js';
import { renderizarComparativoAnual } from './painel-comparativo.js';
import { atualizarSeletorAnos, atualizarDropdownFatura } from './painel-faturas.js';
import { desenharGraficos, descreverGraficosParaLeitorDeTela } from './painel-graficos.js';
import { definirMetricaComparativo } from './estado.js';

// Reexporta o que as outras telas usam, para elas dependerem do painel como um
// todo em vez de conhecerem a divisão interna dele.
export { atualizarControlesCaixa, renderizarOrcamento, atualizarAlertaFatura } from './painel-cards.js';
export { renderizarFaturaMensal, renderizarFaturaCartao } from './painel-faturas.js';

export function alterarAnoDashboard(ano) {
  definirAnoSelecionadoDashboard(ano);
  definirMesSelecionadoGeral(`${ano}-01`);
  definirMesSelecionadoCartao(`${ano}-01`);
  reconstruirGraficos();
}

export function alterarMesFiltroDespesas(val) {
  definirMesFiltroDespesas(val);
  reconstruirGraficos();
}

export function alterarMesFiltroFormas(val) {
  definirMesFiltroFormas(val);
  reconstruirGraficos();
}

// Trocar despesas/receitas/saldo mexe só no comparativo: redesenhar o painel
// inteiro aqui reconstruiria seis gráficos à toa a cada clique no botão.
export function alterarMetricaComparativo(metrica) {
  definirMetricaComparativo(metrica);
  const { projDespesas, projReceitas } = calcularProjecaoMensalTotal();
  renderizarComparativoAnual({ projDespesas, projReceitas });
  descreverGraficosParaLeitorDeTela();
}

/**
 * Redesenha o painel inteiro.
 *
 * Os cards e as tabelas são atualizados ANTES dos gráficos e independentemente
 * deles: se o Chart.js não carregar — celular sem sinal na primeira visita, CDN
 * fora do ar — o usuário continua vendo os números certos, só sem os desenhos.
 * Antes, a ausência do Chart.js abortava tudo logo na primeira linha e o painel
 * ficava congelado no estado anterior.
 */
export function reconstruirGraficos() {
  const selMesDesp = document.getElementById('select-mes-despesas');
  if (selMesDesp) selMesDesp.value = mesFiltroDespesas;
  const selMesForm = document.getElementById('select-mes-formas');
  if (selMesForm) selMesForm.value = mesFiltroFormas;

  atualizarSeletorAnos();

  const { projDespesas, projReceitas } = calcularProjecaoMensalTotal();

  atualizarDropdownFatura();
  atualizarControlesCaixa();
  atualizarAlertaFatura();
  renderizarOrcamento();

  desenharGraficos(projDespesas, projReceitas);
  renderizarComparativoAnual({ projDespesas, projReceitas });

  // Depois de todos os gráficos: a descrição varre os canvases já desenhados.
  descreverGraficosParaLeitorDeTela();
}
