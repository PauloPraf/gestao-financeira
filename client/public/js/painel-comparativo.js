/**
 * Comparativo ano a ano.
 *
 * Até aqui o painel só sabia olhar um ano por vez: trocar o seletor de ano
 * redesenhava tudo e o ano anterior sumia da tela. Dava para saber quanto se
 * gastou em março, não se março foi pior que o março passado.
 *
 * Este módulo põe os dois anos lado a lado, mês a mês, e fecha com os totais e a
 * variação percentual — que é a resposta que a pessoa quer de verdade.
 *
 * A projeção do ano anterior sai de calcularProjecaoDoAno, que roda o mesmo
 * motor do painel (parcelas, recorrências, ciclo de fatura) sobre outro ano,
 * então os dois lados da comparação são calculados exatamente da mesma forma.
 */
import { calcularProjecaoDoAno } from './calculo.js';
import { anoSelecionadoDashboard, metricaComparativo, Regras } from './estado.js';
import { formatarMoeda } from './formato.js';

let chartComparativo;

const ROTULOS_METRICA = {
    despesas: 'Despesas',
    receitas: 'Receitas',
    saldo: 'Saldo (receitas − despesas)'
};

// Em despesas, gastar mais é ruim; em receitas e saldo, mais é bom. Sem isso o
// verde e o vermelho da variação diriam a coisa errada em dois dos três modos.
const MAIS_E_MELHOR = { despesas: false, receitas: true, saldo: true };

const COR_ANTERIOR = '#c9c2b4';
const COR_ATUAL = '#b56a45';

/** Série de 12 números para a métrica escolhida, a partir de uma projeção. */
function serieDaMetrica(projecao, metrica) {
    const { projDespesas, projReceitas } = projecao;
    return projDespesas.map((mes, i) => {
        const despesa = Number(mes.total) || 0;
        const receita = Number(projReceitas[i]?.total) || 0;
        if (metrica === 'receitas') return receita;
        if (metrica === 'saldo') return receita - despesa;
        return despesa;
    }).map(v => parseFloat(v.toFixed(2)));
}

function marcarBotaoAtivo() {
    document.querySelectorAll('.botao-metrica').forEach(botao => {
        const ativo = botao.dataset.arg === metricaComparativo;
        botao.classList.toggle('bg-surface', ativo);
        botao.classList.toggle('text-ink', ativo);
        botao.classList.toggle('shadow-border', ativo);
        botao.classList.toggle('text-muted', !ativo);
        botao.setAttribute('aria-pressed', String(ativo));
    });
}

const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

// As duas regras que decidem os números deste card moram em
// regras-financeiras.js, junto com o resto das contas puras — é o único lugar
// que os testes do `node --test` alcançam.
const { variacaoPercentual, ultimoMesComparavel } = Regras;

export function renderizarComparativoAnual(projecaoAtual) {
    const anoAtual = Number(anoSelecionadoDashboard);
    const anoAnterior = anoAtual - 1;

    const projecaoAnterior = calcularProjecaoDoAno(anoAnterior);

    const serieAtual = serieDaMetrica(projecaoAtual, metricaComparativo);
    const serieAnterior = serieDaMetrica(projecaoAnterior, metricaComparativo);

    // O gráfico continua mostrando os 12 meses — ver o ano cheio de 2025 ao lado
    // dos meses já vividos de 2026 é informação boa. São só os TOTAIS que se
    // restringem ao período comparável.
    const ateMes = ultimoMesComparavel(anoAtual);
    const somarAtePeriodo = serie => serie.slice(0, ateMes + 1).reduce((s, v) => s + v, 0);

    const totalAtual = somarAtePeriodo(serieAtual);
    const totalAnterior = somarAtePeriodo(serieAnterior);
    const parcial = ateMes < 11;
    const periodo = parcial ? `Jan–${MESES_CURTOS[ateMes]}` : 'ano cheio';

    marcarBotaoAtivo();

    const definirTexto = (id, texto) => {
        const el = document.getElementById(id);
        if (el) el.textContent = texto;
    };

    definirTexto('comparativo-subtitulo', parcial
        ? `${ROTULOS_METRICA[metricaComparativo]}: ${anoAtual} contra ${anoAnterior}. Os totais somam ${periodo} nos dois anos, para comparar período igual.`
        : `${ROTULOS_METRICA[metricaComparativo]}: ${anoAtual} contra ${anoAnterior}, mês a mês.`);
    definirTexto('comparativo-rotulo-anterior', parcial ? `${anoAnterior} (${periodo})` : String(anoAnterior));
    definirTexto('comparativo-rotulo-atual', parcial ? `${anoAtual} (${periodo})` : String(anoAtual));
    definirTexto('comparativo-legenda-anterior', String(anoAnterior));
    definirTexto('comparativo-legenda-atual', String(anoAtual));
    definirTexto('comparativo-total-anterior', formatarMoeda(totalAnterior));
    definirTexto('comparativo-total-atual', formatarMoeda(totalAtual));

    const elVariacao = document.getElementById('comparativo-variacao');
    if (elVariacao) {
        const pct = variacaoPercentual(totalAnterior, totalAtual);
        elVariacao.classList.remove('text-positive', 'text-negative', 'text-muted');
        if (pct === null) {
            elVariacao.textContent = '—';
            elVariacao.classList.add('text-muted');
            elVariacao.title = `Sem base de comparação: ${anoAnterior} não teve movimento nesta métrica.`;
        } else {
            const sinal = pct >= 0 ? '+' : '−';
            elVariacao.textContent = `${sinal}${Math.abs(pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
            const bom = pct >= 0 ? MAIS_E_MELHOR[metricaComparativo] : !MAIS_E_MELHOR[metricaComparativo];
            elVariacao.classList.add(Math.abs(pct) < 0.05 ? 'text-muted' : (bom ? 'text-positive' : 'text-negative'));
            elVariacao.title = `${formatarMoeda(totalAnterior)} em ${anoAnterior} → ${formatarMoeda(totalAtual)} em ${anoAtual}` + (parcial ? ` (${periodo} nos dois).` : '.');
        }
    }

    // O ano anterior pode estar inteiramente vazio: quem começou a usar o
    // sistema este ano não tem passado. Um gráfico com a série zerada sugeriria
    // que o ano passado foi de gasto zero, o que é diferente de "não sei".
    const temPassado = serieAnterior.some(v => Math.abs(v) > 0.005);
    const canvas = document.getElementById('chart-comparativo-anual');
    const aviso = document.getElementById('comparativo-vazio');
    if (aviso) aviso.classList.toggle('hidden', temPassado);
    if (canvas) canvas.parentElement.classList.toggle('hidden', !temPassado);
    // A legenda nomeia as cores de um gráfico que não está na tela: escondê-la
    // junto, senão fica um "2024 ●" apontando para nada.
    const legenda = document.getElementById('comparativo-legenda');
    if (legenda) legenda.classList.toggle('hidden', !temPassado);

    if (chartComparativo) {
        chartComparativo.destroy();
        chartComparativo = null;
    }
    if (!temPassado || !canvas || typeof Chart === 'undefined') return;

    const isMobile = window.innerWidth < 640;
    const rotulos = projecaoAtual.projDespesas.map(m => m.rotulo);

    chartComparativo = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: rotulos,
            datasets: [
                {
                    label: String(anoAnterior),
                    data: serieAnterior,
                    backgroundColor: COR_ANTERIOR,
                    borderColor: '#b3aa99',
                    borderWidth: 1,
                    borderRadius: 4,
                    borderSkipped: false,
                    barPercentage: 0.9,
                    categoryPercentage: isMobile ? 0.9 : 0.76,
                    maxBarThickness: isMobile ? 14 : 24
                },
                {
                    label: String(anoAtual),
                    data: serieAtual,
                    backgroundColor: COR_ATUAL,
                    borderColor: '#8f4f34',
                    borderWidth: 1,
                    borderRadius: 4,
                    borderSkipped: false,
                    barPercentage: 0.9,
                    categoryPercentage: isMobile ? 0.9 : 0.76,
                    maxBarThickness: isMobile ? 14 : 24
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: ctx => `${ctx.dataset.label}: ${formatarMoeda(ctx.parsed.y || 0)}`,
                        // A diferença do mês só aparece no segundo item, senão
                        // seria repetida nos dois e poluiria o balão.
                        afterBody: itens => {
                            if (itens.length < 2) return '';
                            const anterior = Number(itens[0].parsed.y) || 0;
                            const atual = Number(itens[1].parsed.y) || 0;
                            const pct = variacaoPercentual(anterior, atual);
                            const diferenca = formatarMoeda(Math.abs(atual - anterior));
                            const direcao = atual >= anterior ? 'a mais' : 'a menos';
                            return pct === null
                                ? `${diferenca} ${direcao}`
                                : `${diferenca} ${direcao} (${pct >= 0 ? '+' : '−'}${Math.abs(pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    // Em 'saldo' o valor pode ser negativo: cravar zero como piso
                    // esconderia justamente os meses no vermelho.
                    beginAtZero: metricaComparativo !== 'saldo',
                    title: { display: true, text: ROTULOS_METRICA[metricaComparativo].toUpperCase(), color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                    grid: { color: 'rgba(18, 52, 59, 0.08)' },
                    ticks: { color: '#76817d', font: { size: isMobile ? 9 : 11 }, callback: v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, maxRotation: 0, autoSkip: false }
                }
            }
        }
    });
}
