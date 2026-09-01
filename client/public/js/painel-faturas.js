/**
 * Detalhamento do mês: o seletor de ano, as tabelas de receitas e despesas
 * e a fatura do cartão selecionado.
 */
import { calcularProjecaoMensalTotal } from './calculo.js';
import { anoSelecionadoDashboard, cartaoSelecionadoFiltro, configDoCartao, definirMesSelecionadoCartao, definirMesSelecionadoGeral, lancamentos, listaProjecaoMesesGlobal, mesSelecionadoCartao, mesSelecionadoGeral } from './estado.js';
import { escapeMetaTexto } from './formato.js';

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

