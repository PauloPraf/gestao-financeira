/**
 * Os seis gráficos do painel.
 *
 * Concentra tudo que depende do Chart.js: o plugin de rótulos, as instâncias
 * (que precisam ser destruídas antes de redesenhar, senão vazam memória) e a
 * descrição em texto de cada gráfico para leitor de tela.
 *
 * Quem chama é o painel.js, depois de atualizar cards e faturas.
 */
import { dividirEmParcelas, expandirRecorrentes, obterMesCicloCartao } from './calculo.js';
import { anoSelecionadoDashboard, cartaoDaForma, cartaoSelecionadoFiltro, definirCartaoSelecionadoFiltro, definirMesSelecionadoCartao, definirMesSelecionadoGeral, lancamentos, listaCartoes, listaProjecaoMesesGlobal, mesFiltroDespesas, mesFiltroFormas, mesSelecionadoCartao, mesSelecionadoGeral } from './estado.js';
import { abreviarTexto } from './formato.js';
import { atualizarControlesCaixa } from './painel-cards.js';
import { renderizarFaturaCartao, renderizarFaturaMensal } from './painel-faturas.js';
import { showToast } from './ui.js';

const lineLabelPlugin = {
    id: 'lineLabels',
    afterDraw(chart) {
        const { ctx } = chart;
        if (window.innerWidth < 640) return; // Desativa no celular para não amontoar

        ctx.save();
        const meta = chart.getDatasetMeta(0);
        if (!meta.data || meta.data.length === 0 || meta.hidden) {
            ctx.restore();
            return;
        }

        meta.data.forEach((element, index) => {
            const value = chart.data.datasets[0].data[index];
            if (!value || value === 0 || isNaN(value)) return;

            const label = chart.data.labels[index];
            const shortLabel = abreviarTexto(label);
            const formattedValue = `R$ ${value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
            const textString = `${shortLabel}: ${formattedValue}`;
            const angle = (element.startAngle + element.endAngle) / 2;
            
            const xStart = element.x + Math.cos(angle) * element.outerRadius;
            const yStart = element.y + Math.sin(angle) * element.outerRadius;
            const offsetLength = 12;
            const xEnd = element.x + Math.cos(angle) * (element.outerRadius + offsetLength);
            const yEnd = element.y + Math.sin(angle) * (element.outerRadius + offsetLength);
            const isRight = Math.cos(angle) >= 0;
            const horizontalBarLength = 8;
            let xHorizontal = xEnd + (isRight ? horizontalBarLength : -horizontalBarLength);

            const safetyMargin = 60;
            if (isRight) {
                if (xHorizontal > chart.width - safetyMargin) xHorizontal = chart.width - safetyMargin;
            } else {
                if (xHorizontal < safetyMargin) xHorizontal = safetyMargin;
            }

            ctx.beginPath();
            ctx.moveTo(xStart, yStart);
            ctx.lineTo(xEnd, yEnd);
            ctx.lineTo(xHorizontal, yEnd);
            ctx.strokeStyle = element.options.backgroundColor || '#64748b';
            ctx.lineWidth = 1.3;
            ctx.stroke();

            ctx.fillStyle = element.options.backgroundColor || '#64748b';
            ctx.beginPath();
            const arrowSize = 4;
            const angleOffset1 = angle + Math.PI * 0.85;
            const angleOffset2 = angle - Math.PI * 0.85;
            ctx.moveTo(xStart, yStart);
            ctx.lineTo(xStart + Math.cos(angleOffset1) * arrowSize, yStart + Math.sin(angleOffset1) * arrowSize);
            ctx.lineTo(xStart + Math.cos(angleOffset2) * arrowSize, yStart + Math.sin(angleOffset2) * arrowSize);
            ctx.closePath();
            ctx.fill();

            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.fillStyle = '#1e293b'; 
            ctx.textAlign = isRight ? 'left' : 'right';
            ctx.textBaseline = 'middle';
            
            const textPadding = isRight ? 4 : -4;
            ctx.fillText(textString, xHorizontal + textPadding, yEnd);
        });
        ctx.restore();
    }
};

let chartDespesas, chartReceitas, chartFormas, chartJuros, chartFaturasCartao;

let chartProjecaoDespesas, chartProjecaoReceitas;

export function descreverGraficosParaLeitorDeTela() {
    const resumo = (rotulos, valores, unidade) => {
        if (!valores || !valores.length) return 'sem dados para o período.';
        const pares = rotulos.map((r, i) => `${r}: ${(Number(valores[i]) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`);
        return `${unidade}. ${pares.join('; ')}.`;
    };

    document.querySelectorAll('#pane-dashboard canvas').forEach(cv => {
        const grafico = Chart.getChart(cv);
        if (!grafico) return;
        // Mapa explícito: subir no DOM procurando um título pegava o
        // cabeçalho do painel vizinho quando o gráfico não tem um próprio.
        const titulos = {
            'chart-fluxo-mensal': 'Fluxo mensal de receitas e despesas',
            'chart-faturas-cartao': 'Faturas por cartão',
            'chart-despesas-categoria': 'Distribuição de despesas por categoria',
            'chart-formas-pagamento': 'Despesas por meio de pagamento',
            'chart-juros-instituicao': 'Custo de juros do PIX no crédito',
            'chart-receitas-categoria': 'Receitas por categoria'
        };
        const titulo = titulos[cv.id] || 'Gráfico';
        const rotulos = grafico.data.labels || [];
        const dados = grafico.data.datasets || [];
        const partes = dados.map(ds => `${ds.label || 'série'} — ${resumo(rotulos, ds.data, 'valores em reais')}`);
        cv.setAttribute('role', 'img');
        cv.setAttribute('aria-label', `${titulo}. ${partes.join(' ')}`);
    });
}

/**
 * Redesenha os seis gráficos a partir da projeção já calculada.
 *
 * Recebe os dados prontos em vez de recalcular: quem chama (painel.js) já fez a
 * conta para os cards, e refazê-la aqui seria a sétima vez no mesmo redesenho.
 *
 * Se o Chart.js não estiver disponível, sai em silêncio — os cards e as tabelas
 * já foram preenchidos e continuam corretos.
 */
export function desenharGraficos(projDespesas, projReceitas) {
    if (typeof Chart === 'undefined') {
        console.warn('Chart.js indisponível: o painel funciona, mas sem os gráficos.');
        return;
    }

    // Destruir antes de recriar, senão cada redesenho deixa a instância antiga
    // presa ao canvas e a memória cresce a cada troca de mês.
    if (chartDespesas) chartDespesas.destroy();
    if (chartReceitas) chartReceitas.destroy();
    if (chartFormas) chartFormas.destroy();
    if (chartJuros) chartJuros.destroy();
    if (chartProjecaoDespesas) chartProjecaoDespesas.destroy();
    if (chartProjecaoReceitas) chartProjecaoReceitas.destroy();
    if (chartFaturasCartao) chartFaturasCartao.destroy();

    const labelsProjecao = projDespesas.map(m => m.rotulo);
    const valoresDespProj = projDespesas.map(m => parseFloat(m.total.toFixed(2)));
    const valoresRecProj = projReceitas.map(m => parseFloat(m.total.toFixed(2)));

    const isMobile = window.innerWidth < 640;

    const cFluxoMensal = document.getElementById('chart-fluxo-mensal');
    if (cFluxoMensal) {
        chartProjecaoDespesas = new Chart(cFluxoMensal, {
            type: 'bar',
            data: {
                labels: labelsProjecao,
                datasets: [
                    {
                        label: 'DESPESAS',
                        data: valoresDespProj,
                        backgroundColor: '#b56a45',
                        borderColor: '#8f4f34',
                        borderWidth: 1,
                        borderRadius: 4,
                        borderSkipped: false,
                        barPercentage: isMobile ? 0.92 : 0.88,
                        categoryPercentage: isMobile ? 0.92 : 0.78,
                        minBarLength: isMobile ? 4 : 0,
                        maxBarThickness: isMobile ? 16 : 26
                    },
                    {
                        label: 'RECEITAS',
                        data: valoresRecProj,
                        backgroundColor: '#34765d',
                        borderColor: '#285a46',
                        borderWidth: 1,
                        borderRadius: 4,
                        borderSkipped: false,
                        barPercentage: isMobile ? 0.92 : 0.88,
                        categoryPercentage: isMobile ? 0.92 : 0.78,
                        minBarLength: isMobile ? 4 : 0,
                        maxBarThickness: isMobile ? 16 : 26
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
                            title: items => labelsProjecao[items[0]?.dataIndex] || '',
                            label: context => `${context.dataset.label}: ${Number(context.parsed.y || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: { display: true, text: 'VALOR MENSAL', color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        grid: { color: 'rgba(18, 52, 59, 0.08)' },
                        ticks: { color: '#76817d', font: { size: isMobile ? 9 : 11 }, callback: value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, maxRotation: 0, autoSkip: false }
                    }
                },
                onClick: (evt, activeElements) => {
                    if (activeElements.length > 0) {
                        const index = activeElements[0].index;
                        const mesObj = projDespesas[index] || projReceitas[index];
                        if (mesObj) {
                            definirMesSelecionadoGeral(mesObj.anoMes);
                            atualizarControlesCaixa();
                            renderizarFaturaMensal(mesSelecionadoGeral);
                            showToast(`Filtro: ${mesObj.rotulo}!`, "success");
                        }
                    }
                }
            }
        });
    }

    const meses = listaProjecaoMesesGlobal;

    // Uma série por cartão cadastrado, em vez de duas variáveis fixas.
    const cartoesDoGrafico = listaCartoes();
    const faturasPorCartao = new Map(cartoesDoGrafico.map(c => [c.nome, meses.map(() => 0)]));

    expandirRecorrentes(lancamentos, meses.length ? meses[meses.length - 1].anoMes : '9999-12').forEach(item => {
        if (item.tipo !== 'Despesa') return;
        const cardType = item.isPixCreditoDespesa ? item.cred_cartao : cartaoDaForma(item.forma);
        if (!cardType || !faturasPorCartao.has(cardType)) return;

        const totalParcelas = item.parcelas || 1;
        const valoresParcelas = dividirEmParcelas(item.valor, totalParcelas);
        const serie = faturasPorCartao.get(cardType);

        for (let p = 0; p < totalParcelas; p++) {
            const rMes = obterMesCicloCartao(item.data, p, cardType);
            const idx = meses.findIndex(m => m.anoMes === rMes);
            if (idx !== -1) serie[idx] += valoresParcelas[p];
        }
    });

    const datasetsFaturas = cartoesDoGrafico.map(c => ({
        label: c.nome.toLocaleUpperCase('pt-BR'),
        data: (faturasPorCartao.get(c.nome) || []).map(v => parseFloat(v.toFixed(2))),
        borderColor: c.cor,
        backgroundColor: c.cor + '1a',
        pointBackgroundColor: c.cor,
        pointBorderColor: '#fffdf8',
        pointBorderWidth: 2,
        borderWidth: isMobile ? 2 : 2.5,
        pointRadius: isMobile ? 2.5 : 3.5,
        pointHoverRadius: isMobile ? 5 : 6,
        fill: false,
        tension: 0.32
    }));

    const cFaturas = document.getElementById('chart-faturas-cartao');
    if (cFaturas) {
        chartFaturasCartao = new Chart(cFaturas, {
            type: 'line',
            data: {
                labels: labelsProjecao,
                datasets: datasetsFaturas
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            title: items => labelsProjecao[items[0]?.dataIndex] || '',
                            label: context => `${context.dataset.label}: ${Number(context.parsed.y || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                        }
                    }
                },
                interaction: { mode: 'index', intersect: false },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: { display: true, text: 'FATURA', color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        ticks: { color: '#76817d', font: { size: isMobile ? 9 : 11 }, callback: value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) },
                        grid: { color: 'rgba(18, 52, 59, 0.08)' }
                    },
                    x: { grid: { display: false }, ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, maxRotation: 0, autoSkip: false } }
                },
                onClick: (evt, activeElements) => {
                    if (activeElements.length > 0) {
                        const datasetIndex = activeElements[0].datasetIndex;
                        const index = activeElements[0].index;
                        const mesObj = meses[index];
                        if (mesObj) {
                            definirMesSelecionadoCartao(mesObj.anoMes);
                            definirCartaoSelecionadoFiltro(cartoesDoGrafico[datasetIndex]?.nome || cartaoSelecionadoFiltro);
                            renderizarFaturaCartao(mesSelecionadoCartao, cartaoSelecionadoFiltro);
                            showToast(`${cartaoSelecionadoFiltro} (${mesObj.rotulo})`, "success");
                        }
                    }
                }
            }
        });
    }

    let dataDesp = {};
    const processarItensCategoria = (itens) => {
        itens.forEach(it => {
            if (it.tipo === 'Receita') return;
            const categoria = String(it.category || 'Sem categoria').toUpperCase();
            dataDesp[categoria] = (dataDesp[categoria] || 0) + it.valor;
        });
    };

    if (mesFiltroDespesas === 'Todos') {
        projDespesas.forEach(m => processarItensCategoria(m.itens));
    } else {
        const mesFiltrado = projDespesas.find(m => m.anoMes.endsWith("-" + mesFiltroDespesas));
        if (mesFiltrado) processarItensCategoria(mesFiltrado.itens);
    }

    const categoriasDespesaOrdenadas = Object.entries(dataDesp).sort((a, b) => b[1] - a[1]);
    const labelsDespesa = categoriasDespesaOrdenadas.length > 0 ? categoriasDespesaOrdenadas.map(([label]) => label) : ['SEM DESPESAS'];
    const valoresDespesa = categoriasDespesaOrdenadas.length > 0 ? categoriasDespesaOrdenadas.map(([, value]) => Number(value.toFixed(2))) : [0];
    const totalDespesasCategoria = valoresDespesa.reduce((sum, value) => sum + value, 0);
    const cDespCat = document.getElementById('chart-despesas-categoria');
    if (cDespCat) {
        chartDespesas = new Chart(cDespCat, {
            type: 'bar',
            data: {
                labels: labelsDespesa,
                datasets: [{
                    label: 'TOTAL DE DESPESAS',
                    data: valoresDespesa,
                    backgroundColor: ['#b56a45', '#c47b59', '#d28d6c', '#dfaa91', '#ead0c0', '#9c583c', '#7f4937'],
                    borderColor: '#8f4f34',
                    borderWidth: 1,
                    borderRadius: 5,
                    borderSkipped: false,
                    barPercentage: 0.72,
                    categoryPercentage: 0.78,
                    maxBarThickness: 30
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: isMobile ? { left: 2, right: 12, top: 8, bottom: 8 } : { left: 6, right: 18, top: 10, bottom: 10 } },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: context => Number(context.parsed.x || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
                            afterLabel: context => totalDespesasCategoria > 0 ? `${((Number(context.parsed.x || 0) / totalDespesasCategoria) * 100).toFixed(1).replace('.', ',')}% DO TOTAL` : ''
                        }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        title: { display: true, text: 'VALOR', color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, callback: value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) },
                        grid: { color: 'rgba(18, 52, 59, 0.08)' }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: '#53635e', font: { size: isMobile ? 8 : 10, weight: '600' } }
                    }
                }
            }
        });
    }

    let dataRec = {};
    lancamentos.forEach(item => {
        if (item.tipo === 'Receita') {
            let dt = new Date(item.data + 'T00:00:00');
            if (dt.getFullYear().toString() === anoSelecionadoDashboard) {
                dataRec[item.categoria] = (dataRec[item.categoria] || 0) + item.valor;
            }
        }
    });

    const receitasOrdenadas = Object.entries(dataRec).sort((a, b) => b[1] - a[1]);
    const labelsReceitas = receitasOrdenadas.length > 0 ? receitasOrdenadas.map(([label]) => String(label).toUpperCase()) : ['SEM RECEITAS'];
    const valoresReceitas = receitasOrdenadas.length > 0 ? receitasOrdenadas.map(([, value]) => Number(value.toFixed(2))) : [0];
    const cRecCat = document.getElementById('chart-receitas-categoria');
    if (cRecCat) {
        chartReceitas = new Chart(cRecCat, {
            type: 'bar',
            data: {
                labels: labelsReceitas,
                datasets: [{
                    label: 'TOTAL RECEBIDO',
                    data: valoresReceitas,
                    backgroundColor: '#34765d',
                    borderColor: '#285a46',
                    borderWidth: 1,
                    borderRadius: 5,
                    borderSkipped: false,
                    barPercentage: 0.72,
                    categoryPercentage: 0.78,
                    maxBarThickness: 30
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: isMobile ? { left: 2, right: 12, top: 8, bottom: 8 } : { left: 6, right: 18, top: 10, bottom: 10 } },
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: context => Number(context.parsed.x || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) } }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        title: { display: true, text: 'VALOR', color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, callback: value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) },
                        grid: { color: 'rgba(18, 52, 59, 0.08)' }
                    },
                    y: { grid: { display: false }, ticks: { color: '#53635e', font: { size: isMobile ? 8 : 10, weight: '600' } } }
                }
            }
        });
    }

    const labelsEvolucao = meses.map(m => m.rotulo);

    const faturasJuros = meses.map(() => 0);
    lancamentos.forEach(item => {
        if (!item.isPixCreditoDespesa || !item.data) return;
        const dt = new Date(item.data + 'T00:00:00');
        if (dt.getFullYear().toString() !== anoSelecionadoDashboard) return;
        const cardType = item.cred_cartao || listaCartoes()[0]?.nome || '';
        const rMes = obterMesCicloCartao(item.data, 0, cardType);
        const idx = meses.findIndex(m => m.anoMes === rMes);
        const jurosOp = Number(item.cred_valor_pagar || 0) - Number(item.cred_valor_recebido || 0);
        if (idx !== -1) faturasJuros[idx] += jurosOp;
    });

    const formatarValorGrafico = value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 });

    const cJuros = document.getElementById('chart-juros-instituicao');
    if (cJuros) {
        chartJuros = new Chart(cJuros, {
            type: 'line',
            data: {
                labels: labelsEvolucao,
                datasets: [{
                    label: 'CUSTO DE JUROS',
                    data: faturasJuros.map(v => parseFloat(v.toFixed(2))),
                    borderColor: '#b56a45',
                    backgroundColor: 'rgba(181, 106, 69, .12)',
                    fill: true,
                    tension: 0.22,
                    borderWidth: isMobile ? 2 : 3,
                    pointRadius: isMobile ? 3 : 4,
                    pointHoverRadius: isMobile ? 5 : 6,
                    pointBackgroundColor: '#b56a45',
                    pointBorderColor: '#fffdf8',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: context => `CUSTO DE JUROS: ${Number(context.parsed.y || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` } }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        min: Math.min(0, ...faturasJuros),
                        title: { display: true, text: 'JUROS', color: '#b56a45', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        ticks: { font: { size: isMobile ? 9 : 11 }, color: '#b56a45', callback: formatarValorGrafico },
                        grid: { color: context => Number(context.tick.value) === 0 ? '#b56a45' : 'rgba(181, 106, 69, .12)', lineWidth: context => Number(context.tick.value) === 0 ? 1.5 : 1 }
                    },
                    x: { ticks: { font: { size: isMobile ? 9 : 11 } } }
                }
            }
        });
    }

    let dataFormas = {};
                const processarItensForma = (itens) => {
        itens.forEach(it => {
            if (it.tipo === 'Receita') return;
            const forma = String(it.forma || 'Outros').toUpperCase();
            dataFormas[forma] = (dataFormas[forma] || 0) + it.valor;
        });
    };
    if (mesFiltroFormas === 'Todos') {
        projDespesas.forEach(m => processarItensForma(m.itens));
    } else {
        const mesDesp = projDespesas.find(m => m.anoMes.endsWith("-" + mesFiltroFormas));
        if (mesDesp) processarItensForma(mesDesp.itens);
    }

    const formasOrdenadas = Object.entries(dataFormas).sort((a, b) => b[1] - a[1]);
    const labelsFormas = formasOrdenadas.length > 0 ? formasOrdenadas.map(([label]) => label) : ['SEM PAGAMENTOS'];
    const valoresFormas = formasOrdenadas.length > 0 ? formasOrdenadas.map(([, value]) => Number(value.toFixed(2))) : [0];
    const totalFormasPagamento = valoresFormas.reduce((sum, value) => sum + value, 0);
    const cFormas = document.getElementById('chart-formas-pagamento');
    if (cFormas) {
        chartFormas = new Chart(cFormas, {
            type: 'bar',
            data: {
                labels: labelsFormas,
                datasets: [{
                    label: 'TOTAL POR MEIO',
                    data: valoresFormas,
                    backgroundColor: ['#345f68', '#4c7c83', '#70989a', '#9db5b3', '#c4d1cb', '#b56a45', '#8f4f34'],
                    borderColor: '#274d55',
                    borderWidth: 1,
                    borderRadius: 5,
                    borderSkipped: false,
                    barPercentage: 0.72,
                    categoryPercentage: 0.78,
                    maxBarThickness: 30
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: isMobile ? { left: 2, right: 12, top: 8, bottom: 8 } : { left: 6, right: 18, top: 10, bottom: 10 } },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: context => Number(context.parsed.x || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
                            afterLabel: context => totalFormasPagamento > 0 ? `${((Number(context.parsed.x || 0) / totalFormasPagamento) * 100).toFixed(1).replace('.', ',')}% DO TOTAL` : ''
                        }
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        title: { display: true, text: 'VALOR', color: '#53635e', font: { size: isMobile ? 8 : 9, weight: '700' } },
                        ticks: { color: '#76817d', font: { size: isMobile ? 8 : 10 }, callback: value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) },
                        grid: { color: 'rgba(18, 52, 59, 0.08)' }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: '#53635e', font: { size: isMobile ? 8 : 10, weight: '600' } }
                    }
                }
            }
        });
    }

    descreverGraficosParaLeitorDeTela();
}

