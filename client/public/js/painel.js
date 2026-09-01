/**
 * Painel: cards de resumo, faturas, orçamento, alerta de vencimento e os
 * seis gráficos. É o consumidor final de calculo.js.
 */
import { calcularComprometidoEmFaturas, calcularConsumoDoOrcamento, calcularProjecaoMensalTotal, calcularSaldoEmCaixa, dataVencimentoFatura, dividirEmParcelas, expandirRecorrentes, obterMesCicloCartao } from './calculo.js';
import { anoSelecionadoDashboard, cartaoDaForma, cartaoSelecionadoFiltro, configDoCartao, configuracoes, lancamentos, listaCartoes, listaProjecaoMesesGlobal, mesFiltroDespesas, mesFiltroFormas, mesSelecionadoCartao, mesSelecionadoGeral, definirAnoSelecionadoDashboard, definirMesSelecionadoGeral, definirMesSelecionadoCartao, definirCartaoSelecionadoFiltro, definirMesFiltroDespesas, definirMesFiltroFormas } from './estado.js';
import { abreviarTexto, escapeMetaTexto } from './formato.js';
import { showToast } from './ui.js';

// --- PLUGIN DE CONFIGURAÇÃO DE LEGENDAS DE GRÁFICOS (DESKTOP/MOBILE ADAPTÁVEL) ---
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

export function atualizarControlesCaixa() {
    const saldoAcumuladoFiltro = calcularSaldoEmCaixa(mesSelecionadoGeral);

    const { projDespesas, projReceitas } = calcularProjecaoMensalTotal();
    const despesasMes = projDespesas.find(m => m.anoMes === mesSelecionadoGeral) || { total: 0, itens: [] };
    const receitasMes = projReceitas.find(m => m.anoMes === mesSelecionadoGeral) || { total: 0, itens: [] };

    let totalReceitasMes = receitasMes.total;
    let totalDespesasMes = despesasMes.total;

    let totalCreditoMes = 0;
    receitasMes.itens.forEach(it => {
        if (it.forma === 'PIX no Crédito') totalCreditoMes += it.valor;
    });

    let totalDividasCreditoMes = 0;
    despesasMes.itens.forEach(it => {
        if (it.isPixCreditoDespesa === true) totalDividasCreditoMes += it.valor;
    });

    let totalJurosMes = 0;
    lancamentos.forEach(item => {
        if (item.isPixCreditoDespesa) {
            const cardType = item.cred_cartao || listaCartoes()[0]?.nome || '';
            let rMes = obterMesCicloCartao(item.data, 0, cardType);
            if (rMes === mesSelecionadoGeral) {
                totalJurosMes += (item.cred_valor_pagar - item.cred_valor_recebido);
            }
        }
    });

    const mesesNomesAbrev = {
        "01": "Jan", "02": "Fev", "03": "Mar", "04": "Abr", "05": "Mai", "06": "Jun",
        "07": "Jul", "08": "Ago", "09": "Set", "10": "Out", "11": "Nov", "12": "Dez"
    };
    const pts = mesSelecionadoGeral.split('-');
    const labelMesAbrev = `${mesesNomesAbrev[pts[1]]}/${pts[0].slice(2)}`;

    const cCaixa = document.getElementById('dash-card-caixa'); if (cCaixa) cCaixa.innerText = `R$ ${saldoAcumuladoFiltro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const comprometido = calcularComprometidoEmFaturas(mesSelecionadoGeral);
    const cComp = document.getElementById('dash-card-comprometido');
    if (cComp) cComp.innerText = `R$ ${comprometido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const cLivre = document.getElementById('dash-card-livre');
    if (cLivre) {
        cLivre.textContent = comprometido > 0
            ? `Sobram R$ ${(saldoAcumuladoFiltro - comprometido).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} depois de quitar as faturas em aberto.`
            : 'Nenhuma fatura em aberto para os próximos meses.';
    }
    const cRec = document.getElementById('dash-card-receitas'); if (cRec) cRec.innerText = `R$ ${totalReceitasMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const cDes = document.getElementById('dash-card-despesas'); if (cDes) cDes.innerText = `R$ ${totalDespesasMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const cCre = document.getElementById('dash-card-credito'); if (cCre) cCre.innerText = `R$ ${totalCreditoMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const cDiv = document.getElementById('dash-card-dividas'); if (cDiv) cDiv.innerText = `R$ ${totalDividasCreditoMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const cJur = document.getElementById('dash-card-juros-total'); if (cJur) cJur.innerText = `R$ ${totalJurosMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const badgeCaixa = document.getElementById('badge-caixa');
    if (badgeCaixa) {
        badgeCaixa.innerHTML = `Saldo em ${labelMesAbrev}`;
    }

    const badgesMap = {
        'badge-receitas': `Recebidos em ${labelMesAbrev}`,
        'badge-despesas': `Faturado em ${labelMesAbrev}`,
        'badge-credito': `Líquido em ${labelMesAbrev}`,
        'badge-dividas': `Faturado em ${labelMesAbrev}`,
        'badge-juros': `Contratado em ${labelMesAbrev}`
    };

    for (let id in badgesMap) {
        const el = document.getElementById(id);
        if (el) el.innerText = badgesMap[id];
    }
}

export function atualizarSeletorAnos() {
    let anosDisponiveis = new Set();
    anosDisponiveis.add(new Date().getFullYear().toString());

    lancamentos.forEach(item => {
        if (item.data) {
            let anoStr = item.data.split('-')[0];
            if (anoStr) anosDisponiveis.add(anoStr);
        }
    });

    const arrayAnos = Array.from(anosDisponiveis).sort();
    const selectAnoFluxo = document.getElementById('select-ano-fluxo');
    if (selectAnoFluxo) {
        selectAnoFluxo.innerHTML = '';
        arrayAnos.forEach(ano => {
            selectAnoFluxo.innerHTML += `<option value="${ano}" ${ano === anoSelecionadoDashboard ? 'selected' : ''}>${ano}</option>`;
        });
    }
}

export function alterarAnoDashboard(ano) {
    definirAnoSelecionadoDashboard(ano);
    definirMesSelecionadoGeral(`${ano}-01`);
    definirMesSelecionadoCartao(`${ano}-01`);
    reconstruirGraficos();
}

export function atualizarDropdownFatura() {
    // Se o mês selecionado não está no ano projetado, cai para o primeiro da
    // lista. Estas atribuições precisam passar pelos setters: `import` é
    // somente-leitura em módulo ES, e atribuir direto lança
    // "Assignment to constant variable" — justamente aqui, no caminho que existe
    // para se recuperar de um estado inconsistente.
    if (listaProjecaoMesesGlobal.length > 0) {
        if (!listaProjecaoMesesGlobal.some(m => m.anoMes === mesSelecionadoGeral)) {
            definirMesSelecionadoGeral(listaProjecaoMesesGlobal[0].anoMes);
        }
        if (!listaProjecaoMesesGlobal.some(m => m.anoMes === mesSelecionadoCartao)) {
            definirMesSelecionadoCartao(listaProjecaoMesesGlobal[0].anoMes);
        }
    }
    renderizarFaturaMensal(mesSelecionadoGeral);
    renderizarFaturaCartao(mesSelecionadoCartao, cartaoSelecionadoFiltro);
}

export function renderizarFaturaMensal(anoMes) {
    const { projDespesas, projReceitas } = calcularProjecaoMensalTotal();
    const despesasMes = projDespesas.find(m => m.anoMes === anoMes) || { total: 0, itens: [] };
    const receitasMes = projReceitas.find(m => m.anoMes === anoMes) || { total: 0, itens: [] };

    const mesesNomesCompletos = [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];
    const pts = anoMes.split('-');
    const nomeMesLindo = `${mesesNomesCompletos[parseInt(pts[1]) - 1]}/${pts[0].slice(2)}`;

    const tDesp = document.getElementById('titulo-fatura-despesas');
    if (tDesp) tDesp.innerHTML = `<i data-lucide="receipt" class="w-4 h-4 text-negative"></i> Despesas (${nomeMesLindo})`;
    const tRec = document.getElementById('titulo-fatura-receitas');
    if (tRec) tRec.innerHTML = `<i data-lucide="trending-up" class="w-4 h-4 text-positive"></i> Receitas (${nomeMesLindo})`;

    document.getElementById('fatura-total-despesas').innerText = `R$ ${despesasMes.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    document.getElementById('fatura-total-receitas').innerText = `R$ ${receitasMes.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const corpoDesp = document.getElementById('fatura-despesas-corpo');
    if (corpoDesp) {
        corpoDesp.innerHTML = despesasMes.itens.length === 0 ? `<tr><td colspan="4" class="p-4 text-center text-muted italic">Sem saídas.</td></tr>` : '';
        despesasMes.itens.forEach(it => {
            corpoDesp.innerHTML += `
                <tr class="hover:bg-surface-sunken border-b border-line border-dashed">
                    <td class="p-2.5 font-medium">${it.descricao}</td>
                    <td class="p-2.5 text-muted">${it.category}</td>
                    <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-sunken text-ink-soft">${it.tipo}</span></td>
                    <td class="p-2.5 text-right font-semibold text-negative">R$ ${it.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
            `;
        });
    }

    const corpoRec = document.getElementById('fatura-receitas-corpo');
    if (corpoRec) {
        corpoRec.innerHTML = receitasMes.itens.length === 0 ? `<tr><td colspan="4" class="p-4 text-center text-muted italic">Sem receitas.</td></tr>` : '';
        receitasMes.itens.forEach(it => {
            corpoRec.innerHTML += `
                <tr class="hover:bg-surface-sunken border-b border-line border-dashed">
                    <td class="p-2.5 font-medium">${it.descricao}</td>
                    <td class="p-2.5 text-muted">${it.category}</td>
                    <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-sunken text-ink-soft">${it.tipo}</span></td>
                    <td class="p-2.5 text-right font-semibold text-positive">R$ ${it.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
            `;
        });
    }
}

export function renderizarFaturaCartao(anoMes, cardType) {
    // A cor do painel vem do cartão cadastrado, não de um if por banco.
    const corDoCartao = configDoCartao(cardType).cor || '#6f7c7e';
    const { projDespesas } = calcularProjecaoMensalTotal();
    const despesasMes = projDespesas.find(m => m.anoMes === anoMes) || { total: 0, itens: [] };
    const comprasCartao = despesasMes.itens.filter(it => it.tipo === 'Fatura Cartão' && it.card === cardType);
    const totalFaturaCartao = comprasCartao.reduce((sum, it) => sum + it.valor, 0);

    const mesesNomesCompletos = [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];
    const pts = anoMes.split('-');
    const nomeMesLindo = `${mesesNomesCompletos[parseInt(pts[1]) - 1]}/${pts[0].slice(2)}`;

    const headerBg = document.getElementById('fatura-cartao-header-bg');
    if (headerBg) {
        headerBg.className = "flex items-center justify-between border-b border-line p-4 text-ink";
        headerBg.style.borderLeft = "3px solid " + corDoCartao;
    }

    const tCartao = document.getElementById('titulo-fatura-cartao-detalhe');
    if (tCartao) {
        tCartao.innerHTML = `<i data-lucide="receipt" class="h-4 w-4" style="color:${corDoCartao}"></i> Detalhe — ${escapeMetaTexto(cardType || '—')} (${nomeMesLindo})`;
    }

    const totCartaoText = document.getElementById('fatura-total-cartao-detalhe');
    if (totCartaoText) {
        totCartaoText.innerText = `R$ ${totalFaturaCartao.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        totCartaoText.className = "rounded-full bg-surface px-3 py-1 text-xs font-bold shadow-border md:text-sm";
        totCartaoText.style.color = corDoCartao;
    }

    const corpoCartao = document.getElementById('fatura-cartao-corpo');
    if (corpoCartao) {
        corpoCartao.innerHTML = comprasCartao.length === 0 ? `<tr><td colspan="4" class="p-4 text-center text-muted italic">Sem lançamentos.</td></tr>` : '';
        comprasCartao.forEach(it => {
            const badgeColor = 'bg-surface-sunken';
            corpoCartao.innerHTML += `
                <tr class="hover:bg-surface-sunken border-b border-line border-dashed">
                    <td class="p-2.5 font-medium">${it.descricao}</td>
                    <td class="p-2.5 text-muted">${it.category}</td>
                    <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded text-[10px] font-bold ${badgeColor}">Fatura ${cardType}</span></td>
                    <td class="p-2.5 text-right font-semibold text-negative">R$ ${it.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>
            `;
        });
    }
}

export function renderizarOrcamento() {
    const painel = document.getElementById('painel-orcamento');
    const itens = document.getElementById('orcamento-itens');
    const resumo = document.getElementById('orcamento-resumo');
    const vazio = document.getElementById('orcamento-vazio');
    if (!painel || !itens) return;

    const temCategorias = Object.keys(configuracoes.orcamentos || {}).length > 0;
    painel.classList.remove('hidden');

    if (!temCategorias) {
        itens.innerHTML = '';
        resumo.textContent = '';
        vazio.classList.remove('hidden');
        return;
    }
    vazio.classList.add('hidden');

    const linhas = calcularConsumoDoOrcamento(mesSelecionadoGeral);
    const moeda = v => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    const totalTeto = linhas.reduce((s, l) => s + l.teto, 0);
    const totalGasto = linhas.reduce((s, l) => s + l.gasto, 0);
    const estouradas = linhas.filter(l => l.gasto > l.teto).length;
    resumo.textContent = `${moeda(totalGasto)} de ${moeda(totalTeto)}` + (estouradas ? ` · ${estouradas} acima do teto` : '');

    itens.innerHTML = linhas.map(l => {
        const estourou = l.gasto > l.teto;
        const perto = !estourou && l.percentual >= 80;
        // Cor não é o único sinal: o rótulo à direita diz o estado por escrito.
        const corHex = estourou ? '#a13030' : perto ? '#8f5d1f' : '#34765d';
        const rotulo = estourou
            ? `${moeda(Math.abs(l.restante))} acima`
            : `${moeda(l.restante)} disponível`;
        return `
            <div>
                <div class="flex items-baseline justify-between gap-3">
                    <span class="min-w-0 truncate text-sm font-semibold text-ink">${escapeMetaTexto(l.categoria)}</span>
                    <span class="tabular shrink-0 text-xs font-semibold" style="color:${corHex}">${rotulo}</span>
                </div>
                <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-sunken">
                    <div class="h-full rounded-full" style="width:${Math.min(l.percentual, 100)}%;background-color:${corHex};transition:width 300ms ease-out"></div>
                </div>
                <div class="tabular mt-1 flex justify-between text-[10px] text-muted">
                    <span>${moeda(l.gasto)} gastos</span>
                    <span>teto ${moeda(l.teto)} · ${l.percentual.toFixed(0)}%</span>
                </div>
            </div>`;
    }).join('');
}

export function atualizarAlertaFatura() {
    const painel = document.getElementById('alerta-fatura-dashboard');
    const resumo = document.getElementById('alerta-fatura-resumo');
    const itens = document.getElementById('alerta-fatura-itens');
    if (!painel || !resumo || !itens) return;

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const limite = new Date(hoje);
    limite.setDate(limite.getDate() + 7);
    // Cobre todos os meses, não só o ano selecionado: uma fatura que vence
    // em 3 de janeiro precisa alertar em 28 de dezembro.
    const { projDespesas } = calcularProjecaoMensalTotal({ anoBase: null });
    const alertas = [];

    listaCartoes().forEach(cartao => {
        const faturas = projDespesas.map(mes => {
            const compras = mes.itens.filter(item => item.tipo === 'Fatura Cartão' && item.card === cartao.nome);
            return { mes, total: compras.reduce((sum, item) => sum + Number(item.valor || 0), 0) };
        }).filter(item => item.total > 0);

        faturas.forEach(fatura => {
            // Mesma função que o cálculo do caixa usa, em vez de repetir a
            // aritmética de data aqui — era o ponto onde um new Date com mês
            // 1-indexado acertava por acidente.
            const dataVencimento = dataVencimentoFatura(fatura.mes.anoMes, cartao.nome);
            if (!dataVencimento) return;
            if (dataVencimento >= hoje && dataVencimento <= limite) {
                const dias = Math.round((dataVencimento - hoje) / 86400000);
                alertas.push({ nome: cartao.nome, cor: cartao.cor, dataVencimento, dias, total: fatura.total, mes: fatura.mes.rotulo });
            }
        });
    });

    if (alertas.length === 0) {
        painel.classList.add('hidden');
        resumo.textContent = '';
        itens.innerHTML = '';
        return;
    }

    alertas.sort((a, b) => a.dataVencimento - b.dataVencimento);
    painel.classList.remove('hidden');
    resumo.textContent = alertas.length === 1 ? 'Existe uma fatura com vencimento nos próximos 7 dias.' : `${alertas.length} faturas vencem nos próximos 7 dias.`;
    itens.innerHTML = alertas.map(alerta => {
        const prazo = alerta.dias === 0 ? 'VENCE HOJE' : alerta.dias === 1 ? 'VENCE AMANHÃ' : `VENCE EM ${alerta.dias} DIAS`;
        const data = alerta.dataVencimento.toLocaleDateString('pt-BR');
        // A cor vem do cartão, não de um par de classes fixas por banco.
        const cor = escapeMetaTexto(alerta.cor || '#6f7c7e');
        return `<div class="flex items-center justify-between gap-3 rounded-field bg-surface p-3 shadow-border" style="border-left:3px solid ${cor}">
            <div class="min-w-0">
                <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em]" style="color:${cor}"><span class="h-2 w-2 rounded-full" style="background-color:${cor}"></span>${escapeMetaTexto(alerta.nome)}</div>
                <p class="mt-1 text-[10px] uppercase tracking-[0.04em] text-muted">${prazo} · ${data}</p>
            </div>
            <strong class="whitespace-nowrap text-sm" style="color:${cor}">R$ ${alerta.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
        </div>`;
    }).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

export function alterarMesFiltroDespesas(val) {
    definirMesFiltroDespesas(val);
    reconstruirGraficos();
}

export function alterarMesFiltroFormas(val) {
    definirMesFiltroFormas(val);
    reconstruirGraficos();
}

// --- RECONSTRUÇÃO SEGURA DE GRÁFICOS (FALLBACK SE O CELULAR ESTIVER OFFLINE) ---
// Um <canvas> vazio é literalmente invisível para tecnologia assistiva:
// o leitor de tela pula a região inteira, e metade do painel some.
// Cada gráfico passa a se anunciar como imagem com um resumo dos dados.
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

export function reconstruirGraficos() {
    if (typeof Chart === 'undefined') {
        console.warn("Biblioteca Chart.js indisponível. Ignorando a renderização visual.");
        return;
    }

    if(chartDespesas) chartDespesas.destroy();
    if(chartReceitas) chartReceitas.destroy();
    if(chartFormas) chartFormas.destroy();
    if(chartJuros) chartJuros.destroy();
    if(chartProjecaoDespesas) chartProjecaoDespesas.destroy();
    if(chartProjecaoReceitas) chartProjecaoReceitas.destroy();
    if(chartFaturasCartao) chartFaturasCartao.destroy();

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
