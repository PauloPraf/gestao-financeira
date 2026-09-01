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

    const totDesp = document.getElementById('fatura-total-despesas');
    if (totDesp) totDesp.innerText = `R$ ${despesasMes.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
    const totRec = document.getElementById('fatura-total-receitas');
    if (totRec) totRec.innerText = `R$ ${receitasMes.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    preencherTabela(document.getElementById('fatura-despesas-corpo'), despesasMes.itens, 'text-negative', 'Sem saídas.');
    preencherTabela(document.getElementById('fatura-receitas-corpo'), receitasMes.itens, 'text-positive', 'Sem receitas.');
}

/**
 * Monta o corpo de uma das tabelas de detalhe do mês.
 *
 * Duas correções em relação ao código que substituiu, repetido três vezes:
 *
 * 1. Escapa descrição e categoria. Elas iam cruas no innerHTML, e não vêm só do
 *    teclado do usuário: descrição de extrato OFX é escrita pelo banco, e um
 *    backup importado pode conter qualquer coisa. "Reforma <cozinha>" já
 *    quebrava a célula; uma tag <img onerror> executava.
 *
 * 2. Filtra transferência. O cabeçalho mostra `total`, que não conta
 *    transferência; as linhas vinham de `itens`, que conta. Somar as linhas
 *    dava um número diferente do cabeçalho logo acima — e transferência não é
 *    despesa nem receita, então não pertence a nenhuma das duas tabelas.
 *
 * Também troca `innerHTML +=` no laço, que reprocessava e recriava a tabela
 * inteira a cada linha, por um join único.
 */
function preencherTabela(corpo, itens, corValor, textoVazio) {
    if (!corpo) return;

    const visiveis = itens.filter(it => !it.ehTransferencia);
    if (!visiveis.length) {
        corpo.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-muted italic">${textoVazio}</td></tr>`;
        return;
    }

    corpo.innerHTML = visiveis.map(it => `
        <tr class="hover:bg-surface-sunken border-b border-line border-dashed">
            <td class="p-2.5 font-medium">${escapeMetaTexto(it.descricao)}</td>
            <td class="p-2.5 text-muted">${escapeMetaTexto(it.category)}</td>
            <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-sunken text-ink-soft">${escapeMetaTexto(it.tipo)}</span></td>
            <td class="p-2.5 text-right font-semibold ${corValor}">R$ ${(Number(it.valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
        </tr>`).join('');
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
        corpoCartao.innerHTML = comprasCartao.length === 0
            ? `<tr><td colspan="4" class="p-4 text-center text-muted italic">Sem lançamentos.</td></tr>`
            : comprasCartao.map(it => `
                <tr class="hover:bg-surface-sunken border-b border-line border-dashed">
                    <td class="p-2.5 font-medium">${escapeMetaTexto(it.descricao)}</td>
                    <td class="p-2.5 text-muted">${escapeMetaTexto(it.category)}</td>
                    <td class="p-2.5 text-center"><span class="px-2 py-0.5 rounded bg-surface-sunken text-[10px] font-bold">Fatura ${escapeMetaTexto(cardType)}</span></td>
                    <td class="p-2.5 text-right font-semibold text-negative">R$ ${(Number(it.valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                </tr>`).join('');
    }
}

