/**
 * Os números do topo do painel: os seis cards de resumo, o bloco de
 * orçamento por categoria e a faixa de alerta de fatura a vencer.
 *
 * Só lê e escreve na tela — as contas vêm de calculo.js.
 */
import { calcularComprometidoEmFaturas, calcularConsumoDoOrcamento, calcularProjecaoMensalTotal, calcularSaldoEmCaixa, dataVencimentoFatura, obterMesCicloCartao } from './calculo.js';
import { configuracoes, lancamentos, listaCartoes, listaContas, mesSelecionadoGeral } from './estado.js';
import { escapeMetaTexto, formatarMoeda } from './formato.js';

export function atualizarControlesCaixa() {
    const saldoAcumuladoFiltro = calcularSaldoEmCaixa(mesSelecionadoGeral);

    const { projDespesas, projReceitas } = calcularProjecaoMensalTotal();
    const despesasMes = projDespesas.find(m => m.anoMes === mesSelecionadoGeral) || { total: 0, itens: [] };
    const receitasMes = projReceitas.find(m => m.anoMes === mesSelecionadoGeral) || { total: 0, itens: [] };

    let totalReceitasMes = receitasMes.total;
    let totalDespesasMes = despesasMes.total;

    let totalCreditoMes = 0;
    receitasMes.itens.forEach(it => {
        if (it.ehTransferencia) return;
        if (it.forma === 'PIX no Crédito') totalCreditoMes += it.valor;
    });

    let totalDividasCreditoMes = 0;
    despesasMes.itens.forEach(it => {
        if (it.ehTransferencia) return;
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

    // Quebra por conta. Com uma conta só, o bloco fica oculto — repetir o
    // número grande logo abaixo dele não informa nada.
    const blocoContas = document.getElementById('dash-saldo-por-conta');
    if (blocoContas) {
        const contas = listaContas();
        blocoContas.classList.toggle('hidden', contas.length < 2);
        if (contas.length >= 2) {
            blocoContas.innerHTML = contas.map(c => {
                const saldo = calcularSaldoEmCaixa(mesSelecionadoGeral, c.id);
                // Conta no vermelho é informação urgente: o saldo total pode
                // estar positivo enquanto uma conta específica está estourada.
                const cor = saldo < 0 ? 'text-negative' : 'text-white/80';
                return `
                <div class="flex items-center justify-between gap-3">
                    <span class="flex min-w-0 items-center gap-2 text-[11px] text-white/50">
                        <span class="h-2 w-2 shrink-0 rounded-full" style="background-color:${escapeMetaTexto(c.cor)}"></span>
                        <span class="truncate">${escapeMetaTexto(c.nome)}</span>
                    </span>
                    <span class="tabular shrink-0 text-xs font-semibold ${cor}">${formatarMoeda(saldo)}</span>
                </div>`;
            }).join('');
        }
    }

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

